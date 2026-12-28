import { describe, expect, it } from "vitest";
import { nextThing } from "./next";

const now = 1_700_000_000_000;
const HOUR = 3_600_000;
const base = { now, exams: [], reviews: 0, fresh: 0, lessonSetId: null };

describe("nextThing", () => {
  it("puts a test in the next day and a half first, nearest first", () => {
    const exams = [{ id: "later", at: now + 30 * HOUR, atRisk: 3 }, { id: "soon", at: now + 5 * HOUR, atRisk: 3 }];
    expect(nextThing({ ...base, exams, reviews: 9 })).toEqual({ kind: "cram", examId: "soon" });
  });
  it("skips tests that are past, far off or already in hand", () => {
    const exams = [{ id: "past", at: now - HOUR, atRisk: 3 }, { id: "far", at: now + 80 * HOUR, atRisk: 3 }, { id: "ready", at: now + HOUR, atRisk: 0 }];
    expect(nextThing({ ...base, exams })).toEqual({ kind: "none" });
  });
  it("goes reviews, then the open lesson, then new questions", () => {
    expect(nextThing({ ...base, reviews: 2, fresh: 1, lessonSetId: "s" }).kind).toBe("review");
    expect(nextThing({ ...base, fresh: 1, lessonSetId: "s" })).toEqual({ kind: "lesson", setId: "s" });
    expect(nextThing({ ...base, fresh: 1 }).kind).toBe("review");
  });
});
