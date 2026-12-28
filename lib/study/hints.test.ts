import { describe, expect, it } from "vitest";
import { leaksAnswer, localHint, maxHints } from "./hints";
import type { Item } from "./types";

const item = (over: Partial<Item>): Item => ({ id: "i", kind: "short", prompt: "Why is oxygen needed?", answer: "It is the final electron acceptor", quote: "Oxygen is the final electron acceptor and forms water in the chain.", section: 1, explain: "", concept: "", status: "ok", ...over });

describe("leaksAnswer", () => {
  it("catches the answer in any case or punctuation, as whole words only", () => {
    const cloze = item({ kind: "cloze", answer: "Mitosis", prompt: "____ makes two cells" });
    expect(leaksAnswer("Think: MITOSIS!", cloze)).toBe(true);
    expect(leaksAnswer("Not meiosis, the other one", cloze)).toBe(false);
  });
  it("allows words the question already uses", () => {
    expect(leaksAnswer("Think about oxygen", item({ answer: "oxygen" }))).toBe(false);
  });
});

describe("localHint", () => {
  it("rules out wrong choices only, a different one each time", () => {
    const mcq = item({ kind: "mcq", choices: ["A1", "B1", "C1"], correct: 1, answer: "B1" });
    const hints = [localHint(mcq, 0), localHint(mcq, 1)];
    expect(new Set(hints).size).toBe(2);
    expect(hints.join()).not.toContain("B1");
  });
  it("gives the shape of a missing word, and the start of the source", () => {
    expect(localHint(item({ kind: "cloze", answer: "cytoplasm" }), 0)).toBe("It starts with “c” and has 9 letters.");
    expect(localHint(item({ kind: "cloze", answer: "electron transport chain" }), 0)).toContain("3 words");
    const short = item({});
    const hints = [0, 1, 2].map((n) => localHint(short, n));
    expect(hints.some((h) => leaksAnswer(h, short))).toBe(false);
    expect(new Set(hints).size).toBe(3);
    expect(localHint(item({ kind: "cloze", answer: "cytoplasm" }), 1)).toContain("cytop");
  });
});

it("offers fewer hints when there are choices to rule out", () => {
  expect(maxHints({ kind: "mcq" })).toBeLessThan(maxHints({ kind: "short" }));
});
