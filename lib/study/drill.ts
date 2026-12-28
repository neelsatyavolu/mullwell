import type { Confidence, Verdict } from "./types";

// A drill: a short set of questions worked until each is recalled, not just
// seen. A miss comes back after a few others; a right answer comes back after
// a longer gap until it's been recalled `target` times. Only a handful are in
// play at once, so the gaps stay short enough to remember across.
// Used to lock in a lesson (target 1) and to cram (target 2).

const MISS_GAP = 3;
const HIT_GAP = 6;
/** Started but not finished questions at any one time. */
const MAX_OPEN = 6;

export type DrillCard = { id: string; hits: number; misses: number; seen: number; /** The turn from which it may come back. */ due: number; done: boolean };
export type Drill = { target: number; turn: number; last: string | null; cards: DrillCard[] };
export type DrillAnswer = { verdict: Verdict; confidence: Confidence; hints: number };

export function startDrill(ids: string[], target: number): Drill {
  return { target, turn: 0, last: null, cards: [...new Set(ids)].map((id) => ({ id, hits: 0, misses: 0, seen: 0, due: 0, done: false })) };
}

/** The question to ask now, or null when every one is done. Never the same twice in a row while there's another. */
export function nextInDrill(drill: Drill): string | null {
  const left = drill.cards.filter((c) => !c.done);
  const others = left.filter((c) => c.id !== drill.last);
  const pool = others.length ? others : left;
  if (!pool.length) return null;
  const open = pool.filter((c) => c.seen > 0).sort((a, b) => a.due - b.due);
  const back = open.find((c) => c.due <= drill.turn);
  if (back) return back.id;
  const fresh = pool.find((c) => c.seen === 0);
  const openCount = left.filter((c) => c.seen > 0).length;
  if (fresh && openCount < MAX_OPEN) return fresh.id;
  return (open[0] ?? fresh)!.id;
}

/**
 * The drill after an answer. Right first time, sure and without a hint is
 * finished at once: time is better spent on the rest. A hinted answer doesn't
 * count as recalled.
 */
export function answerInDrill(drill: Drill, id: string, { verdict, confidence, hints }: DrillAnswer): Drill {
  const turn = drill.turn + 1;
  return {
    ...drill,
    turn,
    last: id,
    cards: drill.cards.map((c) => {
      if (c.id !== id) return c;
      const recalled = verdict === "right" && hints === 0;
      const hits = recalled ? c.hits + 1 : 0;
      const known = recalled && c.seen === 0 && confidence === "sure";
      return {
        ...c,
        seen: c.seen + 1,
        hits,
        misses: c.misses + (verdict === "right" ? 0 : 1),
        due: turn + (recalled ? HIT_GAP : MISS_GAP),
        done: known || hits >= drill.target,
      };
    }),
  };
}

/** Takes a question out (the student reported it). */
export function dropFromDrill(drill: Drill, id: string): Drill {
  return { ...drill, cards: drill.cards.filter((c) => c.id !== id) };
}

export function drillProgress(drill: Drill): { done: number; open: number; total: number; share: number } {
  const done = drill.cards.filter((c) => c.done).length;
  const partial = drill.cards.reduce((n, c) => n + (c.done ? 1 : Math.min(c.hits, drill.target) / drill.target), 0);
  return { done, open: drill.cards.filter((c) => !c.done && c.seen > 0).length, total: drill.cards.length, share: drill.cards.length ? partial / drill.cards.length : 0 };
}

/** Questions seen but not recalled by the end, most missed first. */
export function stillShaky(drill: Drill): string[] {
  return drill.cards.filter((c) => c.seen > 0 && !c.done).sort((a, b) => b.misses - a.misses).map((c) => c.id);
}
