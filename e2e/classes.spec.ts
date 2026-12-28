import { answer, expect, push, seedSet, test } from "./helpers";
import { NOTES } from "./material";

const day = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA");
const units = [{ id: "u_1", name: "Unit 1: Chemistry of Life" }, { id: "u_3", name: "Unit 3: Cellular Energetics", topics: ["Photosynthesis", "Cellular respiration"], weight: "12–16% of the exam" }];
const course = (over = {}) => ({ kind: "courses", id: "c_1", updatedAt: Date.now(), data: { id: "c_1", name: "AP Biology", hue: "sky", createdAt: 1, units, ...over } });

test("an AP class comes with its units and exam, found by nickname", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Add a class" }).click();
  await page.getByLabel("What's it called?").fill("apush");
  await page.getByRole("button", { name: /AP United States History/ }).click();
  await expect(page.getByRole("heading", { name: "9 units, from College Board" })).toBeVisible();
  await expect(page.getByText("Unit 5: Period 5: 1844–1877")).toBeVisible();
  // The exam is only offered while it's still ahead.
  if (day(0) <= "2027-05-07") await expect(page.getByLabel(/Add the AP Exam on Friday, May 7/)).toBeChecked();
  await page.getByRole("button", { name: "Add class" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "AP United States History" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Unit 1: Period 1/ })).toBeVisible();
  if (day(0) <= "2027-05-07") await expect(page.getByRole("link", { name: /AP United States History Exam/ })).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: /Unit 9: Period 9/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Unit 9: Period 9: 1980–Present" })).toBeVisible();
  await expect(page.getByText("4–6% of the exam")).toBeVisible();
});

test("any other class takes a pasted list of units, which can be changed later", async ({ page }) => {
  await page.goto("/class/new");
  await page.getByLabel("What's it called?").fill("Algebra 2");
  await page.getByLabel("Add units").fill("Quadratics\n- Polynomials\n\nLogs");
  await page.getByRole("button", { name: "Add 3 units" }).click();
  await page.getByRole("button", { name: "Add class" }).click();
  await expect(page.getByRole("link", { name: "Polynomials" })).toBeVisible();
  await page.getByRole("button", { name: "Add or change units" }).click();
  await page.getByRole("button", { name: "Move Logs up" }).click();
  await page.getByRole("button", { name: "Remove Quadratics" }).click();
  await page.getByLabel("Unit 1 name").fill("Logarithms");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator(".rows .row-title")).toHaveText(["Logarithms", "Polynomials"]);
});

test("an AP class from before units existed can add them", async ({ page }) => {
  await push(page, [course({ units: undefined })]);
  await page.goto("/class/c_1");
  await page.getByRole("button", { name: "Add its 8 units" }).click();
  await expect(page.locator(".rows .row-item")).toHaveCount(8);
});

test("a unit: one topic, then the whole unit written, then practice and the tutor", async ({ page, ai }) => {
  await push(page, [course()]);
  await page.goto("/class/c_1/unit/u_3");
  await page.getByRole("button", { name: "Learn Cellular respiration" }).click();
  await expect(page.getByRole("button", { name: "Start the quick check" })).toBeVisible();
  const primer = ai.calls.find((c) => c.task === "primer")!.input;
  expect(primer.topic).toBe("Cellular respiration");
  expect(primer.context).toContain("Unit 3: Cellular Energetics");
  await page.getByRole("link", { name: "Unit 3: Cellular Energetics" }).click();
  await expect(page.getByRole("link", { name: /Continue: Cellular respiration/ })).toBeVisible();
  // A topic already started opens instead of starting over.
  await expect(page.getByRole("button", { name: "Learn Cellular respiration" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByRole("button", { name: "Write this unit" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Unit 3: Cellular Energetics" })).toBeVisible();
  expect(ai.calls.filter((c) => c.task === "primer")[1].input.context).toContain("- Photosynthesis");
  await page.goto("/class/c_1/unit/u_3");
  await page.getByRole("button", { name: "Ask the tutor" }).click();
  await page.getByRole("button", { name: "Explain the big picture simply" }).click();
  await expect(page.getByText(/where the electrons end up/)).toBeVisible();
});

test("a unit test covers what's in the unit, and what's added later", async ({ page }) => {
  await seedSet(page, { courseId: "c_1", unitId: "u_3" }, [course()]);
  await page.goto("/class/c_1/unit/u_3");
  await page.getByRole("button", { name: "Practice this unit" }).click();
  await answer(page, "right");
  await page.getByRole("button", { name: "Done", exact: true }).first().click();
  await page.getByRole("link", { name: "Unit test" }).click();
  await expect(page.getByLabel("Unit 3: Cellular Energetics")).toBeChecked();
  await page.getByLabel("Unit 1: Chemistry of Life").check();
  await page.getByLabel(/What's it called/).fill("Units 1 and 3 test");
  await page.getByRole("button", { name: "Make my plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Units 1 and 3 test" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Cellular respiration/ })).toBeVisible();
  // Unit 1 has nothing yet, so the test page offers to write it.
  await page.getByRole("button", { name: "Write Unit 1: Chemistry of Life" }).click();
  await expect(page.getByRole("link", { name: /Unit 1: Chemistry of Life.*(ready|full|questions)/i })).toBeVisible();
  // Material added on the unit's own page joins the test.
  await page.goto("/class/c_1/unit/u_3");
  await page.getByRole("button", { name: "Add material" }).click();
  await page.getByLabel("Your material").fill(NOTES.replace("# Cellular respiration", "# Second lecture"));
  await page.getByRole("button", { name: "Add and start learning" }).click();
  await expect(page.getByRole("button", { name: "Start the quick check" })).toBeVisible();
  await page.goto("/class/c_1");
  await page.getByRole("link", { name: /Units 1 and 3 test/ }).click();
  await expect(page.locator("a.set-row")).toHaveCount(3);
});

test("moving a set into a unit puts it on that unit's test", async ({ page }) => {
  const exam = { kind: "exams", id: "t_1", updatedAt: Date.now(), data: { id: "t_1", courseId: "c_1", name: "Unit 3 test", date: day(5), setIds: [], unitIds: ["u_3"], createdAt: 1 } };
  await seedSet(page, {}, [course(), exam]);
  await page.goto("/set/s_seed?tab=more");
  await page.getByRole("combobox", { name: "Class" }).selectOption({ label: "AP Biology" });
  await page.getByRole("combobox", { name: "Unit" }).selectOption({ label: "Unit 3: Cellular Energetics" });
  await page.goto("/test/t_1");
  await expect(page.getByRole("link", { name: /Cellular respiration/ })).toBeVisible();
});

test("a test can't be made while its file is still being read", async ({ page }) => {
  await push(page, [course()]);
  await page.goto("/new?goal=cram&class=c_1&unit=u_3");
  await page.evaluate(() => {
    const read = Blob.prototype.text;
    Blob.prototype.text = async function () { await new Promise((r) => setTimeout(r, 1000)); return read.call(this); };
  });
  await page.locator('input[type="file"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from(NOTES) });
  await expect(page.getByRole("button", { name: "Make my plan" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Make my plan" })).toBeEnabled();
});

test("a test on an empty unit starts by getting material", async ({ page }) => {
  await push(page, [course()]);
  await page.goto("/new?goal=cram&class=c_1&unit=u_3");
  await page.getByRole("button", { name: "Make my plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Unit 3 test" })).toBeVisible();
  await page.getByRole("button", { name: "Write this unit" }).click();
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeEnabled({ timeout: 15_000 });
});

test("research that failed can be tried again, or replaced with notes", async ({ page, ai }) => {
  await push(page, [course()]);
  ai.fail.set("primer", "The model is busy.");
  await page.goto("/class/c_1/unit/u_3");
  await page.getByRole("button", { name: "Learn Photosynthesis" }).click();
  await expect(page.getByText("The model is busy.")).toBeVisible();
  await page.getByLabel("Your material").fill(NOTES);
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByRole("button", { name: "Start the quick check" })).toBeVisible();
});
