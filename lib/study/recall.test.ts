import { describe, expect, it } from "vitest";
import { MAX_POINTS, parseRecall, recallScore } from "./recall";

const sections = [{ id: 1 }, { id: 2 }];

describe("parseRecall", () => {
  it("keeps good points, drops junk and unknown sections, and reads the wrap-up", () => {
    const got = parseRecall(
      [{ point: "Glycolysis is in the cytoplasm", status: "got", section: 1 }, { point: "x", status: "maybe" }, "junk", { point: "Oxygen accepts electrons", status: "missed", note: "Look again", section: 99 }, { summary: "You had the start.", followUp: "Where does oxygen come in?" }],
      sections,
    );
    expect(got?.points).toEqual([
      { point: "Glycolysis is in the cytoplasm", status: "got", note: "", section: 1 },
      { point: "Oxygen accepts electrons", status: "missed", note: "Look again", section: null },
    ]);
    expect(got).toMatchObject({ summary: "You had the start.", followUp: "Where does oxygen come in?" });
  });
  it("is null without a single point, and caps how many it keeps", () => {
    expect(parseRecall([{ summary: "Nothing" }], sections)).toBeNull();
    expect(parseRecall(Array.from({ length: 30 }, (_, i) => ({ point: `Idea ${i}`, status: "got" })), sections)?.points).toHaveLength(MAX_POINTS);
  });
});

it("recallScore counts partly as half", () => {
  const p = (status: "got" | "partly" | "missed") => ({ point: "x", status, note: "", section: null });
  expect(recallScore({ points: [p("got"), p("partly"), p("missed"), p("missed")] })).toBe(0.375);
  expect(recallScore({ points: [] })).toBe(0);
});
