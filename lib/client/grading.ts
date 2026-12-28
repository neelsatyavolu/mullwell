"use client";
import { runTask } from "./ai";
import { getLibrary } from "./store";
import { gradeLocally } from "@/lib/study/grade";
import { leaksAnswer, localHint, maxHints } from "@/lib/study/hints";
import { firstObject } from "@/lib/study/ndjson";
import type { AttemptSource, Item, Verdict } from "@/lib/study/types";

// Grading an answer and giving hints on a question. Both work without the
// model where they can: exact answers are checked here, and a hint always
// comes even when the provider can't be reached.

export type Graded = { verdict: Verdict; feedback: string; missing: string; source?: AttemptSource; /** Hints shown before answering. */ hints?: number };

const VERDICTS = new Set<Verdict>(["right", "partly", "wrong"]);

export async function gradeWithModel(item: Item, response: string, mode: "answer" | "explain"): Promise<Graded | null> {
  const { text } = await runTask("grade", { mode, prompt: item.prompt, answer: item.answer, quote: item.quote, response });
  const obj = firstObject(text);
  if (!obj || !VERDICTS.has(obj.verdict as Verdict)) return null;
  return { verdict: obj.verdict as Verdict, feedback: String(obj.feedback ?? ""), missing: String(obj.missing ?? ""), source: "model" };
}

/** Grades locally when possible, else asks the model. Null when the model grader failed. */
export async function gradeResponse(item: Item, response: string | number): Promise<Graded | null> {
  const local = gradeLocally(item, response);
  if (local) {
    const feedback = local === "right" ? "" : `The answer is “${item.answer}”.`;
    return { verdict: local, feedback, missing: "", source: "local" };
  }
  return gradeWithModel(item, String(response), "answer");
}

const MAX_HINT_CHARS = 300;

/** The next hint for a question, a little stronger than the ones in `given`. */
export async function nextHint(item: Item, attempt: string, given: string[]): Promise<string> {
  const fallback = localHint(item, given.length);
  // The last hint before the answer needs no model: rule out a choice, or show the shape of the word.
  if (item.kind !== "short" && given.length === maxHints(item) - 1) return fallback;
  const set = Object.values(getLibrary().sets).find((s) => s.items.some((i) => i.id === item.id));
  const sections = set?.sections.filter((s) => s.id === item.section) ?? [];
  if (!sections.length) return fallback;
  try {
    const { text } = await runTask("hint", { sections, prompt: item.prompt, choices: item.choices, answer: item.answer, attempt, given });
    const hint = text.trim().slice(0, MAX_HINT_CHARS);
    return hint && !leaksAnswer(hint, item) && !given.includes(hint) ? hint : fallback;
  } catch (err) {
    console.warn("[hint]", err instanceof Error ? err.message : err);
    return fallback;
  }
}
