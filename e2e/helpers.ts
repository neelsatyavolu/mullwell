import { randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";
import { fakeAi, type FakeAi } from "./fake-ai";
import { answerOf, BANK, NOTES } from "./material";

// Each test gets its own account (from its own address, so sign-up limits
// don't apply between tests) and fails on any error in the page.

export const test = base.extend<{ ai: FakeAi; user: string }>({
  ai: async ({ page }, provide) => provide(await fakeAi(page)),
  user: [
    async ({ page, context, ai }, provide) => {
      void ai;
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
      const n = randomUUID();
      const email = `${n}@example.com`;
      const ip = [10, ...n.replace(/\D/g, "").padEnd(9, "1").slice(0, 9).match(/.{3}/g)!.map((x) => Number(x) % 250)].join(".");
      const res = await context.request.post("/api/account/register", { data: { email, password: "correct horse battery" }, headers: { "x-forwarded-for": ip, "x-real-ip": ip, origin: "http://localhost:3107" } });
      expect(res.status(), await res.text()).toBe(200);
      await provide(email);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

type Change = { kind: string; id: string; data: unknown; updatedAt: number };

/** Puts a finished set (checked questions, notes) in the account, as another device would have. */
export async function seedSet(page: Page, over: Record<string, unknown> = {}, extra: Change[] = []): Promise<string> {
  const id = (over.id as string) ?? "s_seed";
  const now = Date.now();
  const [head, ...rest] = NOTES.split(/\n\n## /);
  const sections = [{ id: 1, title: "Cellular respiration", text: head.split("\n").slice(1).join("\n") }, ...rest.map((r, i) => ({ id: i + 2, title: r.split("\n")[0], text: r.split("\n").slice(1).join("\n") }))];
  const items = BANK.map((q, i) => ({ ...q, id: `${id}_q${i}`, answer: answerOf(q), section: sections.find((s) => s.text.includes(q.quote))!.id, status: "ok" }));
  const set = { id, courseId: null, title: "Cellular respiration", origin: "notes", createdAt: now, updatedAt: now, sections, sources: [], items, nextBatch: 1, notes: null, map: null, podcast: null, ...over };
  await push(page, [{ kind: "sets", id, data: set, updatedAt: now }, ...extra]);
  return id;
}

export async function push(page: Page, changes: Change[]) {
  const res = await page.context().request.post("/api/sync", { data: { changes }, headers: { origin: "http://localhost:3107" } });
  expect(res.status(), await res.text()).toBe(200);
}

/** Answers the question on screen. `how` is right, wrong or "dunno". */
export async function answer(page: Page, how: "right" | "wrong" | "dunno" = "right", sure: "Sure" | "Unsure" = "Sure") {
  const card = page.locator("article:visible").first();
  await expect(card.getByRole("button", { name: "Check", exact: true })).toBeVisible();
  const prompt = await card.locator("h2.question").innerText();
  const q = BANK.find((b) => b.prompt === prompt);
  if (!q) throw new Error(`Unknown question: ${prompt}`);
  if (how === "dunno") {
    await card.getByRole("button", { name: /I don.t know/ }).click();
    return q;
  }
  if (q.kind === "mcq") {
    const text = how === "right" ? q.choices![q.correct!] : q.choices!.find((_, i) => i !== q.correct)!;
    await card.getByRole("group", { name: "Choices" }).or(card.locator(".choices")).first().getByRole("button", { name: text }).click();
  } else await card.getByLabel("Your answer").fill(how === "right" ? q.answer! : "something wrong");
  const pill = card.getByRole("button", { name: sure, exact: true });
  if (await pill.count()) await pill.click();
  await card.getByRole("button", { name: "Check", exact: true }).click();
  await expect(card.locator(".verdict").first()).toBeVisible();
  return q;
}

/** No sideways scroll, and nothing visible sticking out of the window. */
export async function expectFits(page: Page) {
  const wide = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth <= w) return [];
    // Anything cut off by a scrolling or clipping parent isn't what widens the page.
    const clipped = (e: Element | null): boolean => Boolean(e) && e !== document.body && (getComputedStyle(e!).overflowX !== "visible" || clipped(e!.parentElement));
    const out = [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > w + 1 && !clipped(e.parentElement));
    return [`${document.documentElement.scrollWidth} > ${w}`, ...out.slice(0, 5).map((e) => `${e.tagName}.${e.getAttribute("class")}`)];
  });
  expect(wide).toEqual([]);
}
