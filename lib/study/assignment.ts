import { z } from "zod";
import { newId } from "./ids";
import type { Assignment, AssignmentStep, Course, Exam, Section, StudySet } from "./types";

// Reading an assignment sheet, and what follows from it.

const text = (max: number) => z.string().trim().transform((s) => s.slice(0, max));
/** Takes what's usable from the model's answer and leaves the rest out. */
const list = <T>(item: z.ZodType<T>, max: number) => z.array(z.unknown()).catch([]).transform((all) => all.flatMap((x) => { const r = item.safeParse(x); return r.success ? [r.data] : []; }).slice(0, max));
const filled = (max: number) => text(max).refine((s) => s.length > 0);

const realDate = (s: string) => {
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};

const schema = z.object({
  title: filled(80).optional().catch(undefined),
  kind: z.enum(["assignment", "project"]).optional().catch(undefined),
  due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(realDate).optional().catch(undefined),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().catch(undefined),
  /** Which of the class's units it belongs to, counting from 1. */
  unit: z.number().int().positive().optional().catch(undefined),
  summary: text(600).catch(""),
  deliverable: text(400).catch(""),
  steps: list(filled(240), 12),
  ideas: list(z.object({ name: filled(120), why: text(240).catch("") }), 8),
  watch: list(filled(240), 6),
});
export type Brief = z.infer<typeof schema>;

export const parseBrief = (raw: Record<string, unknown> | null): Brief | null => {
  const brief = raw && schema.safeParse(raw).data;
  return brief && (brief.summary || brief.steps.length || brief.ideas.length) ? brief : null;
};

/** What the student had already filled in stays; the rest comes from the sheet. */
export type Typed = { title?: boolean; kind?: boolean };

/** Steps from the sheet, around the student's own: nothing they added or ticked goes away. */
function mergeSteps(old: AssignmentStep[], fresh: string[]): AssignmentStep[] {
  const kept = old.filter((s) => (s.done || s.mine) && !fresh.includes(s.text));
  const steps = fresh.map((text) => old.find((s) => s.text === text) ?? { id: newId("p"), text });
  return [...kept.filter((s) => s.done), ...steps, ...kept.filter((s) => !s.done)];
}

/**
 * Fills an assignment in from its sheet. `asked` is how it stood when the
 * reading began: anything the student changed since then is theirs.
 */
export function applyBrief(a: Assignment, brief: Brief, course: Course | undefined, typed: Typed = {}, asked: Assignment = a): Assignment {
  const sameClass = a.courseId === asked.courseId;
  const dated = Boolean(a.due) || a.due !== asked.due;
  return {
    ...a,
    title: typed.title || a.title !== asked.title ? a.title : (brief.title ?? a.title),
    kind: typed.kind || a.kind !== asked.kind ? a.kind : (brief.kind ?? a.kind),
    due: dated ? a.due : brief.due,
    time: dated ? a.time : brief.due && brief.time,
    unitId: a.unitId ?? (sameClass && a.unitId === asked.unitId && brief.unit ? course?.units?.[brief.unit - 1]?.id : undefined),
    summary: brief.summary,
    deliverable: brief.deliverable,
    steps: mergeSteps(a.steps, brief.steps),
    ideas: brief.ideas,
    watch: brief.watch,
  };
}

/** What a researched set for the assignment has to cover. */
export function assignmentContext(a: Assignment): string {
  return [a.summary, ...a.ideas.map((i) => `- ${i.name}${i.why ? `: ${i.why}` : ""}`)].filter(Boolean).join("\n").slice(0, 2000);
}

/** Tests still to come that cover this unit, so new material can join them. */
export function testsForUnit(exams: Exam[], unitId: string, today: string): Exam[] {
  return exams.filter((e) => e.unitIds?.includes(unitId) && e.date >= today);
}

export type Passage = { setId: string | null; section: number };

/** Several sources as one numbered run of sections, and a way back from a citation to where it came from. A null setId is the assignment's own sheet. */
export function combineSections(sources: { setId: string | null; sections: Section[] }[]): { sections: Section[]; find: (n: number) => Passage | null } {
  const from: Passage[] = [];
  const sections = sources.flatMap((s) =>
    s.sections.map((x) => {
      from.push({ setId: s.setId, section: x.id });
      return { ...x, id: from.length };
    }),
  );
  return { sections, find: (n) => from[n - 1] ?? null };
}

/** The set written about this topic in this unit, if there is one. */
export const setForTopic = (sets: StudySet[], topic: string) => sets.find((s) => s.topic === topic);
