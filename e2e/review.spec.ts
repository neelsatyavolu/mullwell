import { answer, expect, seedSet, test } from "./helpers";
import { NOTES } from "./material";

test("reviews pasted notes from memory first, then covered, then read", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Review my notes/ }).click();
  await page.getByLabel("Your notes").fill(NOTES);
  await page.getByRole("button", { name: "Review these" }).click();
  await expect(page.getByRole("heading", { name: "What do you remember?" })).toBeVisible();
  await expect(page.getByRole("button", { name: "See what I had" })).toBeDisabled();
  await page.getByLabel("What you remember").filter({ visible: true }).fill("Glycolysis is in the cytoplasm. Not sure what comes after.");
  await page.getByRole("button", { name: "See what I had" }).click();
  await expect(page.getByText("What would back up if oxygen ran out?")).toBeVisible();

  // Still there after a refresh, with a source to check.
  await page.reload();
  await expect(page.getByRole("heading", { name: "You had 1 of 3 key ideas" })).toBeVisible();
  await page.getByRole("button", { name: "Source section 4" }).click();
  await expect(page.locator("#passage-4")).toBeInViewport();
  await page.getByRole("tab", { name: "Notes" }).click();

  await page.getByRole("button", { name: "Cover and recall" }).click();
  await expect(page.getByText("needs no oxygen")).toBeHidden();
  for (const [part, had] of [["Big picture", true], ["Glycolysis", false], ["Electron transport chain", true], ["Common mix-ups", true]] as const) {
    await page.getByRole("button", { name: `Uncover ${part}` }).click();
    await page.getByRole("button", { name: had ? "I had it" : "I missed some" }).click();
  }
  await expect(page.getByText("You knew 3 of 4 parts.")).toBeVisible();
  await page.getByRole("button", { name: "Read", exact: true }).click();
  await expect(page.getByText("needs no oxygen")).toBeVisible();
});

test("practices only the gaps, and can widen again", async ({ page }) => {
  await seedSet(page, { goal: "review" });
  await page.goto("/set/s_seed");
  await page.getByLabel("What you remember").filter({ visible: true }).fill("I only remember glycolysis");
  await page.getByRole("button", { name: "See what I had" }).click();
  await page.getByRole("button", { name: "Practice the gaps" }).click();
  const q = await answer(page, "right");
  expect(q.quote).not.toContain("Glycolysis");
  await page.getByRole("button", { name: "Practice everything" }).click();
  await expect(page.getByText("Working on your gaps")).toHaveCount(0);
});

test("says so when the comparison fails and keeps what was written", async ({ page, ai }) => {
  await seedSet(page, { goal: "review" });
  ai.fail.set("recall", "The model is busy.");
  await page.goto("/set/s_seed");
  await page.getByLabel("What you remember").filter({ visible: true }).fill("Everything I know about cells");
  await page.getByRole("button", { name: "See what I had" }).click();
  await expect(page.getByText("The model is busy.")).toBeVisible();
  await expect(page.getByLabel("What you remember").filter({ visible: true })).toHaveValue("Everything I know about cells");
});

test("today's review: new questions, then cards, with undo", async ({ page }) => {
  const past = Date.now() - 5 * 86_400_000;
  const card = { due: past, stability: 2, difficulty: 5, elapsed_days: 1, scheduled_days: 1, learning_steps: 0, reps: 2, lapses: 0, state: 2, last_review: past - 86_400_000 };
  await seedSet(page, {}, [0, 1].map((n) => ({ kind: "cards", id: `s_seed_q${n}`, data: card, updatedAt: past })));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Some of it is fading" })).toBeVisible();
  await page.getByRole("link", { name: "Top it up" }).click();
  await expect(page.getByText(/New questions \(\d+\)/)).toBeVisible();
  while (!(await page.getByRole("button", { name: "Start reviews" }).isVisible())) {
    await answer(page, "right");
    await page.getByRole("button", { name: "Next", exact: true }).click();
  }
  await page.getByRole("button", { name: "Start reviews" }).click();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: /^Good/ }).click();
  await page.getByRole("button", { name: "Undo last rating" }).click();
  await page.getByRole("button", { name: /^Good/ }).click();
  await page.getByRole("button", { name: "Show answer" }).click();
  await page.getByRole("button", { name: /^Good/ }).click();
  await expect(page.getByRole("heading", { name: "2 cards reviewed" })).toBeVisible();
});
