import { answer, expect, push, seedSet, test } from "./helpers";
import { BANK, NOTES } from "./material";

const day = (n: number) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const exam = (over: Record<string, unknown>) => ({ kind: "exams", id: "t_1", updatedAt: Date.now(), data: { id: "t_1", courseId: "", name: "Bio test", date: day(1), time: "09:00", setIds: ["s_seed"], createdAt: Date.now(), ...over } });

test("crams from pasted notes with no class: plan, drill, hint, override, finish", async ({ page, ai }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await page.getByRole("link", { name: /Cram for a test/ }).click();
  await expect(page.getByRole("button", { name: "Make my plan" })).toBeDisabled();
  await page.getByLabel(/What's it called/).fill("Unit 3 test");
  await page.getByLabel("Your notes").fill(NOTES);
  await page.getByRole("button", { name: "Make my plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Unit 3 test" })).toBeVisible();
  await expect(page.getByText("Cover the big ideas")).toBeVisible();
  await expect(page.getByText("Warm up")).toBeVisible();
  await page.getByRole("button", { name: "10 min" }).click();
  await page.getByRole("button", { name: "Start cramming" }).click();

  // A hint, then a right answer: not counted as locked in.
  await page.getByRole("button", { name: "Give me a hint" }).click();
  await expect(page.getByText(/Hint 1/)).toBeVisible();
  await answer(page, "right");
  await expect(page.getByText(/You had a hint/)).toBeVisible();
  await expect(page.getByText(/^0 of \d+ locked in/)).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Right and sure is locked in at once.
  await answer(page, "right", "Sure");
  await expect(page.getByText(/^1 of \d+ locked in/)).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // An unfair grade can be overruled.
  await answer(page, "wrong", "Sure");
  await page.getByRole("button", { name: "I was right" }).click();
  await expect(page.getByText(/^2 of \d+ locked in/)).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await answer(page, "wrong");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Stop here" }).click();
  await expect(page.getByRole("heading", { name: /2 of \d+ locked in/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Still shaky" })).toBeVisible();
  await page.getByRole("button", { name: "Back to my plan" }).click();

  // The last look is weighted to what was missed.
  await page.getByRole("button", { name: "Write my last look" }).click();
  await expect(page.getByText("Know these cold")).toBeVisible();
  expect((ai.calls.find((c) => c.task === "sheet")!.input.weak as string[]).length).toBeGreaterThan(0);
});

test("a test today counts down in hours and still has a plan", async ({ page }) => {
  await page.clock.install({ time: new Date(new Date().setHours(13, 0, 0, 0)) });
  await seedSet(page, {}, [exam({ date: day(0), time: "16:30" })]);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /Bio test is in 3 h (29|30) min/ })).toBeVisible();
  await page.getByRole("link", { name: "Open my plan" }).click();
  await expect(page.locator(".countdown")).toHaveText(/3 h (29|30) min/);
  await page.getByRole("button", { name: "Start cramming" }).click();
  await expect(page.getByText(/(40:00|39:5\d) left/)).toBeVisible();
  // Time runs out: the question on screen can still be finished.
  await page.clock.fastForward("41:00");
  await expect(page.getByText("Time's up after this one")).toBeVisible();
  await answer(page, "right");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { name: /1 of \d+ locked in/ })).toBeVisible();
});

test("a practice test survives leaving, and grades at the end", async ({ page }) => {
  await seedSet(page, {}, [exam({ date: day(20) })]);
  await page.goto("/test/t_1");
  await expect(page.getByRole("heading", { name: "Study today" })).toBeVisible();
  await page.getByLabel("Number of questions").selectOption("5");
  await page.getByRole("button", { name: "Start test" }).click();
  const first = page.locator("#q-1");
  const choices = first.locator(".choice");
  if (await choices.count()) await choices.first().click();
  else await first.getByLabel("Answer to question 1").fill("something wrong");
  await expect(page.getByText("1 of 5 answered")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Resume your test/ }).click();
  await expect(page.getByText("1 of 5 answered")).toBeVisible();
  await page.getByRole("button", { name: "Submit test" }).click();
  await page.getByRole("button", { name: "Submit anyway" }).click();
  await expect(page.getByRole("heading", { name: /of 5 right/ })).toBeVisible();
  await page.getByRole("button", { name: "Study what you missed" }).click();
  await answer(page, "right");
});

test("a test that's over, one with no sets, and one that doesn't exist", async ({ page }) => {
  await seedSet(page, {}, [exam({ date: day(-3) })]);
  await page.goto("/test/t_1");
  await expect(page.locator(".countdown")).toHaveText("Done");
  await expect(page.getByRole("button", { name: "Start cramming" })).toHaveCount(0);
  await push(page, [{ ...exam({ id: "t_2", setIds: [] }), id: "t_2" }]);
  await page.goto("/test/t_2");
  await expect(page.getByRole("heading", { name: "Start with what's on it" })).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Cellular respiration").check();
  await expect(page.getByRole("button", { name: "Start cramming" })).toBeEnabled();
  await page.goto("/test/nope");
  await expect(page.getByRole("heading", { name: "Test not found" })).toBeVisible();
});

test("stopping while an answer is being graded leaves that answer out", async ({ page, ai }) => {
  ai.delay.set("grade", 1500);
  await seedSet(page, { items: [2, 6, 10].map((n) => ({ ...BANK[n], id: `short${n}`, section: 2, status: "ok" })) }, [exam({})]);
  await page.goto("/test/t_1");
  await page.getByRole("button", { name: "Start cramming" }).click();
  await page.getByLabel("Your answer").fill("my own words entirely");
  await page.getByRole("button", { name: "Sure", exact: true }).click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await page.getByRole("button", { name: "Stop here" }).click();
  await page.waitForTimeout(2000);
  await page.goto("/test/t_1");
  await expect(page.getByText("3 not tried")).toBeVisible();
});

test("a topic that can't be looked up says so on the plan and can be retried", async ({ page, ai }) => {
  ai.fail.set("primer", "Web search is down.");
  await page.goto("/new?goal=cram");
  await page.getByRole("button", { name: "Just a topic" }).click();
  await page.getByLabel("Topic").fill("Cellular respiration");
  await page.getByRole("button", { name: "Make my plan" }).click();
  await expect(page.getByText(/nothing to study yet. Web search is down/)).toBeVisible();
  ai.fail.clear();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/\d+ not tried/)).toBeVisible();
});

test("a rewrite that fails keeps the last look, and past tests stay on Today", async ({ page, ai }) => {
  await seedSet(page, { sheet: "## Know these cold\n- Glycolysis" }, [exam({}), { ...exam({ id: "t_old", date: day(-4), name: "Old quiz" }), id: "t_old" }]);
  ai.fail.set("sheet", "The model is busy.");
  await page.goto("/test/t_1");
  await page.getByRole("button", { name: "Rewrite" }).click();
  await expect(page.getByText("The model is busy.")).toBeVisible();
  await expect(page.getByText("Know these cold")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Past tests" })).toBeVisible();
  await page.getByRole("link", { name: /Old quiz/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Old quiz" })).toBeVisible();
});
