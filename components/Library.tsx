"use client";
import Link from "next/link";
import { Well } from "./Well";
import { levelOf, type SetStats } from "@/lib/client/derived";
import { useLibrary } from "@/lib/client/store";
import { daysUntil } from "@/lib/study/exam";
import { levelPercent } from "@/lib/study/well";
import type { Assignment, Course, Exam, StudySet } from "@/lib/study/types";

// Shared pieces of the library views: class cards, set rows, test rows.

export function dayLabel(date: string): string {
  const d = daysUntil(date);
  if (d < 0) return `${-d} ${d === -1 ? "day" : "days"} ago`;
  if (d === 0) return "Today";
  if (d === 1) return "Tomorrow";
  return `In ${d} days`;
}

export function SetRow({ set, stats, href = `/set/${set.id}` }: { set: StudySet; stats: SetStats; href?: string }) {
  const { library } = useLibrary();
  const hue = set.courseId ? library.courses[set.courseId]?.hue : undefined;
  return (
    <Link href={href} className={`card card-link set-row hue-${hue ?? "sage"}`}>
      <Well level={stats.level} size="sm" className="well-rim" />
      <span className="set-row-text">
        <span className="set-row-title clamp-2">{set.title}</span>
        <span className="meta num">
          {stats.lesson ? `Lesson: step ${stats.lesson.step} of ${stats.lesson.total}` : stats.ready ? `${levelPercent(stats.level)}% full` : "No questions yet"}
          {stats.due > 0 && ` · ${stats.due} due`}
        </span>
      </span>
    </Link>
  );
}

export function ExamRow({ exam, course }: { exam: Exam; course?: Course }) {
  const d = daysUntil(exam.date);
  return (
    <Link href={`/test/${exam.id}`} className={`card card-link set-row hue-${course?.hue ?? "slate"}`} style={{ justifyContent: "space-between" }}>
      <span className="set-row-text">
        <span className="set-row-title clamp-2">{exam.name}</span>
        <span className="meta">Test</span>
        {course && <span className="meta row" style={{ gap: 8 }}><span className="dot" />{course.name}</span>}
      </span>
      <span className={`chip num${d >= 0 && d <= 3 ? " chip-accent" : ""}`} style={{ flex: "none" }}>{dayLabel(exam.date)}</span>
    </Link>
  );
}

/** The next dated thing in a class, in a few words. */
function nextDue(exams: Exam[], assignments: Assignment[]): string | null {
  const next = dueList(exams.filter((e) => daysUntil(e.date) >= 0), assignments.filter((a) => !a.doneAt && a.due && daysUntil(a.due) >= 0))[0];
  if (!next) return null;
  return next.kind === "test" ? `${next.exam.name}: ${dayLabel(next.exam.date).toLowerCase()}` : `${next.assignment.title}: ${dayLabel(next.assignment.due!).toLowerCase()}`;
}

export function CourseCard({ course, sets, due }: { course: Course; sets: StudySet[]; due: number }) {
  const { library } = useLibrary();
  const next = nextDue(Object.values(library.exams).filter((e) => e.courseId === course.id), Object.values(library.assignments).filter((a) => a.courseId === course.id));
  const units = course.units?.length ?? 0;
  return (
    <Link href={`/class/${course.id}`} className={`card card-link set-row hue-${course.hue}`}>
      <Well level={levelOf(library, sets.map((s) => s.id))} size="sm" className="well-rim" />
      <span className="set-row-text">
        <span className="set-row-title clamp-2">{course.name}</span>
        <span className="meta num">{units > 0 && `${units} ${units === 1 ? "unit" : "units"} · `}{sets.length} {sets.length === 1 ? "set" : "sets"}{due > 0 && ` · ${due} due`}</span>
        {next && <span className="meta num clamp-2">{next}</span>}
      </span>
    </Link>
  );
}

/** A test or an assignment, in one list by date. */
export type DueItem = { kind: "test"; exam: Exam } | { kind: "assignment"; assignment: Assignment };

/** Everything coming up, soonest first; assignments without a date go last. */
export function dueList(exams: Exam[], assignments: Assignment[]): DueItem[] {
  const at = (d: DueItem) => (d.kind === "test" ? d.exam.date : (d.assignment.due ?? "9999"));
  return [...exams.map((exam) => ({ kind: "test" as const, exam })), ...assignments.map((assignment) => ({ kind: "assignment" as const, assignment }))].sort((a, b) => at(a).localeCompare(at(b)));
}

export function DueRow({ item, showClass }: { item: DueItem; showClass?: boolean }) {
  const { library } = useLibrary();
  if (item.kind === "test") return <ExamRow exam={item.exam} course={showClass ? library.courses[item.exam.courseId] : undefined} />;
  return <AssignmentRow assignment={item.assignment} course={showClass && item.assignment.courseId ? library.courses[item.assignment.courseId] : undefined} />;
}

export function AssignmentRow({ assignment: a, course }: { assignment: Assignment; course?: Course }) {
  const d = a.due ? daysUntil(a.due) : null;
  const done = a.steps.filter((s) => s.done).length;
  const about = [a.kind === "project" ? "Project" : "Assignment", !a.doneAt && a.steps.length > 0 && `${done} of ${a.steps.length} steps done`].filter(Boolean).join(" · ");
  return (
    <Link href={`/assignment/${a.id}`} className={`card card-link set-row hue-${course?.hue ?? "slate"}`} style={{ justifyContent: "space-between" }}>
      <span className="set-row-text">
        <span className="set-row-title clamp-2">{a.title}</span>
        <span className="meta num">{about}</span>
        {course && <span className="meta row" style={{ gap: 8 }}><span className="dot" />{course.name}</span>}
      </span>
      {a.doneAt ? <span className="chip" style={{ flex: "none" }}>Done</span> : a.due && <span className={`chip num${d! <= 3 ? " chip-accent" : ""}`} style={{ flex: "none" }}>{dayLabel(a.due)}</span>}
    </Link>
  );
}
