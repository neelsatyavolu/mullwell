import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { answer, expect, expectFits, push, seedSet, test } from "./helpers";
import { photo, wordFile } from "./files";
import { NOTES } from "./material";

// Every screen at phone, tablet, small laptop and desktop widths in both
// themes: nothing overflows, and axe finds no accessibility problems.
// Screenshots go to .e2e/shots to look through.

const WIDTHS = [390, 768, 1000, 1440];
const THEMES = ["light", "dark"] as const;

async function look(page: Page, name: string) {
  for (const colorScheme of THEMES) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: width < 700 ? 844 : 900 });
      await expectFits(page);
      await page.screenshot({ path: `.e2e/shots/${name}-${width}-${colorScheme}.png`, fullPage: width !== 768 });
    }
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect.soft(violations.flatMap((v) => v.nodes.map((n) => `${name} ${colorScheme}: ${v.id} ${n.target.join(" ")} ${n.any[0]?.message ?? ""}`))).toEqual([]);
  }
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 900 });
}

const day = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA");
const exam = (id: string, over: Record<string, unknown>) => ({ kind: "exams", id, updatedAt: Date.now(), data: { id, courseId: "c_1", name: "Unit 3 test", date: day(1), time: "09:00", setIds: ["s_seed"], createdAt: Date.now(), ...over } });
const course = { kind: "courses", id: "c_1", updatedAt: Date.now(), data: { id: "c_1", name: "AP Biology", hue: "sky", createdAt: Date.now() } };

test("signed out", async ({ page, context }) => {
  await context.clearCookies();
  for (const p of ["login", "signup", "forgot"]) {
    await page.goto(`/${p}`);
    await expect(page.locator("h1")).toBeVisible();
    await look(page, p);
  }
});

test("home, start pages, class and settings", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Fill the well." })).toBeVisible();
  await look(page, "home-empty");
  const attempts = [0, 1, 2, 3, 4, 5].map((n) => ({ kind: "attempts", id: `a${n}`, updatedAt: Date.now(), data: { itemId: `s_seed_q${n}`, setId: "s_seed", at: Date.now() - 3600_000, verdict: n === 3 ? "wrong" : "right", confidence: "sure" } }));
  const cards = [0, 1, 2, 3, 4, 5].map((n) => ({ kind: "cards", id: `s_seed_q${n}`, updatedAt: Date.now(), data: { due: Date.now() + (n - 1) * 86_400_000, stability: 5, difficulty: 5, elapsed_days: 0, scheduled_days: 3, learning_steps: 0, reps: 2, lapses: 0, state: 2, last_review: Date.now() - 3600_000 } }));
  await seedSet(page, { courseId: "c_1" }, [course, exam("t_1", { date: day(9) }), ...attempts, ...cards]);
  await seedSet(page, { id: "s_two", title: "The causes of the First World War, and why historians still argue about them" });
  await page.goto("/");
  await expect(page.getByText("AP Biology").first()).toBeVisible();
  await look(page, "home");
  for (const goal of ["learn", "cram", "review"]) {
    await page.goto(`/new?goal=${goal}`);
    await expect(page.getByLabel("Class")).toBeVisible();
    await look(page, `new-${goal}`);
  }
  await page.goto("/class/c_1");
  await expect(page.getByRole("heading", { name: "AP Biology" })).toBeVisible();
  await look(page, "class");
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Account" })).toBeVisible();
  await look(page, "settings");
  await page.goto("/nowhere");
  await look(page, "missing");
});

test("a lesson", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/new?goal=learn");
  await page.getByRole("button", { name: "My notes or files" }).click();
  await page.getByLabel("Your notes").fill(NOTES);
  await page.getByRole("button", { name: "Teach me" }).click();
  await expect(page.getByRole("button", { name: "Start the quick check" })).toBeVisible();
  await look(page, "lesson-check-intro");
  await page.getByRole("button", { name: "Start the quick check" }).click();
  await answer(page, "wrong");
  await look(page, "lesson-check");
  await page.evaluate(() => sessionStorage.clear());
  await page.getByRole("button", { name: "Next", exact: true }).click();
  for (const last of [false, true]) {
    await answer(page, "right");
    await page.getByRole("button", { name: last ? "See my lesson" : "Next", exact: true }).click();
  }
  await look(page, "lesson-step");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Everything stops at once" }).click();
  await look(page, "lesson-guess");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Simpler" }).click();
  await expect(page.getByText(/Put simply/)).toBeVisible();
  await look(page, "lesson-idea");
  await page.getByRole("button", { name: "Continue" }).click();
  await look(page, "lesson-how");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".beat-figure svg")).toBeVisible();
  // Drawn at a readable size, also with reduced motion on.
  expect((await page.locator(".beat-figure .node").first().boundingBox())!.width).toBeGreaterThan(70);
  await look(page, "lesson-diagram");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Skip", exact: true }).click();
  await page.getByRole("button", { name: "Check yourself" }).click();
  await look(page, "lesson-checkpoint");
});

test("practice, cards, notes, source and more", async ({ page }) => {
  test.setTimeout(90_000);
  await seedSet(page, { courseId: "c_1" }, [course]);
  await page.goto("/set/s_seed?tab=practice");
  await page.getByRole("button", { name: "Give me a hint" }).click();
  await expect(page.locator(".hint")).toHaveCount(1);
  await look(page, "practice-hint");
  await answer(page, "wrong");
  await look(page, "practice-graded");
  await page.getByRole("button", { name: "Talk it through with the tutor" }).click();
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText(/where the electrons end up/)).toBeVisible();
  await look(page, "tutor");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("complementary", { name: "Tutor" })).toHaveCount(0);
  for (let first = true; !(await page.getByRole("heading", { name: /of 6 right/ }).isVisible()); first = false) {
    if (!first) await answer(page, "right");
    await page.getByRole("button", { name: "Next", exact: true }).click();
  }
  await look(page, "practice-done");
  await page.getByRole("tab", { name: /Cards/ }).click();
  await page.getByRole("button", { name: /Show answer/ }).click();
  await look(page, "cards");
  await page.getByRole("tab", { name: "Source" }).click();
  await look(page, "source");
  await page.getByRole("tab", { name: "More" }).click();
  await look(page, "more");
  await page.getByRole("tab", { name: "Notes" }).click();
  await look(page, "notes-memory");
  await page.getByLabel("What you remember").filter({ visible: true }).fill("Glycolysis is first");
  await page.getByRole("button", { name: "See what I had" }).click();
  await expect(page.getByText("Practice the gaps")).toBeVisible();
  await look(page, "notes-recall");
  await page.getByRole("button", { name: "Cover and recall" }).click();
  await page.getByRole("button", { name: "Uncover Glycolysis" }).click();
  await look(page, "notes-cover");
  await page.getByRole("button", { name: "Read", exact: true }).click();
  await look(page, "notes-read");
});

test("a test: the plan, cramming, the end of it", async ({ page }) => {
  test.setTimeout(90_000);
  await seedSet(page, { courseId: "c_1" }, [course, exam("t_1", {}), exam("t_2", { date: day(12), name: "Final exam" })]);
  await page.goto("/test/t_2");
  await expect(page.getByRole("heading", { name: "Study today" })).toBeVisible();
  await look(page, "test-far");
  await page.goto("/test/t_1");
  await page.getByRole("button", { name: "Write my last look" }).click();
  await expect(page.getByText("Know these cold")).toBeVisible();
  await look(page, "test-soon");
  await page.getByRole("button", { name: "Start cramming" }).click();
  await answer(page, "right");
  await look(page, "cram");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await answer(page, "wrong");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Stop here" }).click();
  await look(page, "cram-done");
  await page.goto("/test/t_1");
  await page.getByRole("button", { name: "Start test" }).click();
  await look(page, "practice-test");
  await page.goto("/review");
  await expect(page.getByText(/New questions/)).toBeVisible();
  await look(page, "review");
});

test("saying nothing is due", async ({ page }) => {
  await push(page, [course]);
  await page.goto("/review");
  await expect(page.getByText(/Nothing is due/)).toBeVisible();
  await look(page, "review-empty");
  await page.goto("/class/c_1");
  await look(page, "class-empty");
});

const units = [
  { id: "u_1", name: "Unit 1: Chemistry of Life", weight: "8–11% of the exam", topics: ["Elements of life"] },
  { id: "u_3", name: "Unit 3: Cellular Energetics", weight: "12–16% of the exam", topics: ["Enzymes and the environment they need", "Photosynthesis", "Cellular respiration"] },
  { id: "u_4", name: "Unit 4: Cell Communication and Cell Cycle", weight: "10–15% of the exam", topics: ["Mitosis"] },
];
const withUnits = { ...course, data: { ...course.data, units } };

test("adding a class", async ({ page }) => {
  await page.goto("/class/new");
  await page.getByLabel("What's it called?").fill("ap calc");
  await expect(page.getByRole("button", { name: /AP Calculus BC/ })).toBeVisible();
  await look(page, "class-new-typing");
  await page.getByRole("button", { name: /AP Calculus BC/ }).click();
  await look(page, "class-new-ap");
  await page.getByRole("button", { name: "Change them" }).click();
  await look(page, "class-new-edit");
});

test("a class with units, a unit and its test", async ({ page }) => {
  test.setTimeout(90_000);
  const assignment = { kind: "assignments", id: "h_1", updatedAt: Date.now(), data: { id: "h_1", courseId: "c_1", unitId: "u_3", kind: "assignment", title: "Enzyme lab report", due: day(2), instructions: "Do it", steps: [{ id: "p1", text: "Plan", done: true }, { id: "p2", text: "Write" }], ideas: [], watch: [], setIds: [], createdAt: 1 } };
  await seedSet(page, { courseId: "c_1", unitId: "u_3", topic: "Cellular respiration" }, [withUnits, assignment, exam("t_1", { date: day(9), name: "Units 3 and 4 test", unitIds: ["u_3", "u_4"] }), exam("t_2", { date: day(20), name: "Unit 4 test", unitIds: ["u_4"], setIds: [] })]);
  await page.goto("/class/c_1");
  await expect(page.getByRole("link", { name: /Unit 3: Cellular/ })).toBeVisible();
  await look(page, "class-units");
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Enzyme lab report/ }).first()).toBeVisible();
  await look(page, "home-dashboard");
  await page.goto("/class/c_1/unit/u_3");
  await expect(page.getByRole("button", { name: "Practice this unit" })).toBeVisible();
  await look(page, "unit");
  await page.goto("/class/c_1/unit/u_4");
  await expect(page.getByRole("button", { name: "Write this unit" })).toBeVisible();
  await look(page, "unit-empty");
  await page.goto("/new?goal=cram&class=c_1&unit=u_3");
  await expect(page.getByLabel("Unit 3: Cellular Energetics")).toBeChecked();
  await look(page, "new-unit-test");
  await page.goto("/test/t_1");
  await expect(page.getByRole("button", { name: /Write Unit 4/ })).toBeVisible();
  await look(page, "test-units");
  await page.goto("/test/t_2");
  await expect(page.getByRole("button", { name: "Write this unit" })).toBeVisible();
  await look(page, "test-empty");
});

test("an assignment", async ({ page }) => {
  test.setTimeout(90_000);
  await push(page, [withUnits]);
  await page.goto("/assignment/new?class=c_1");
  await page.getByLabel("The instructions").fill("Enzyme lab, due today.");
  await page.locator('input[type="file"]').setInputFiles([wordFile("a very long handout name from the teacher, final version 3.docx", ["Test five pH values"]), photo("board.png")]);
  await expect(page.getByText("picture", { exact: true })).toBeVisible();
  await look(page, "assignment-new");
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByText("You test how pH changes")).toBeVisible();
  await page.getByRole("checkbox", { name: "Choose five pH values to test" }).check();
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await look(page, "assignment");
  await page.getByRole("button", { name: "Edit details" }).click();
  await look(page, "assignment-edit");
});
