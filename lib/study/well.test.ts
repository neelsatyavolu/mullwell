import { describe, expect, it } from "vitest";
import { Rating } from "ts-fsrs";
import { newCard, review } from "./schedule";
import { levelPercent, verdictsOf, wellLevel } from "./well";
import type { Attempt, Verdict } from "./types";

const now = 1_700_000_000_000;
const DAY = 86_400_000;
const items = [{ id: "a" }, { id: "b" }];
const good = review(newCard(now), Rating.Good, now);
const last = (o: Record<string, Verdict>) => new Map(Object.entries(o));

describe("wellLevel", () => {
  it("is empty with nothing tried, and with no questions", () => {
    expect(wellLevel(items, {}, new Map(), now)).toBe(0);
    expect(wellLevel([], {}, new Map(), now)).toBe(0);
  });
  it("rises when something is recalled and sinks as it fades", () => {
    const today = wellLevel(items, { a: good }, last({ a: "right" }), now);
    expect(today).toBeGreaterThan(0.4);
    expect(today).toBeLessThanOrEqual(0.5);
    expect(wellLevel(items, { a: good }, last({ a: "right" }), now + 20 * DAY)).toBeLessThan(today);
  });
  it("never rises for a miss, even seconds after it", () => {
    const again = review(newCard(now), Rating.Again, now);
    expect(wellLevel(items, { a: again }, last({ a: "wrong" }), now)).toBe(0);
  });
  it("counts partly right as half", () => {
    const full = wellLevel(items, { a: good }, last({ a: "right" }), now);
    expect(wellLevel(items, { a: good }, last({ a: "partly" }), now)).toBeCloseTo(full / 2);
  });
});

it("levelPercent never rounds to a full or empty well that isn't", () => {
  expect([0, 0.001, 0.5, 0.994, 1].map(levelPercent)).toEqual([0, 1, 50, 99, 100]);
});

it("verdictsOf works out each version of the attempts once and ignores explaining back", () => {
  const base = { itemId: "a", setId: "s", confidence: "sure" as const };
  const attempts: Record<string, Attempt> = { x: { ...base, at: 1, verdict: "wrong" }, y: { ...base, at: 2, verdict: "right", mode: "explain" } };
  expect(verdictsOf(attempts).get("a")).toBe("wrong");
  expect(verdictsOf(attempts)).toBe(verdictsOf(attempts));
});
