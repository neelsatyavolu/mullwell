"use client";
import type { Library } from "./db";
import { setStats } from "./derived";
import { createFromTopic } from "./create";
import type { Assignment, Course, StudySet, Unit } from "@/lib/study/types";

// What's in a class or a unit, and writing material for a unit.

export const unitOf = (course: Course | null | undefined, unitId: string | undefined): Unit | null => course?.units?.find((u) => u.id === unitId) ?? null;

const recent = (a: StudySet, b: StudySet) => b.updatedAt - a.updatedAt;

export const unitSets = (lib: Library, courseId: string, unitId: string): StudySet[] =>
  Object.values(lib.sets).filter((s) => s.courseId === courseId && s.unitId === unitId).sort(recent);

/** Sets in no unit, or in one that has since been deleted. */
export const looseSets = (lib: Library, course: Course): StudySet[] =>
  Object.values(lib.sets).filter((s) => s.courseId === course.id && !unitOf(course, s.unitId)).sort(recent);

/** Soonest due first, then the ones without a date, oldest first. */
export const byDue = (a: Assignment, b: Assignment) => (a.due ?? "9999").localeCompare(b.due ?? "9999") || a.createdAt - b.createdAt;

/** The set to carry on with: a lesson part way through. */
export const openLesson = (lib: Library, sets: StudySet[]): StudySet | null => sets.find((s) => setStats(lib, s.id).lesson) ?? null;

/** Writes the whole unit, covering its listed topics. For a test there are questions straight away; otherwise a lesson first. */
export function writeUnit(course: Course, unit: Unit, examId?: string): string {
  const topics = unit.topics?.length ? `Topics:\n${unit.topics.map((t) => `- ${t}`).join("\n")}` : "";
  return createFromTopic(`${unit.name}, a unit of ${course.name}`, course.id, "exam", { goal: examId ? "cram" : "learn", unitId: unit.id, examId, title: unit.name.slice(0, 80), context: topics });
}

/** A quick lesson on one of the unit's topics. */
export function writeTopic(course: Course, unit: Unit, topic: string): string {
  return createFromTopic(topic, course.id, "intro", { goal: "learn", pace: "quick", unitId: unit.id, title: topic.slice(0, 80), context: `One topic in "${unit.name}" of ${course.name}. Teach only this topic, at the level of that class.` });
}
