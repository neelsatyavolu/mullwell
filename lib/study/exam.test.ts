import { describe, expect, it } from "vitest";
import { Rating } from "ts-fsrs";
import { daysUntil, examTime, missedConcepts, perDay, pickPracticeTest, readinessAt, reviewPlan, type ExamItem } from "./exam";
import { newCard, review } from "./schedule";
import type { Attempt } from "./types";

const item = (id: string, setId = "s1", concept = id): ExamItem => ({
  id, setId, kind: "short", prompt: `Q ${id}`, answer: "a", quote: "", section: 1, explain: "", concept, status: "ok",
});
const at = (itemId: string, verdict: Attempt["verdict"], when = 1): Attempt => ({ itemId, setId: "s1", at: when, verdict, confidence: "sure" });

describe("readinessAt", () => {
  const DAY = 86_400_000;
  const now = Date.UTC(2026, 9, 1);

  it("counts a card that will have faded by test day as shaky", () => {
    const testAt = now + 120 * DAY;
    const cards = new Map([["a", review(newCard(now), Rating.Hard, now)]]);
    expect(readinessAt([item("a")], cards, testAt)).toEqual({ total: 1, recalled: 0, shaky: 1, untried: 0 });
  });

  it("counts a fresh Easy card as recalled and a missing card as untried", () => {
    const cards = new Map([["a", review(newCard(now), Rating.Easy, now)]]);
    expect(readinessAt([item("a"), item("b")], cards, now + DAY)).toEqual({ total: 2, recalled: 1, shaky: 0, untried: 1 });
  });

  it("counts a miss the evening before the test as at risk, not recalled", () => {
    const cards = new Map([["a", review(newCard(now), Rating.Again, now)]]);
    expect(readinessAt([item("a")], cards, now + 13 * 3_600_000)).toEqual({ total: 1, recalled: 0, shaky: 1, untried: 0 });
  });
});

describe("reviewPlan", () => {
  it("lists what will likely be forgotten by test day, never-studied first", () => {
    const now = Date.UTC(2026, 9, 1);
    const testAt = now + 20 * 86_400_000;
    const strong = review(review(newCard(now), Rating.Easy, now), Rating.Easy, now + 15 * 86_400_000);
    const weak = review(newCard(now), Rating.Hard, now);
    const cards = new Map([["strong", strong], ["weak", weak]]);
    const plan = reviewPlan([item("strong"), item("weak"), item("new")], cards, testAt).map((i) => i.id);
    expect(plan[0]).toBe("new");
    expect(plan).toContain("weak");
  });
});

describe("pickPracticeTest", () => {
  it("leans on weak questions and interleaves sets", () => {
    const items = [item("a", "s1"), item("b", "s1"), item("c", "s2"), item("d", "s2"), item("e", "s1"), item("f", "s2")];
    const attempts = [at("a", "right"), at("b", "right"), at("c", "right")];
    const test = pickPracticeTest(items, attempts, 4, 42);
    expect(test).toHaveLength(4);
    expect(test.filter((i) => ["d", "e", "f"].includes(i.id)).length).toBeGreaterThanOrEqual(2);
    for (let k = 1; k < test.length; k++) if (test[k].setId === test[k - 1].setId) {
      // Only allowed once one set has run out.
      expect(new Set(test.slice(k).map((i) => i.setId)).size).toBe(1);
    }
    expect(pickPracticeTest(items, attempts, 4, 42).map((i) => i.id)).toEqual(test.map((i) => i.id));
  });

  it("returns everything when asked for more than exists", () => {
    expect(pickPracticeTest([item("a"), item("b")], [], 10, 1)).toHaveLength(2);
  });
});

it("daysUntil counts calendar days", () => {
  const now = new Date(2026, 9, 24, 22, 0).getTime();
  expect(daysUntil("2026-10-24", now)).toBe(0);
  expect(daysUntil("2026-10-27", now)).toBe(3);
  expect(daysUntil("2026-10-20", now)).toBe(-4);
});

it("perDay and missedConcepts", () => {
  expect(perDay(10, 3)).toBe(4);
  expect(perDay(10, 0)).toBe(10);
  expect(missedConcepts([
    { item: item("a", "s", "ATP"), verdict: "wrong" },
    { item: item("b", "s", "Krebs"), verdict: "partly" },
    { item: item("c", "s", "ATP"), verdict: "wrong" },
    { item: item("d", "s", "DNA"), verdict: "right" },
  ])).toEqual(["ATP", "Krebs"]);
});

it("examTime uses the start time when it's known, else 9am", () => {
  expect(examTime("2026-03-10", "13:45")).toBe(new Date(2026, 2, 10, 13, 45).getTime());
  expect(examTime("2026-03-10")).toBe(new Date(2026, 2, 10, 9).getTime());
  expect(examTime("2026-03-10", "soon")).toBe(new Date(2026, 2, 10, 9).getTime());
});
