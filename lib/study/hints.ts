import { normalize } from "./quote";
import type { Item } from "./types";

// Hints go from a nudge to nearly there, and never give the answer. The first
// ones come from the model; these are the checks on them and the ones that
// need no model, so there's always a next hint.

export const maxHints = (item: Pick<Item, "kind">) => (item.kind === "mcq" ? 2 : 3);

/** Whether a hint says the answer outright. */
export function leaksAnswer(hint: string, item: Pick<Item, "answer" | "prompt">): boolean {
  const key = normalize(item.answer);
  // Words already in the question give nothing away.
  if (!key || ` ${normalize(item.prompt)} `.includes(` ${key} `)) return false;
  return ` ${normalize(hint)} `.includes(` ${key} `);
}

/** A hint that needs no model: rule out a wrong choice, the shape of the missing word, or how the source begins. */
export function localHint(item: Item, given: number): string {
  if (item.kind === "mcq") {
    const wrong = (item.choices ?? []).filter((_, i) => i !== item.correct);
    return wrong.length ? `It isn't “${wrong[given % wrong.length]}”.` : "Read each choice against the question once more.";
  }
  if (item.kind === "cloze") {
    const answer = item.answer.trim();
    if (given > 0) return `It begins “${answer.slice(0, Math.max(2, Math.ceil(answer.length / 2)))}…”`;
    const words = answer.split(/\s+/);
    const shape = words.length > 1 ? `${words.length} words` : `${answer.length} letters`;
    return `It starts with “${answer[0]}” and has ${shape}.`;
  }
  // A little more of the source each time, never the whole of it.
  const words = item.quote.split(/\s+/);
  return `Your source starts: “${words.slice(0, Math.max(2 + given, Math.floor((words.length * (given + 1)) / 5))).join(" ")}…”`;
}
