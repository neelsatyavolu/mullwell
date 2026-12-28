"use client";
import Link from "next/link";
import { useState } from "react";
import { ConnectNotice } from "@/components/ConnectNotice";
import { Doors } from "@/components/Doors";
import { Icon } from "@/components/Icon";
import { AssignmentRow, CourseCard, DueRow, dueList, ExamRow, SetRow } from "@/components/Library";
import { Well } from "@/components/Well";
import { usePrefs } from "@/lib/client/ai";
import { timeLeft } from "@/lib/client/dates";
import { courseDue, levelOf, readyItems, setStats, todayItems } from "@/lib/client/derived";
import { useLibrary, useSyncState } from "@/lib/client/store";
import { daysUntil, examTime, reviewPlan } from "@/lib/study/exam";
import { nextThing, type NextThing } from "@/lib/study/next";
import { levelPercent, verdictsOf } from "@/lib/study/well";
import type { Library } from "@/lib/client/db";
import type { Assignment } from "@/lib/study/types";

/** Rough minutes for a session: about 20 seconds a review, 45 a new question. */
const sessionMinutes = (reviews: number, fresh: number) => Math.max(1, Math.round((reviews * 20 + fresh * 45) / 60));

/** How many things due show before "Show more". */
const SOON = 6;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Without a time, an assignment is due by the end of its day. */
const dueTime = (a: Assignment) => examTime(a.due!, a.time ?? "23:59");

type Hero = { title: string; body: string; action?: { label: string; href: string } };

/** What the top of Today says for the one thing it suggests. */
function heroFor(next: NextThing, library: Library, empty: boolean, now: number): Hero {
  if (empty) return { title: "Fill the well.", body: "Learn something and the water rises. Forget it and the water drops. Pick what you need below to start." };
  if (next.kind === "cram") {
    const exam = library.exams[next.examId];
    return { title: `${exam.name} is in ${timeLeft(examTime(exam.date, exam.time) - now)}`, body: "Start with what would cost you the most marks.", action: { label: "Open my plan", href: `/test/${exam.id}` } };
  }
  if (next.kind === "assignment") {
    const a = library.assignments[next.assignmentId];
    const left = a.steps.filter((s) => !s.done).length;
    return { title: `${a.title} is due in ${timeLeft(dueTime(a) - now)}`, body: left ? `${plural(left, "step", "steps")} left to do.` : "Open it to see what it asks for and get help.", action: { label: "Work on it", href: `/assignment/${a.id}` } };
  }
  if (next.kind === "review") {
    const parts = [next.reviews && plural(next.reviews, "review", "reviews"), next.fresh && plural(next.fresh, "new question", "new questions")].filter(Boolean);
    return { title: next.reviews ? "Some of it is fading" : "Ready for something new?", body: `${parts.join(" and ")}. About ${sessionMinutes(next.reviews, next.fresh)} min.`, action: { label: "Top it up", href: "/review" } };
  }
  if (next.kind === "lesson") {
    const stats = setStats(library, next.setId).lesson;
    return { title: library.sets[next.setId].title, body: stats ? `You're on step ${stats.step} of ${stats.total}: ${stats.currentTitle}.` : "Pick up where you left off.", action: { label: "Continue the lesson", href: `/set/${next.setId}?tab=learn` } };
  }
  return { title: "All topped up", body: "Nothing is fading today. Come back tomorrow, or start something new." };
}

export default function Today() {
  const { library, ready } = useLibrary();
  const prefs = usePrefs();
  const sync = useSyncState();
  const [showAll, setShowAll] = useState(false);
  const courses = Object.values(library.courses).sort((a, b) => a.name.localeCompare(b.name));
  const sets = Object.values(library.sets).sort((a, b) => b.updatedAt - a.updatedAt);
  const exams = Object.values(library.exams).filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date));
  // A class page lists its own past tests; ones without a class are only here.
  const pastExams = Object.values(library.exams).filter((e) => daysUntil(e.date) < 0 && !library.courses[e.courseId]).sort((a, b) => b.date.localeCompare(a.date));
  const today = todayItems(library, prefs);
  // The most recently touched set with a lesson still going.
  const lessonSet = sets.find((s) => s.lesson && s.lesson.phase !== "done" && s.lesson.steps.length);
  const unfiled = sets.filter((s) => !s.courseId || !library.courses[s.courseId]);
  const work = Object.values(library.assignments).filter((a) => !a.doneAt);
  // A class page lists its own finished work too.
  const doneWork = Object.values(library.assignments).filter((a) => a.doneAt && !(a.courseId && library.courses[a.courseId])).sort((a, b) => b.doneAt! - a.doneAt!);
  const empty = !sets.length && !courses.length && !work.length;
  const coming = dueList(exams, work);
  const now = new Date().getTime();
  const level = levelOf(library);
  const last = verdictsOf(library.attempts);
  const cards = new Map(Object.entries(library.cards));
  const next = nextThing({
    now,
    exams: exams.map((e) => ({ id: e.id, at: examTime(e.date, e.time), atRisk: reviewPlan(readyItems(library, e.setIds), cards, examTime(e.date, e.time), last).length })),
    assignments: work.filter((a) => a.due).map((a) => ({ id: a.id, at: dueTime(a) })),
    reviews: today.due.length,
    fresh: today.fresh.length,
    lessonSetId: lessonSet?.id ?? null,
  });
  const hero = heroFor(next, library, empty, now);
  const otherLesson = lessonSet && next.kind !== "lesson" ? lessonSet : null;

  const doors = (
    <section className="stack" aria-labelledby="need">
      <h2 id="need" className="label">What do you need?</h2>
      <Doors />
    </section>
  );

  if (!ready) {
    return (
      <main className="page" aria-busy>
        <div className="hero"><div className="hero-copy"><div className="skeleton" style={{ width: "70%", height: 48 }} /><div className="skeleton" style={{ width: "50%", height: 20 }} /></div><div className="well hero-well" /></div>
      </main>
    );
  }
  return (
    <main className="page stack" style={{ gap: 36 }}>
      <section className="hero" aria-label="Next up">
        <div className="hero-copy">
          <h1 className="display">{hero.title}</h1>
          <p className="muted num" style={{ fontSize: 19, maxWidth: "44ch" }}>{hero.body}</p>
          {hero.action && <Link href={hero.action.href} className="btn btn-primary btn-lg">{hero.action.label}</Link>}
        </div>
        <Well level={level} mood={empty ? "sleepy" : next.kind === "none" ? "happy" : "calm"} className="hero-well">
          <p className="hero-level num"><strong>{levelPercent(level)}%</strong><span>full</span></p>
        </Well>
      </section>
      {sync === "offline" && <p className="notice" role="status">You&apos;re offline. Changes are kept on this device and sync when you&apos;re back.</p>}
      <ConnectNotice />

      {empty && doors}

      {!empty && (
        <section className="stack">
          <div className="spread">
            <h2 className="label">Coming up</h2>
            <div className="row">
              <Link href="/assignment/new" className="btn btn-sm"><Icon name="plus" size={17} />Assignment</Link>
              <Link href="/new?goal=cram" className="btn btn-sm"><Icon name="plus" size={17} />Test</Link>
            </div>
          </div>
          {coming.length > 0 || otherLesson ? (
            <div className="grid">
              {(showAll ? coming : coming.slice(0, SOON)).map((d) => <DueRow key={d.kind === "test" ? d.exam.id : d.assignment.id} item={d} showClass />)}
              {otherLesson && <SetRow set={otherLesson} stats={setStats(library, otherLesson.id)} href={`/set/${otherLesson.id}?tab=learn`} />}
            </div>
          ) : (
            <p className="empty">Nothing due. Add an assignment, a project or a test and Mullwell helps you get ready for it.</p>
          )}
          {coming.length > SOON && <div><button type="button" className="btn btn-sm btn-ghost num" aria-expanded={showAll} onClick={() => setShowAll((x) => !x)}>{showAll ? "Show fewer" : `Show ${coming.length - SOON} more`}</button></div>}
        </section>
      )}

      <section className="stack">
        <div className="spread"><h2 className="label">Classes</h2>{!empty && <Link href="/class/new" className="btn btn-sm"><Icon name="plus" size={17} />Class</Link>}</div>
        {courses.length ? (
          <div className="grid">
            {courses.map((c) => <CourseCard key={c.id} course={c} sets={sets.filter((s) => s.courseId === c.id)} due={courseDue(library, c.id)} />)}
          </div>
        ) : (
          <div className="card spread">
            <p style={{ maxWidth: "60ch" }}>Add a class to keep its units, notes, assignments and tests together. AP classes come with their official units. You don&apos;t need one to study.</p>
            <div className="row"><Link href="/class/new" className="btn"><Icon name="plus" size={17} />Add a class</Link>{empty && <Link href="/assignment/new" className="btn btn-ghost">Add an assignment</Link>}</div>
          </div>
        )}
      </section>

      {!empty && doors}

      {unfiled.length > 0 && (
        <section className="stack">
          <h2 className="label">{courses.length ? "Not in a class" : "Your sets"}</h2>
          <div className="grid">{unfiled.map((s) => <SetRow key={s.id} set={s} stats={setStats(library, s.id)} />)}</div>
        </section>
      )}

      {pastExams.length + doneWork.length > 0 && (
        <section className="stack">
          <h2 className="label">{doneWork.length ? "Done and past" : "Past tests"}</h2>
          <div className="grid">{doneWork.map((a) => <AssignmentRow key={a.id} assignment={a} />)}{pastExams.map((e) => <ExamRow key={e.id} exam={e} />)}</div>
        </section>
      )}
    </main>
  );
}
