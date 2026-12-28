"use client";
import { dayPlus } from "./dates";
import { beginStudy, generatePrimer, generateQuestionsSoon, readPhotos, track, transcribePhotos, UNTITLED } from "./jobs";
import { getLibrary, saveExam, saveSet, updateAssignment, updateSet } from "./store";
import { testsForUnit } from "@/lib/study/assignment";
import { batches, guessTitle, toSections } from "@/lib/study/chunk";
import { newId } from "@/lib/study/ids";
import type { Origin, Pace, StudyGoal, StudySet } from "@/lib/study/types";

// Creating a set returns at once so the set page can open while questions
// are written; the slow parts happen in background jobs.

export const MAX_MATERIAL_CHARS = 400_000;

/** What the student came to do, and how long they have for it. */
export type StudyOptions = {
  goal?: StudyGoal;
  pace?: Pace;
  prior?: string;
  /** Kept as the set's title, instead of one made from the material. */
  title?: string;
  /** What a researched topic has to cover. */
  context?: string;
  unitId?: string;
  /** The assignment or test it's for. */
  assignmentId?: string;
  examId?: string;
};

function blank(courseId: string | null, title: string, origin: Origin, { goal = "learn", pace = "full", prior, unitId, title: given }: StudyOptions): StudySet {
  const now = Date.now();
  return { id: newId("s"), courseId, title, origin, createdAt: now, updatedAt: now, sections: [], sources: [], items: [], nextBatch: 0, notes: null, map: null, podcast: null, goal, pace, ...(unitId ? { unitId } : {}), ...(given ? { titleEdited: true } : {}), ...(prior?.trim() ? { prior: prior.trim() } : {}) };
}

/** Links a new set to what it was made for: an assignment, a test, and any coming test on its unit. */
function link(setId: string, { assignmentId, examId, unitId }: StudyOptions) {
  if (assignmentId) updateAssignment(assignmentId, (a) => ({ ...a, setIds: [...a.setIds, setId] }));
  const { exams } = getLibrary();
  const joins = [...(examId && exams[examId] ? [exams[examId]] : []), ...(unitId ? testsForUnit(Object.values(exams), unitId, dayPlus(0)) : [])];
  for (const exam of new Map(joins.map((e) => [e.id, e])).values()) if (!exam.setIds.includes(setId)) saveExam({ ...exam, setIds: [...exam.setIds, setId] });
}

/** What the student brought: text (typed or read from files), photos, or both. Photos are read in the background; the set opens right away. */
export function createFromMaterial(material: { text: string; images: string[]; title?: string }, courseId: string | null, options: StudyOptions = {}): string {
  const text = material.text.slice(0, MAX_MATERIAL_CHARS);
  const photos = material.images.length > 0;
  const title = options.title ?? (material.title?.trim() || (text.trim() ? guessTitle(text) : UNTITLED));
  const base = blank(courseId, title, "notes", options);
  const set = photos ? { ...base, notes: text } : { ...base, sections: toSections(text) };
  saveSet(set);
  link(set.id, options);
  if (photos) void transcribePhotos(set.id, material.images, text);
  else beginStudy(set.id);
  return set.id;
}

/** No material: Mullwell looks the topic up and writes it. */
export function createFromTopic(topic: string, courseId: string | null, level: "intro" | "exam", options: StudyOptions = {}): string {
  const set: StudySet = { ...blank(courseId, options.title ?? topic.trim().slice(0, 80), "web", options), topic: topic.trim(), ...(options.context ? { context: options.context.slice(0, 2000) } : {}) };
  saveSet(set);
  link(set.id, options);
  void generatePrimer(set.id, level);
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

/** How much more text a set can take before it's too big to sync. */
export const roomIn = (set: StudySet) => MAX_MATERIAL_CHARS - 2 - (set.sections.length ? set.sections.reduce((n, s) => n + s.text.length, 0) : heldText(set).length);

/** The same, for whatever mix of text and photos they brought. */
export function appendMaterial(setId: string, { text, images }: { text: string; images: string[] }) {
  void track(setId, "prepare", async () => {
    const add = (more: string) => {
      const set = getLibrary().sets[setId];
      if (set && more.length > roomIn(set)) throw new Error("This set is full. Make a new one for the rest, in the same unit or class.");
      appendText(setId, more);
    };
    if (text.trim()) add(text);
    if (!images.length) return;
    const read = await readPhotos(images, () => {});
    if (!read) throw new Error("Couldn't read any text in those photos.");
    add(read);
  });
}

/** What was typed or read before the page closed on a set still waiting for its photos. */
export const heldText = (set: StudySet) => (set.origin === "notes" && !set.sections.length ? (set.notes?.trim() ?? "") : "");

/** Material for a set that has none: its research failed, or its photos weren't all read. Adds to any text it was holding. */
export function fillSet(setId: string, { text, images }: { text: string; images: string[] }) {
  const set = getLibrary().sets[setId];
  if (!set) return;
  const whole = [heldText(set), text.trim()].filter(Boolean).join("\n\n").slice(0, MAX_MATERIAL_CHARS);
  updateSet(setId, (s) => ({ ...s, origin: "notes", ...(images.length ? { notes: whole } : { sections: toSections(whole), notes: null }) }));
  if (images.length) void transcribePhotos(setId, images, whole);
  else beginStudy(setId);
}

/** Moves a set to a class and unit. It joins the unit's coming tests, as new material there does. */
export function fileSet(setId: string, place: { courseId: string; unitId: string }) {
  const unitId = place.unitId || undefined;
  updateSet(setId, (s) => ({ ...s, courseId: place.courseId || null, unitId }));
  link(setId, { unitId });
}
