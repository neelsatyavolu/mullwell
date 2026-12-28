"use client";
import { runTask } from "./ai";
import { createFromTopic } from "./create";
import { dayPlus } from "./dates";
import { readPhotos, track } from "./jobs";
import { getLibrary, saveAssignment, updateAssignment } from "./store";
import { applyBrief, assignmentContext, parseBrief, type Typed } from "@/lib/study/assignment";
import { guessTitle } from "@/lib/study/chunk";
import { newId } from "@/lib/study/ids";
import { firstObject } from "@/lib/study/ndjson";
import type { Assignment, AssignmentKind } from "@/lib/study/types";

// Adding an assignment and reading its instructions. It opens at once; the
// reading happens behind it.

/** The most one assignment's instructions can hold, and what one request reads. */
export const MAX_INSTRUCTIONS = 60_000;
/** Photos whose reading failed, for trying again while the page is open. */
const unread = new Map<string, string[]>();
export const unreadPhotos = (id: string) => unread.get(id)?.length ?? 0;

type Sheet = { text: string; images: string[] };
type Fields = { courseId: string | null; unitId?: string; title: string; kind: AssignmentKind | null; due: string; time: string };

export function createAssignment(fields: Fields, sheet: Sheet): string {
  const text = sheet.text.trim().slice(0, MAX_INSTRUCTIONS);
  const title = fields.title.trim().slice(0, 80);
  const assignment: Assignment = {
    id: newId("h"),
    courseId: fields.courseId,
    unitId: fields.unitId,
    kind: fields.kind ?? "assignment",
    title: title || (text ? guessTitle(text) : fields.kind === "project" ? "New project" : "New assignment"),
    due: fields.due || undefined,
    time: (fields.due && fields.time) || undefined,
    instructions: text,
    steps: [],
    ideas: [],
    watch: [],
    setIds: [],
    createdAt: Date.now(),
  };
  saveAssignment(assignment);
  if (text || sheet.images.length) void readAssignment(assignment.id, sheet.images, { title: Boolean(title), kind: fields.kind !== null });
  return assignment.id;
}

/** Reads the instructions (photos first, into text) and fills the assignment in from them. */
export function readAssignment(id: string, images: string[] = unread.get(id) ?? [], typed: Typed = { title: true, kind: true }) {
  // Before anything is read, so what the student changes meanwhile stays theirs.
  const asked = getLibrary().assignments[id];
  return track(id, "brief", async (status) => {
    if (images.length) {
      unread.set(id, images);
      status("Reading your photos");
      const read = await readPhotos(images, () => {});
      if (!read) throw new Error("Couldn't read any text in those photos. Try a sharper one, or type the instructions.");
      const whole = [getLibrary().assignments[id]?.instructions, read].filter(Boolean).join("\n\n");
      if (whole.length > MAX_INSTRUCTIONS) throw new Error("With those photos, that's more than one assignment's instructions can hold. Add only the pages that say what to do.");
      unread.delete(id);
      updateAssignment(id, (a) => ({ ...a, instructions: whole }));
    }
    const { assignments, courses } = getLibrary();
    const a = assignments[id];
    if (!a?.instructions) return;
    status("Working out what it asks for");
    const course = a.courseId ? courses[a.courseId] : undefined;
    const { text } = await runTask("brief", { instructions: a.instructions, today: dayPlus(0), units: (course?.units ?? []).map((u) => u.name) });
    const brief = parseBrief(firstObject(text));
    if (!brief) throw new Error("Couldn't make out what these instructions ask for. You can add the steps yourself, or try again.");
    updateAssignment(id, (now) => applyBrief(now, brief, course, typed, asked));
  });
}

/** Adds to the instructions (page two, a rubric) and reads the whole thing again. Takes the place of photos that wouldn't read. */
export function addInstructions(id: string, { text, images }: Sheet) {
  unread.delete(id);
  updateAssignment(id, (a) => ({ ...a, instructions: [a.instructions, text.trim()].filter(Boolean).join("\n\n") }));
  return readAssignment(id, images);
}

/** A short lesson on one idea it needs, or on everything it needs. */
export function learnForAssignment(a: Assignment, idea?: string): string {
  const what = idea ?? `What you need for ${a.title}`;
  const why = a.ideas.find((i) => i.name === idea)?.why;
  return createFromTopic(what, a.courseId, "intro", {
    goal: "learn",
    pace: "quick",
    unitId: a.unitId,
    assignmentId: a.id,
    title: what.slice(0, 80),
    context: idea ? (why ? `It's for an assignment (${a.title}), where it's needed here: ${why}` : undefined) : assignmentContext(a) || a.instructions.slice(0, 2000),
  });
}
