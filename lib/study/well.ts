import { knownAt, lastVerdicts } from "./exam";
import type { StoredCard } from "./schedule";
import type { Attempt, Item, Verdict } from "./types";

// The well: how full a set (or everything) is. The level is the share of its
// questions the student would likely still get right tomorrow, so it only
// rises by recalling things and it sinks as they fade. There are no points.

const DAY = 86_400_000;

/** 0 to 1. Never-tried and last-missed questions count as empty; a partly right one as half of its recall. */
export function wellLevel(items: Pick<Item, "id">[], cards: Record<string, StoredCard>, last: Map<string, Verdict>, now: number): number {
  if (!items.length) return 0;
  const total = items.reduce((sum, i) => {
    const recall = knownAt(i.id, cards[i.id], now + DAY, last);
    return sum + (last.get(i.id) === "partly" ? recall / 2 : recall);
  }, 0);
  return total / items.length;
}

/** A level as a whole percent. Only a truly full well says 100, and any water at all shows at least 1. */
export function levelPercent(level: number): number {
  if (level <= 0) return 0;
  return Math.min(level >= 0.995 ? 100 : 99, Math.max(1, Math.round(level * 100)));
}

const verdictCache = new WeakMap<object, Map<string, Verdict>>();

/** Latest verdicts for the library's attempts, worked out once per version of them. */
export function verdictsOf(attempts: Record<string, Attempt>): Map<string, Verdict> {
  const cached = verdictCache.get(attempts);
  if (cached) return cached;
  const fresh = lastVerdicts(Object.values(attempts));
  verdictCache.set(attempts, fresh);
  return fresh;
}
