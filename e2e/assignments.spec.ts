import { expect, push, seedSet, test } from "./helpers";
import { pdfFile, photo, slidesFile, wordFile } from "./files";
import { NOTES } from "./material";

const course = { kind: "courses", id: "c_1", updatedAt: Date.now(), data: { id: "c_1", name: "AP Biology", hue: "sky", createdAt: 1, units: [{ id: "u_1", name: "Unit 1: Chemistry of Life" }, { id: "u_3", name: "Unit 3: Cellular Energetics" }] } };

test("instructions from text, Word, PDF, slides, a photo and a scan become a plan", async ({ page, ai }) => {
  await push(page, [course]);
  await page.goto("/class/c_1");
  await page.getByRole("link", { name: "Assignment", exact: true }).click();
  await page.getByLabel("The instructions").fill("Enzyme lab, due today.");
  await page.locator('input[type="file"]').setInputFiles([
    wordFile("handout.docx", ["Test five pH values &amp; graph them."]),
    pdfFile("rubric.pdf", 1, "Graph is worth 10 points and the method is worth 5"),
    slidesFile("intro.pptx", ["Enzymes are proteins"]),
    photo("board.png"),
    pdfFile("scan.pdf", 2),
  ]);
  await expect(page.getByText("2 scanned pages")).toBeVisible();
  await expect(page.getByLabel("Files added").getByRole("listitem")).toHaveCount(5);
  await page.getByRole("button", { name: "Remove intro.pptx" }).click();
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Enzyme lab report" })).toBeVisible();
  await expect(page.getByText("You test how pH changes")).toBeVisible();
  await expect(page.getByText(/^Due .*11:59/)).toBeVisible();
  // It was matched to the unit it belongs to.
  await expect(page.getByRole("link", { name: "Unit 3: Cellular Energetics" })).toBeVisible();
  const sheet = String(ai.calls.find((c) => c.task === "brief")!.input.instructions);
  for (const part of ["Enzyme lab, due today.", "Test five pH values & graph them.", "worth 10 points", "Glycolysis"]) expect(sheet).toContain(part);
  expect(sheet).not.toContain("Enzymes are proteins");
  expect((ai.calls.find((c) => c.task === "transcribe")!.input.images as string[]).length).toBe(3);

  await page.getByRole("checkbox", { name: "Run each one three times" }).check();
  await expect(page.getByRole("heading", { name: "Steps (1 of 4 done)" })).toBeVisible();
  await page.getByLabel("Add a step").fill("Email the teacher");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Steps (1 of 5 done)" })).toBeVisible();

  // Today leads with it, since it's due.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Steps (1 of 5 done)" })).toBeVisible();
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /Enzyme lab report is due in/ })).toBeVisible();
  await page.getByRole("link", { name: "Work on it" }).click();
  await page.getByRole("button", { name: "Mark as done" }).click();
  await page.getByRole("link", { name: "Today" }).click();
  await expect(page.getByRole("link", { name: /Enzyme lab report/ })).toHaveCount(0);
});

test("getting ready for it: an idea, the tutor, then practice", async ({ page, ai }) => {
  await push(page, [course]);
  await page.goto("/assignment/new?class=c_1");
  await page.getByLabel("The instructions").fill("Write up the enzyme lab.");
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByText("No due date")).toBeVisible();
  await page.getByRole("button", { name: "Ask the tutor" }).click();
  await page.getByRole("button", { name: "Help me get started" }).click();
  await expect(page.getByText(/where the electrons end up/)).toBeVisible();
  expect(ai.calls.find((c) => c.task === "tutor")!.input.assignment).toContain("Write up the enzyme lab.");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Learn How pH changes enzyme activity" }).click();
  await expect(page.getByRole("button", { name: "Start the quick check" })).toBeVisible();
  expect(ai.calls.find((c) => c.task === "primer")!.input.context).toContain("It's what your graph shows.");
  await page.goBack();
  await expect(page.getByRole("link", { name: "Continue: How pH changes enzyme activity" })).toBeVisible();
});

test("an assignment can be only a name, and take its instructions and material later", async ({ page }) => {
  await page.goto("/assignment/new");
  await page.getByLabel("Name").fill("History poster");
  await page.getByRole("button", { name: "Project", exact: true }).click();
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "History poster" })).toBeVisible();
  await page.getByLabel("The instructions").fill("Make a poster, due today");
  await page.getByRole("button", { name: "Read them" }).click();
  await expect(page.getByText("Choose five pH values to test")).toBeVisible();
  // What the student typed stays.
  await expect(page.getByRole("heading", { level: 1, name: "History poster" })).toBeVisible();
  await page.getByLabel("Your material").fill(NOTES);
  await page.getByRole("button", { name: "Add and start learning" }).click();
  await expect(page.getByRole("button", { name: "Start the quick check" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("link", { name: /Continue: Cellular respiration/ })).toBeVisible();
  await page.getByRole("button", { name: "Edit details" }).click();
  await page.getByRole("button", { name: "Delete project" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete project" }).click();
  await expect(page.getByRole("link", { name: /Cellular respiration/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /History poster/ })).toHaveCount(0);
});

test("when reading fails the assignment stays and can be read again", async ({ page, ai }) => {
  ai.fail.set("brief", "The model is busy.");
  await page.goto("/assignment/new");
  await page.getByLabel("The instructions").fill("Enzyme lab. Test five pH values.");
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByText("The model is busy.")).toBeVisible();
  await page.getByLabel("Add a step").fill("Start anyway");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Start anyway")).toBeVisible();
  ai.fail.clear();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("You test how pH changes")).toBeVisible();
  // The student's own step is still there.
  await expect(page.getByText("Start anyway")).toBeVisible();
});

test("files it can't read say why, and the rest still come in", async ({ page }) => {
  await page.goto("/assignment/new");
  await page.locator('input[type="file"]').setInputFiles([
    { name: "old.doc", mimeType: "application/msword", buffer: Buffer.from("x") },
    { name: "broken.docx", mimeType: "", buffer: Buffer.from("not a zip") },
    { name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") },
    pdfFile("book.pdf", 13),
    { name: "ok.txt", mimeType: "text/plain", buffer: Buffer.from("Read chapter 4") },
  ]);
  for (const why of [/can't read old\.doc as it is/, /Couldn't open broken\.docx/, /broken\.pdf looks damaged/, /book\.pdf is a scan with 13 pages/]) await expect(page.getByText(why)).toBeVisible();
  await expect(page.getByLabel("Files added").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Add it" })).toBeEnabled();
});

test("deleting a class takes its assignments and leaves its sets", async ({ page }) => {
  const assignment = { kind: "assignments", id: "h_1", updatedAt: Date.now(), data: { id: "h_1", courseId: "c_1", kind: "project", title: "Cell model", instructions: "", steps: [], ideas: [], watch: [], setIds: ["s_seed"], createdAt: 1 } };
  await seedSet(page, { courseId: "c_1", unitId: "u_1" }, [course, assignment]);
  await page.goto("/class/c_1");
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("dialog")).toContainText("Its 1 assignment goes too.");
  await page.getByRole("dialog").getByRole("button", { name: "Delete class" }).click();
  await expect(page.getByRole("link", { name: /Cellular respiration/ }).first()).toBeVisible();
  await page.goto("/assignment/h_1");
  await expect(page.getByRole("heading", { name: "Assignment not found" })).toBeVisible();
});

test("closing the page mid-read, or finishing it, never strands an assignment", async ({ page, ai }) => {
  ai.delay.set("brief", 20_000);
  await page.goto("/assignment/new");
  await page.getByLabel("The instructions").fill("Enzyme lab. Test five pH values.");
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByText(/Working out what it asks for/)).toBeVisible();
  // Give the save time to reach storage before leaving.
  await page.waitForTimeout(1200);
  await page.reload();
  ai.delay.clear();
  await page.getByRole("button", { name: "Read them now" }).click();
  await expect(page.getByText("You test how pH changes")).toBeVisible();
  await page.getByRole("button", { name: "Mark as done" }).click();
  await page.getByRole("link", { name: "Today" }).click();
  await page.getByRole("link", { name: /Enzyme lab/ }).click();
  await page.getByRole("button", { name: "Not done after all" }).click();
  await expect(page.getByRole("button", { name: "Mark as done" })).toBeVisible();
});

test("photos that fail leave the text to study, and say so", async ({ page, ai }) => {
  ai.fail.set("transcribe", "The model is busy.");
  await page.goto("/new?goal=learn");
  await page.getByRole("button", { name: "My notes or files" }).click();
  await page.getByLabel("Your notes").fill(NOTES);
  await page.locator('input[type="file"]').setInputFiles(photo("board.png"));
  await expect(page.getByText("picture", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Teach me" }).click();
  await expect(page.getByText(/Your photos weren't read, so this is from your text only/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Start the quick check" })).toBeVisible();
});

test("closing the page while photos are read keeps the text", async ({ page, ai }) => {
  ai.delay.set("transcribe", 20_000);
  await page.goto("/new?goal=learn");
  await page.getByRole("button", { name: "My notes or files" }).click();
  await page.getByLabel("Your notes").fill(NOTES);
  await page.locator('input[type="file"]').setInputFiles(photo("board.png"));
  await expect(page.getByText("picture", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Teach me" }).click();
  await expect(page).toHaveURL(/\/set\//);
  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.getByRole("region", { name: "Text so far" })).toContainText("Glycolysis happens in the cytoplasm");
  await page.getByRole("button", { name: "Carry on with this" }).click();
  await expect(page.getByRole("button", { name: "Start the quick check" })).toBeVisible();
});

test("a photo that won't read can be tried again or replaced", async ({ page, ai }) => {
  ai.fail.set("transcribe", "The model is busy.");
  await page.goto("/assignment/new");
  await page.locator('input[type="file"]').setInputFiles(photo("board.png"));
  await expect(page.getByText("picture", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add it" }).click();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText(/takes the place of the photos/)).toBeVisible();
  await page.getByLabel("The instructions").fill("Enzyme lab. Test five pH values.");
  await page.getByRole("button", { name: "Read them" }).click();
  await expect(page.getByText("You test how pH changes")).toBeVisible();
});

test("too much text is refused before anything is lost", async ({ page }) => {
  await page.goto("/assignment/new");
  await page.locator('input[type="file"]').setInputFiles({ name: "long.txt", mimeType: "text/plain", buffer: Buffer.from("word ".repeat(11_990)) });
  await expect(page.getByText("11,990 words")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add it" })).toBeEnabled();
  await page.getByLabel("The instructions").fill("x".repeat(500));
  await expect(page.getByText(/characters more than fits here/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Add it" })).toBeDisabled();
});

test("scanned pages inside a typed PDF are read too", async ({ page }) => {
  await page.goto("/assignment/new");
  await page.locator('input[type="file"]').setInputFiles(pdfFile("mixed.pdf", 3, "Unit three worksheet, answer all of the questions on the pages that follow this one and show your work", [1]));
  await expect(page.getByText(/words, 1 scanned page$/)).toBeVisible();
});
