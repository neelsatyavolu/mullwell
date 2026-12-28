"use client";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "./Icon";
import { Well } from "./Well";
import { levelOf, type SetStats } from "@/lib/client/derived";
import { createCourse, useLibrary } from "@/lib/client/store";
import { daysUntil } from "@/lib/study/exam";
import { levelPercent } from "@/lib/study/well";
import { COURSE_HUES, type Course, type Exam, type StudySet } from "@/lib/study/types";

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
        {course && <span className="meta row" style={{ gap: 8 }}><span className="dot" />{course.name}</span>}
      </span>
      <span className={`chip num${d >= 0 && d <= 3 ? " chip-accent" : ""}`} style={{ flex: "none" }}>{dayLabel(exam.date)}</span>
    </Link>
  );
}

export function CourseCard({ course, sets, exams, due }: { course: Course; sets: StudySet[]; exams: Exam[]; due: number }) {
  const { library } = useLibrary();
  const next = exams.filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <Link href={`/class/${course.id}`} className={`card card-link set-row hue-${course.hue}`}>
      <Well level={levelOf(library, sets.map((s) => s.id))} size="sm" className="well-rim" />
      <span className="set-row-text">
        <span className="set-row-title clamp-2">{course.name}</span>
        <span className="meta num">{sets.length} {sets.length === 1 ? "set" : "sets"}{due > 0 && ` · ${due} due`}</span>
        {next && <span className="meta num">{next.name}: {dayLabel(next.date).toLowerCase()}</span>}
      </span>
    </Link>
  );
}

export function NewCourse({ onDone }: { onDone?: (c: Course) => void }) {
  const { library } = useLibrary();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  if (!open) return <button className="btn btn-sm" onClick={() => setOpen(true)}><Icon name="plus" size={17} />New class</button>;
  const hue = COURSE_HUES[Object.keys(library.courses).length % COURSE_HUES.length];
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        const c = createCourse(name, hue);
        setName("");
        setOpen(false);
        onDone?.(c);
      }}
    >
      <input className="input" style={{ width: 240 }} autoFocus placeholder="AP Biology" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-label="Class name" />
      <button className="btn" disabled={!name.trim()}>Add</button>
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
    </form>
  );
}
