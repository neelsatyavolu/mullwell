import { expect, seedSet, test } from "./helpers";

test("a class holds its sets and tests, and each door opens for it", async ({ page }) => {
  await seedSet(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Class", exact: true }).or(page.getByRole("link", { name: "Add a class" })).first().click();
  await page.getByLabel("What's it called?").fill("Biology");
  await page.getByRole("button", { name: "Add class" }).click();
  // Today has the same doors, so wait for the class's own.
  await expect(page.getByRole("heading", { level: 1, name: "Biology" })).toBeVisible();
  await page.getByRole("link", { name: /Cram for a test/ }).click();
  await expect(page.getByLabel("Class")).toHaveValue(/.+/);
  await page.goBack();
  await page.goto("/set/s_seed?tab=more");
  await page.getByRole("combobox", { name: "Class" }).selectOption({ label: "Biology" });
  await page.getByRole("link", { name: "Biology" }).click();
  await page.getByRole("link", { name: "Test", exact: true }).click();
  await page.getByLabel(/What's it called/).fill("Midterm");
  await page.getByLabel("Day").fill(new Date(Date.now() + 9 * 86_400_000).toLocaleDateString("en-CA"));
  await page.getByLabel("Cellular respiration").check();
  await page.getByRole("button", { name: "Make my plan" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Midterm" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Study today" })).toBeVisible();
});

test("with nothing connected, every start page says how to connect", async ({ page, ai }) => {
  ai.connected = false;
  for (const goal of ["learn", "cram", "review"]) {
    await page.goto(`/new?goal=${goal}`);
    await expect(page.getByText(/Connect your ChatGPT or Grok/)).toBeVisible();
  }
});

test("a cram test in the past can't be planned", async ({ page }) => {
  await seedSet(page);
  await page.goto("/new?goal=cram");
  await page.getByLabel("Cellular respiration").check();
  await expect(page.getByRole("button", { name: "Make my plan" })).toBeEnabled();
  await page.getByLabel("Day").fill("2020-01-01");
  await expect(page.getByText("That time has already passed.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Make my plan" })).toBeDisabled();
});

test("sets from before the redesign still open and work", async ({ page }) => {
  const step = { id: "st1", title: "Glycolysis", goal: "", sections: [2], probeId: null, familiarity: "new", explanations: ["### Big idea\nGlucose is split. [§2]"], checkpointIds: ["s_seed_q0"], tries: 1, status: "done" };
  await seedSet(page, { lesson: { phase: "done", steps: [step], current: 0, createdAt: 1 } });
  await page.goto("/set/s_seed");
  await expect(page.getByRole("heading", { name: "You've been through it all" })).toBeVisible();
  await page.getByRole("tab", { name: "Practice" }).click();
  await expect(page.getByText("1 of 6")).toBeVisible();
});

test("a missing page and a missing set say so", async ({ page }) => {
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { name: "Nothing down here" })).toBeVisible();
  await page.goto("/set/nope");
  await expect(page.getByRole("heading", { name: "Set not found" })).toBeVisible();
});

test("signing out and back in", async ({ page, user }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  await page.getByLabel("Email").fill(user);
  await page.getByLabel(/^Password/).fill("correct horse battery");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Fill the well." })).toBeVisible();
});
