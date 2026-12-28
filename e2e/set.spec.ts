import { answer, expect, seedSet, test } from "./helpers";
import { BANK } from "./material";

test("the tutor opens over the work, knows the question, and keeps the thread", async ({ page, ai }) => {
  await seedSet(page);
  await page.goto("/set/s_seed");
  const q = await answer(page, "wrong");
  await page.getByRole("button", { name: "Talk it through with the tutor" }).click();
  const tutor = page.getByRole("complementary", { name: "Tutor" });
  await expect(tutor.getByText(q.prompt)).toBeVisible();
  await tutor.getByRole("button", { name: "Send" }).click();
  await expect(tutor.getByText(/where the electrons end up/)).toBeVisible();
  expect(ai.calls.find((c) => c.task === "tutor")!.input.focus).toContain(q.prompt);
  // The question behind it is still there.
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  // Typing in the drawer never presses the question's shortcuts.
  await tutor.getByLabel("Message the tutor").pressSequentially("n");
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tutor).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "Ask the tutor" }).click();
  await expect(tutor.getByText(/where the electrons end up/)).toBeVisible();
});

test("a tutor message that fails goes back in the box, and one can be stopped", async ({ page, ai }) => {
  await seedSet(page);
  ai.fail.set("tutor", "The tutor is busy.");
  await page.goto("/set/s_seed?tab=tutor");
  await page.getByRole("button", { name: "Explain the big picture simply" }).click();
  await expect(page.getByText("The tutor is busy.")).toBeVisible();
  await expect(page.getByLabel("Message the tutor")).toHaveValue("Explain the big picture simply");
  ai.fail.clear();
  ai.delay.set("tutor", 5000);
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.getByRole("button", { name: "Send" })).toBeVisible();
});

test("a whole question from the keyboard, with hints that work offline", async ({ page, ai }) => {
  await seedSet(page);
  ai.fail.set("hint", "No connection");
  await page.goto("/set/s_seed?tab=practice");
  const prompt = await page.locator("h2.question:visible").innerText();
  const q = BANK.find((b) => b.prompt === prompt)!;
  expect(q.kind).toBe("mcq");
  await page.keyboard.press("h");
  await expect(page.locator(".hint")).toHaveCount(1);
  await page.keyboard.press("h");
  await expect(page.locator(".hint")).toHaveCount(2);
  await expect(page.locator(".hint").first()).not.toContainText(q.choices![q.correct!]);
  await expect(page.getByRole("button", { name: "Another hint" })).toHaveCount(0);
  const keys = page.locator(".choice");
  const at = (await keys.allInnerTexts()).findIndex((t) => t.includes(q.choices![q.correct!]));
  await page.keyboard.press("ABCDEF"[at]);
  await page.keyboard.press("s");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/You had a hint/)).toBeVisible();
  await page.keyboard.press("n");
  await expect(page.getByText("2 of 6")).toBeVisible();
});

test("a missed question comes back, and the round ends on an honest level", async ({ page }) => {
  test.setTimeout(60_000);
  await seedSet(page);
  await page.goto("/set/s_seed?tab=practice");
  await answer(page, "wrong");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  let back = false;
  while (!(await page.getByRole("heading", { name: /of 6 right/ }).isVisible())) {
    back ||= await page.getByText("Back to one you missed").isVisible();
    await answer(page, "right");
    await page.getByRole("button", { name: "Next", exact: true }).click();
  }
  expect(back).toBe(true);
  await expect(page.getByRole("heading", { name: "5 of 6 right" })).toBeVisible();
  // Six of twelve recalled can't be more than half full.
  await expect(page.getByText(/Your well went from 0% to 4\d%\./)).toBeVisible();
});

test("reports a question, edits an answer, and grades by hand when the grader is down", async ({ page, ai }) => {
  await seedSet(page, { items: [{ ...BANK[2], id: "short1", section: 2, status: "ok" }, { ...BANK[6], id: "short2", section: 3, status: "ok" }] });
  ai.fail.set("grade", "down");
  await page.goto("/set/s_seed?tab=practice");
  await page.getByLabel("Your answer").fill("my own words entirely");
  await page.getByRole("button", { name: "Unsure" }).click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText(/Couldn't reach the grader/)).toBeVisible();
  await page.getByRole("button", { name: "Partly right" }).click();
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await page.getByLabel("The question is unclear").check();
  await page.getByRole("dialog").getByRole("button", { name: "Report" }).click();
  await expect(page.getByText("Removed from practice.")).toBeVisible();
  await page.getByRole("tab", { name: /Cards/ }).click();
  await page.getByRole("button", { name: "Reported (1)" }).click();
  await page.getByRole("button", { name: "Unsuspend" }).click();
  await expect(page.getByRole("button", { name: "All cards (2)" })).toBeVisible();
});

test("photos, extras, more material and deleting a set", async ({ page }) => {
  await page.goto("/new?goal=review");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.locator('input[type="file"]').setInputFiles({ name: "board.png", mimeType: "image/png", buffer: png });
  await expect(page.getByText("board.png")).toBeVisible();
  await expect(page.getByText("picture", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Review these" }).click();
  await expect(page.getByRole("heading", { name: "What do you remember?" })).toBeVisible();
  await page.getByRole("tab", { name: "More" }).click();
  await page.getByRole("button", { name: "Draw a concept map" }).click();
  await expect(page.locator("#panel-more .mermaid-wrap svg")).toBeVisible();
  await page.getByRole("button", { name: "Make an audio recap" }).click();
  await expect(page.getByText("So it's just breathing?")).toBeVisible();
  await page.getByRole("tab", { name: "Source" }).click();
  await page.getByLabel("Your material").fill("Fermentation lets glycolysis continue without oxygen by turning NADH back into NAD+, making lactate in muscle cells.");
  await page.getByRole("button", { name: "Add and practice" }).click();
  await page.getByRole("tab", { name: "More" }).click();
  await page.getByRole("button", { name: "Delete set" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete set" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Fill the well." })).toBeVisible();
});

test("a file still being read never replaces a topic typed since", async ({ page, ai }) => {
  await page.goto("/new?goal=learn");
  await page.getByRole("button", { name: "My notes or files" }).click();
  // Pasted text files read almost at once, so hold the read back.
  await page.evaluate(() => {
    const read = Blob.prototype.text;
    Blob.prototype.text = async function () { await new Promise((r) => setTimeout(r, 800)); return read.call(this); };
  });
  await page.locator('input[type="file"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("Private diary entry. ".repeat(20)) });
  await page.getByRole("button", { name: "Just a topic" }).click();
  await page.getByLabel("Topic").fill("Cellular respiration");
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Teach me" }).click();
  await expect(page.getByRole("button", { name: "Start the quick check" })).toBeVisible();
  expect(ai.calls[0].task).toBe("primer");
  expect(JSON.stringify(ai.calls)).not.toContain("Private diary");
});

test("the microphone stops when its tab is left", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as never as Record<string, unknown>;
    w.live = 0;
    w.webkitSpeechRecognition = w.SpeechRecognition = class {
      onend: (() => void) | null = null;
      start() { w.live = 1; }
      stop() { w.live = 0; this.onend?.(); }
      abort() { this.stop(); }
    };
  });
  await seedSet(page, { goal: "review" });
  await page.goto("/set/s_seed");
  await page.getByRole("button", { name: "Say it out loud" }).click();
  await expect.poll(() => page.evaluate(() => (window as never as { live: number }).live)).toBe(1);
  await page.getByRole("tab", { name: "Practice" }).click();
  await expect.poll(() => page.evaluate(() => (window as never as { live: number }).live)).toBe(0);
  await page.getByRole("tab", { name: "Notes" }).click();
  await expect(page.getByRole("button", { name: "Say it out loud" })).toBeVisible();
});

test("on a phone, each tab picked is fully in view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedSet(page);
  await page.goto("/set/s_seed");
  for (const name of ["Notes", "Source", "More", "Learn"]) {
    const tab = page.getByRole("tab", { name });
    await tab.click();
    const box = (await tab.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(name === "More" ? 390 : 340);
  }
});

test("formulas show as formulas on a card, and prices stay prices", async ({ page }) => {
  const item = { ...BANK[0], id: "m1", kind: "mcq", section: 2, status: "ok", prompt: "A $5 cart. What is \\(p\\)?", choices: ["\\(mv\\)", "$\\frac{m}{v}$", "It costs $2 or $3", "None"], answer: "\\(mv\\)", quote: "Momentum is $$p=mv.$$", explain: "By definition \\(p=mv\\)." };
  await seedSet(page, { items: [item] });
  await page.goto("/set/s_seed?tab=practice");
  await expect(page.locator(".question .katex")).toHaveCount(1);
  await expect(page.locator(".question")).toContainText("A $5 cart.");
  await expect(page.locator(".choices .katex")).toHaveCount(2);
  await expect(page.getByText("It costs $2 or $3")).toBeVisible();
  await expect(page.locator(".katex-error")).toHaveCount(0);
});
