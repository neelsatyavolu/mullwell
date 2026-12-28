import { describe, expect, it } from "vitest";
import { Rating } from "ts-fsrs";
import { cramSize, cramTimeline, pickCram } from "./cram";
import { readinessAt, reviewPlan, type ExamItem } from "./exam";
import { newCard, review } from "./schedule";
import type { Verdict } from "./types";

const item = (id: string, setId = "s", concept = id): ExamItem => ({ id, setId, kind: "short", prompt: id, answer: "a", quote: "", section: 1, explain: "", concept, status: "ok" });
const at = (h: number, m = 0, d = 10) => new Date(2026, 2, d, h, m).getTime();
const now = at(18);
const HOUR = 3_600_000;

describe("a test in a few hours", () => {
  const missed = new Map([["a", review(newCard(now), Rating.Again, now)]]);
  const last = new Map<string, Verdict>([["a", "wrong"]]);
  it("still counts a question just missed as at risk", () => {
    expect(readinessAt([item("a")], missed, now + HOUR, last)).toMatchObject({ recalled: 0, shaky: 1 });
    expect(reviewPlan([item("a")], missed, now + HOUR, last)).toHaveLength(1);
  });
});

describe("pickCram", () => {
  const known = review(newCard(now), Rating.Easy, now);
  it("puts misses first, then untried, and what's known last", () => {
    const cards = new Map([["known", known], ["miss", review(newCard(now), Rating.Again, now)]]);
    const last = new Map<string, Verdict>([["known", "right"], ["miss", "wrong"]]);
    const got = pickCram([item("known"), item("new"), item("miss")], cards, last, now + 12 * HOUR, 3);
    expect(got.map((i) => i.id)).toEqual(["miss", "new", "known"]);
  });
  it("covers each idea once before asking about any twice", () => {
    const got = pickCram([item("a1", "s", "Osmosis"), item("a2", "s", "osmosis"), item("b1", "s", "Diffusion")], new Map(), new Map(), now + HOUR, 2);
    expect(got.map((i) => i.id)).toEqual(["a1", "b1"]);
  });
  it("takes turns between sets", () => {
    const got = pickCram([item("a", "s1"), item("b", "s1"), item("c", "s2")], new Map(), new Map(), now + HOUR, 3);
    expect(got.map((i) => i.setId)).toEqual(["s1", "s2", "s1"]);
  });
  it("never leaves a set out because another came first", () => {
    const many = (set: string) => Array.from({ length: 8 }, (_, n) => item(`${set}${n}`, set));
    const got = pickCram([...many("s1"), ...many("s2")], new Map(), new Map(), now + HOUR, 8);
    expect(got.filter((i) => i.setId === "s2")).toHaveLength(4);
  });
});

it("cramSize grows with the time and never drops below a handful", () => {
  expect(cramSize(1)).toBe(4);
  expect(cramSize(40)).toBeGreaterThan(cramSize(20));
});

describe("cramTimeline", () => {
  const kinds = (from: number, to: number) => cramTimeline(from, to).map((b) => b.kind);
  it("has nothing to plan once it's about to start", () => {
    expect(cramTimeline(now, now + 5 * 60_000)).toEqual([]);
    expect(cramTimeline(now, now - HOUR)).toEqual([]);
  });
  it("is one short block with an hour to go, leaving time to spare", () => {
    const [block, ...rest] = cramTimeline(now, now + HOUR);
    expect(rest).toEqual([]);
    expect(block).toEqual({ at: now, minutes: 30, kind: "fill" });
  });
  it("tonight for tomorrow: now, again after a break, then a warm-up in the morning", () => {
    expect(kinds(now, at(9, 0, 11))).toEqual(["fill", "again", "warmup"]);
    expect(cramTimeline(now, at(9, 0, 11))[2].at).toBe(at(8, 0, 11));
  });
  it("lets the student sleep", () => {
    expect(kinds(at(22, 30), at(9, 0, 11))).toEqual(["fill", "warmup"]);
    expect(kinds(at(1), at(9))).toEqual(["fill", "warmup"]);
  });
  it("spreads out over the days there are", () => {
    expect(kinds(now, at(9, 0, 14))).toEqual(["fill", "again", "again", "again", "again", "warmup"]);
  });
  it("never overlaps or runs past the test", () => {
    for (let h = 0; h < 24; h++) for (const left of [0.2, 0.5, 1, 2, 3, 5, 9, 14, 30, 60, 200]) {
      const start = at(h, 20);
      const end = start + left * HOUR;
      const blocks = cramTimeline(start, end);
      blocks.forEach((b, i) => {
        expect(b.at + b.minutes * 60_000).toBeLessThanOrEqual(blocks[i + 1]?.at ?? end);
      });
    }
  });
});
