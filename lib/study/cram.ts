import { interleaveBySet, reviewPlan, type ExamItem } from "./exam";
import type { StoredCard } from "./schedule";
import type { Verdict } from "./types";

// Cramming: too little time to space reviews over days, so the time goes to
// what would cost the most marks, and the sessions are spread as far apart as
// the hours left allow (with a night's sleep in between when there is one).

const MIN = 60_000;
const DAY = 86_400_000;

/** About how long one question takes in a drill, counting the times it comes back. */
const SECONDS_PER_QUESTION = 80;

export const cramSize = (minutes: number) => Math.max(4, Math.round((minutes * 60) / SECONDS_PER_QUESTION));

/**
 * What to drill in the time there is: questions likely to be lost on the day
 * first (missed and never-tried ones count as lost), one per idea before a
 * second on any, then the rest. Sets take turns.
 */
export function pickCram(items: ExamItem[], cards: Map<string, StoredCard>, last: Map<string, Verdict>, testAt: number, count: number): ExamItem[] {
  const missed = items.filter((i) => last.get(i.id) === "wrong");
  // Sets take turns within each group, before the count cuts the list short.
  const planned = unique([missed, reviewPlan(items, cards, testAt, last), items].flatMap(interleaveBySet));
  const ideas = new Set<string>();
  const first: ExamItem[] = [];
  const more: ExamItem[] = [];
  for (const i of planned) {
    const idea = `${i.setId}:${(i.concept || i.prompt).toLowerCase()}`;
    (ideas.has(idea) ? more : first).push(i);
    ideas.add(idea);
  }
  return interleaveBySet([...first, ...more].slice(0, count));
}

function unique(items: ExamItem[]): ExamItem[] {
  return [...new Map(items.map((i) => [i.id, i])).values()];
}

export type CramBlock = { at: number; minutes: number; kind: "fill" | "again" | "warmup" };

const FIRST_UP = 7;
const LAST_UP = 23;
const MAX_DAYS = 5;

const awake = (at: number) => {
  const h = new Date(at).getHours();
  return h >= FIRST_UP && h < LAST_UP;
};

/**
 * When to study between now and the test: a first go now, a second after a
 * break, one a day if there are days left, and a short warm-up an hour before.
 * Nothing is planned for the middle of the night.
 */
export function cramTimeline(now: number, testAt: number): CramBlock[] {
  const left = (testAt - now) / MIN;
  if (left < 10) return [];
  const minutes = left >= 120 ? 40 : Math.max(10, Math.floor(left / 2 / 5) * 5);
  const blocks: CramBlock[] = [{ at: now, minutes, kind: "fill" }];
  const second = now + (minutes + 60) * MIN;
  if (awake(second) && second + 55 * MIN <= testAt) blocks.push({ at: second, minutes: 25, kind: "again" });
  const testDay = new Date(testAt).toDateString();
  for (let d = 1; d <= MAX_DAYS; d++) {
    const day = new Date(now + d * DAY);
    if (day.toDateString() === testDay || day.getTime() >= testAt) break;
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.min(20, Math.max(9, new Date(now).getHours()))).getTime();
    blocks.push({ at, minutes: 25, kind: "again" });
  }
  const warm = testAt - 60 * MIN;
  const lastBlock = blocks[blocks.length - 1];
  if (warm >= lastBlock.at + (lastBlock.minutes + 60) * MIN) blocks.push({ at: warm, minutes: 10, kind: "warmup" });
  return blocks;
}
