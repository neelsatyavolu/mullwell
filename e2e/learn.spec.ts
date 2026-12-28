import { answer, expect, test } from "./helpers";

test("learns a topic from nothing to locked in", async ({ page, ai }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Fill the well." })).toBeVisible();
  await page.getByRole("link", { name: /Learn something new/ }).click();
  await expect(page.getByRole("button", { name: "Teach me" })).toBeDisabled();
  await page.getByLabel("Topic").fill("Cellular respiration");
  await page.getByLabel(/What do you already know/).fill("Something about oxygen");
  await page.getByRole("button", { name: "Teach me" }).click();

  // The quick check: one right, one "don't know", one wrong.
  await page.getByRole("button", { name: "Start the quick check" }).click();
  const outline = ai.calls.find((c) => c.task === "outline")!.input;
  expect(outline).toMatchObject({ pace: "quick", prior: "Something about oxygen" });
  await expect(page.getByText("Quick check · 1 of 3")).toBeVisible();
  await answer(page, "right");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await answer(page, "dunno");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await answer(page, "wrong");
  await page.getByRole("button", { name: "See my lesson" }).click();

  // Step 1 is known: straight to its checkpoint.
  await page.getByRole("button", { name: "Skip to the checkpoint" }).click();
  await answer(page, "right");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Step 2 in full.
  await expect(page.getByRole("heading", { level: 2, name: "Krebs cycle" })).toBeVisible();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Take a guess")).toBeVisible();
  await expect(page.getByRole("button", { name: "Skip", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Everything stops at once" }).click();
  await expect(page.getByText(/Not that one. It.s The part that needs no oxygen/)).toBeVisible();
  await expect(page.getByText("Some of it needs no oxygen, so not everything stops.")).toBeVisible();
  await expect(page.getByText(/Yes. Only the last stage/)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Big idea")).toBeVisible();
  await page.getByRole("button", { name: "Simpler" }).click();
  await expect(page.getByText(/Put simply: it's a relay/)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("How it works")).toBeVisible();
  // A refresh comes back to the same card.
  await page.reload();
  await expect(page.getByText("How it works")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".beat-figure svg")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Glycolysis", exact: true }).click();
  await expect(page.getByText("That's it.")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Check yourself" }).click();

  // Miss the checkpoint, get it explained another way, then get it.
  await answer(page, "wrong");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Let's look at it another way.")).toBeVisible();
  await expect(page.getByText("What went wrong")).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Check yourself" }).click();
  await answer(page, "right");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Step 3: miss both tries, so it's marked for review.
  await page.getByRole("button", { name: "Start", exact: true }).click();
  for (let i = 0; i < 5; i++) await page.getByRole("button", { name: /^(Continue|Skip)$/ }).click();
  await page.getByRole("button", { name: "Check yourself" }).click();
  await answer(page, "wrong");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Check yourself" }).click();
  await answer(page, "dunno");
  await expect(page.getByText(/goes on your review list/)).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Stopping after one miss doesn't count as locked in.
  await page.getByRole("button", { name: /Lock it in: \d+ questions/ }).click();
  await answer(page, "wrong");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Stop here" }).click();
  await expect(page.getByRole("heading", { name: "You've been through it all" })).toBeVisible();

  // Lock it in: a miss comes back before the round ends.
  await expect(page.getByRole("heading", { name: "You've been through it all" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Worth another look" })).toBeVisible();
  await page.getByRole("button", { name: /Lock it in: \d+ questions/ }).click();
  const missed = await answer(page, "wrong");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  let cameBack = false;
  for (let i = 0; i < 12 && (await page.getByRole("button", { name: "Stop here" }).isVisible()); i++) {
    const q = await answer(page, "right");
    cameBack ||= q.prompt === missed.prompt;
    await page.getByRole("button", { name: "Next", exact: true }).click();
  }
  expect(cameBack).toBe(true);
  await expect(page.getByRole("heading", { name: "It's filling up" })).toBeVisible();
  await expect(page.getByText(/Your well went from \d+% to \d+%/)).toBeVisible();

  // Teach it back, then practice only the gaps.
  await page.getByRole("button", { name: "Teach it back" }).click();
  await page.getByLabel("What you remember").filter({ visible: true }).fill("Glycolysis splits glucose in the cytoplasm and then oxygen is made.");
  await page.getByRole("button", { name: "See what I had" }).click();
  await expect(page.getByRole("heading", { name: "You had 1 of 3 key ideas" })).toBeVisible();
  await page.getByRole("button", { name: "Practice the gaps" }).click();
  await expect(page.getByText("Working on your gaps")).toBeVisible();
  await answer(page, "right");
});

test("a lesson from pasted notes can be skipped into, and a failed plan retried", async ({ page, ai }) => {
  const { NOTES } = await import("./material");
  ai.fail.set("outline", "The model is busy. Try again in a minute.");
  await page.goto("/new?goal=learn");
  await page.getByRole("button", { name: "My notes or files" }).click();
  await page.getByLabel("Your notes").fill("too short");
  await expect(page.getByText(/A bit more, please/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Teach me" })).toBeDisabled();
  await page.getByLabel("Your notes").fill(NOTES);
  await page.getByRole("button", { name: "Teach me" }).click();
  await expect(page.getByText("The model is busy. Try again in a minute.")).toBeVisible();
  ai.fail.clear();
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByRole("button", { name: "Skip it, teach me everything" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Glycolysis" })).toBeVisible();
});

test("the lesson still works when an explanation fails", async ({ page, ai }) => {
  const { NOTES } = await import("./material");
  ai.fail.set("teach", "Couldn't reach the model.");
  await page.goto("/new?goal=learn");
  await page.getByRole("button", { name: "My notes or files" }).click();
  await page.getByLabel("Your notes").fill(NOTES);
  await page.getByRole("button", { name: "Teach me" }).click();
  await page.getByRole("button", { name: "Skip it, teach me everything" }).click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Couldn't reach the model.")).toBeVisible();
  ai.fail.clear();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Take a guess")).toBeVisible();
});

test("a plan that stops after one step is asked for again", async ({ page, ai }) => {
  const { NOTES } = await import("./material");
  ai.shortPlans = 1;
  await page.goto("/new?goal=learn");
  await page.getByRole("button", { name: "My notes or files" }).click();
  await page.getByLabel("Your notes").fill(NOTES);
  await page.getByRole("button", { name: "Teach me" }).click();
  await page.getByRole("button", { name: "Start the quick check" }).click();
  await expect(page.getByText("Quick check · 1 of 3")).toBeVisible();
  expect(ai.calls.filter((c) => c.task === "outline")).toHaveLength(2);
});
