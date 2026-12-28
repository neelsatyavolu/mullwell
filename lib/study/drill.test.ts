import { describe, expect, it } from "vitest";
import { answerInDrill, dropFromDrill, drillProgress, nextInDrill, startDrill, stillShaky, type Drill, type DrillAnswer } from "./drill";

const right: DrillAnswer = { verdict: "right", confidence: "unsure", hints: 0 };
const sure: DrillAnswer = { ...right, confidence: "sure" };
const wrong: DrillAnswer = { ...right, verdict: "wrong" };
const ids = (n: number) => Array.from({ length: n }, (_, i) => `q${i}`);

/** Plays the drill to the end, answering with `play`; returns the order asked. */
function run(drill: Drill, play: (id: string, nth: number) => DrillAnswer, limit = 500) {
  const asked: string[] = [];
  let d = drill;
  for (let id = nextInDrill(d); id && asked.length < limit; id = nextInDrill(d)) {
    asked.push(id);
    d = answerInDrill(d, id, play(id, asked.filter((x) => x === id).length));
  }
  return { asked, drill: d };
}

describe("drill", () => {
  it("finishes a sure, unaided first answer at once", () => {
    expect(run(startDrill(ids(3), 2), () => sure).asked).toEqual(["q0", "q1", "q2"]);
  });

  it("asks everything else until it's recalled `target` times, with others in between", () => {
    const { asked, drill } = run(startDrill(ids(10), 2), () => right);
    expect(asked).toHaveLength(20);
    expect(drillProgress(drill)).toMatchObject({ done: 10, total: 10, share: 1 });
    // At least three others in between, even at the tail when few are left.
    for (const id of ids(8)) expect(asked.lastIndexOf(id) - asked.indexOf(id)).toBeGreaterThanOrEqual(4);
  });

  it("brings a miss back after a few others and starts its count again", () => {
    const { asked } = run(startDrill(ids(8), 1), (id, nth) => (id === "q0" && nth === 1 ? wrong : right));
    expect(asked.slice(0, 5)).toEqual(["q0", "q1", "q2", "q3", "q0"]);
  });

  it("doesn't count an answer that needed a hint", () => {
    const { asked } = run(startDrill(["a", "b"], 1), (id, nth) => (id === "a" && nth === 1 ? { ...sure, hints: 1 } : right));
    expect(asked.filter((x) => x === "a")).toHaveLength(2);
  });

  it("never repeats a question back to back while another is left, and always ends", () => {
    const { asked, drill } = run(startDrill(ids(12), 2), (_, nth) => (nth < 3 ? wrong : right));
    expect(nextInDrill(drill)).toBeNull();
    const repeats = asked.filter((x, i) => i > 0 && asked[i - 1] === x && new Set(asked.slice(i)).size > 1);
    expect(repeats).toEqual([]);
  });

  it("keeps only a handful in play at once", () => {
    let d = startDrill(ids(20), 2);
    for (let i = 0; i < 40; i++) {
      const id = nextInDrill(d)!;
      d = answerInDrill(d, id, wrong);
      expect(drillProgress(d).open).toBeLessThanOrEqual(6);
    }
  });

  it("lists what's still shaky, most missed first, and lets a question be removed", () => {
    let d = startDrill(["a", "b", "c"], 1);
    d = answerInDrill(answerInDrill(answerInDrill(d, "a", wrong), "b", wrong), "b", wrong);
    expect(stillShaky(d)).toEqual(["b", "a"]);
    expect(stillShaky(dropFromDrill(d, "b"))).toEqual(["a"]);
    expect(nextInDrill(startDrill([], 1))).toBeNull();
    expect(drillProgress(startDrill([], 1)).share).toBe(0);
  });
});
