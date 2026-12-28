"use client";
import { beginStudy, generatePrimer, generateQuestionsSoon, transcribePhotos } from "./jobs";
import { getLibrary, saveSet, updateSet } from "./store";
import { batches, guessTitle, toSections } from "@/lib/study/chunk";
import { newId } from "@/lib/study/ids";
import type { Origin, Pace, StudyGoal, StudySet } from "@/lib/study/types";

// Creating a set returns at once so the set page can open while questions
// are written; the slow parts happen in background jobs.

export const MAX_MATERIAL_CHARS = 400_000;

/** What the student came to do, and how long they have for it. */
export type StudyOptions = { goal?: StudyGoal; pace?: Pace; prior?: string };

function blank(courseId: string | null, title: string, origin: Origin, { goal = "learn", pace = "full", prior }: StudyOptions): StudySet {
  const now = Date.now();
  return { id: newId("s"), courseId, title, origin, createdAt: now, updatedAt: now, sections: [], sources: [], items: [], nextBatch: 0, notes: null, map: null, podcast: null, goal, pace, ...(prior?.trim() ? { prior: prior.trim() } : {}) };
}

export function createFromText(text: string, courseId: string | null, title?: string, options: StudyOptions = {}): string {
  const trimmed = text.slice(0, MAX_MATERIAL_CHARS);
  const set = { ...blank(courseId, title?.trim() || guessTitle(trimmed), "notes", options), sections: toSections(trimmed) };
  saveSet(set);
  beginStudy(set.id);
  return set.id;
}

export function createFromTopic(topic: string, courseId: string | null, level: "intro" | "exam", options: StudyOptions = {}): string {
  const set = blank(courseId, topic.trim().slice(0, 80), "web", options);
  saveSet(set);
  void generatePrimer(set.id, topic.trim(), level, options.pace);
  return set.id;
}

/** Photos of notes are transcribed in the background; the set opens right away. */
export function createFromImages(images: string[], courseId: string | null, title: string, options: StudyOptions = {}): string {
  const set = { ...blank(courseId, title, "notes", options), notes: "" };
  saveSet(set);
  void transcribePhotos(set.id, images);
  return set.id;
}

/** Adds more material (another lecture, chapter or photo transcript) to an existing set. */
export function appendText(setId: string, text: string) {
  const set = getLibrary().sets[setId];
  if (!set) return;
  const offset = set.sections.length;
  const added = toSections(text).map((s) => ({ ...s, id: s.id + offset }));
  // The last old batch may absorb the first new section, so start from it.
  const firstNewBatch = Math.max(0, batches(set.sections).length - 1);
  updateSet(setId, (s) => ({ ...s, sections: [...s.sections, ...added], nextBatch: firstNewBatch, notes: null, map: null, podcast: null, sheet: null }));
  generateQuestionsSoon(setId);
}
