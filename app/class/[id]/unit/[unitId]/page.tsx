"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Materials } from "@/components/class/Materials";
import { TopicList } from "@/components/class/TopicList";
import { ConnectNotice } from "@/components/ConnectNotice";
import { Frog } from "@/components/Frog";
import { Icon } from "@/components/Icon";
import { DueRow, dueList } from "@/components/Library";
import { Practice, WritingPlaceholder } from "@/components/Practice";
import { TutorDrawer } from "@/components/TutorDrawer";
import { Well } from "@/components/Well";
import { createFromMaterial } from "@/lib/client/create";
import { levelOf, readyItems } from "@/lib/client/derived";
import { byDue, openLesson, unitOf, unitSets, writeTopic, writeUnit } from "@/lib/client/places";
import { useLibrary } from "@/lib/client/store";
import { combineSections } from "@/lib/study/assignment";
import { daysUntil } from "@/lib/study/exam";
import { levelPercent } from "@/lib/study/well";

// One unit: how well it's known, what to do next, its topics, its material,
// and the tests and assignments on it.

export default function UnitPage() {
  const { id, unitId } = useParams<{ id: string; unitId: string }>();
  const router = useRouter();
  const { library, ready } = useLibrary();
  const [practicing, setPracticing] = useState(false);
  const [tutor, setTutor] = useState(false);
  const tutorButton = useRef<HTMLButtonElement>(null);
  const course = library.courses[id];
  const unit = unitOf(course, unitId);

  if (!ready) return <main className="page"><WritingPlaceholder text="Opening…" /></main>;
  if (!course || !unit) {
    return (
      <main className="page page-narrow stack">
        <h1 className="title">Unit not found</h1>
        <Link href={course ? `/class/${course.id}` : "/"} className="btn">{course ? `Back to ${course.name}` : "Back to Today"}</Link>
      </main>
    );
  }
  const sets = unitSets(library, id, unitId);
  const items = readyItems(library, sets.map((s) => s.id));
  const lesson = openLesson(library, sets);
  const level = levelOf(library, sets.map((s) => s.id));
  const tests = Object.values(library.exams).filter((e) => e.courseId === id && e.unitIds?.includes(unitId) && daysUntil(e.date) >= 0);
  const work = Object.values(library.assignments).filter((a) => a.courseId === id && a.unitId === unitId && !a.doneAt).sort(byDue);
  const all = combineSections(sets.map((s) => ({ setId: s.id, sections: s.sections })));
  const here = `class=${course.id}&unit=${unit.id}`;
  const cite = (setId: string, n: number) => router.push(`/set/${setId}?tab=source&passage=${n}`);

  return (
    <main className="page stack" style={{ gap: 32 }}>
      <header className={`test-head hue-${course.hue}`}>
        <div className="stack" style={{ gap: 10, minWidth: 0, justifyContent: "center" }}>
          <Link href={`/class/${course.id}`} className="row small muted" style={{ textDecoration: "none", gap: 8 }}><span className="dot" />{course.name}</Link>
          <h1 className="title">{unit.name}</h1>
          {unit.weight && <p className="muted num">{unit.weight}</p>}
          {!practicing && (
            <div className="row tutor-row">
              {lesson ? <Link href={`/set/${lesson.id}?tab=learn`} className="btn btn-primary">Continue: {lesson.title}</Link> : items.length > 0 && <button type="button" className="btn btn-primary" onClick={() => setPracticing(true)}>Practice this unit</button>}
              {lesson && items.length > 0 && <button type="button" className="btn" onClick={() => setPracticing(true)}>Practice this unit</button>}
              {all.sections.length > 0 && !tutor && <button ref={tutorButton} type="button" className="btn btn-tutor" onClick={() => setTutor(true)}><Frog size={34} still /><span>Ask the tutor</span></button>}
            </div>
          )}
        </div>
        {sets.length > 0 && <Well level={level} className="test-well"><p className="hero-level num"><strong style={{ fontSize: 28 }}>{levelPercent(level)}%</strong><span>full</span></p></Well>}
      </header>
      <ConnectNotice />

      {practicing ? (
        <section className="stack">
          <div className="spread"><h2 className="heading">Mixed practice</h2><button type="button" className="btn btn-ghost btn-sm" onClick={() => setPracticing(false)}>Done</button></div>
          <Practice items={items} size={10} onDone={() => setPracticing(false)} onCite={cite} />
        </section>
      ) : (
        <>
          <Materials
            sets={sets}
            primary
            onBring={(b) => router.push(`/set/${createFromMaterial(b, course.id, { goal: "learn", unitId: unit.id })}`)}
            bringLabel="Add and start learning"
            write={{ title: "Have it written", about: unit.topics?.length ? "Mullwell researches the whole unit on the web, topic by topic, and turns it into a lesson with practice questions." : `Mullwell researches ${unit.name} on the web and turns it into a lesson with practice questions.`, label: "Write this unit", onWrite: () => router.push(`/set/${writeUnit(course, unit)}`) }}
          />

          {unit.topics && unit.topics.length > 0 && (
            <section className={`stack hue-${course.hue}`}>
              <h2 className="label">One topic at a time</h2>
              <TopicList topics={unit.topics.map((name) => ({ name }))} sets={sets} onLearn={(topic) => writeTopic(course, unit, topic)} />
            </section>
          )}

          <section className="stack">
            <div className="spread">
              <h2 className="label">Tests and assignments</h2>
              <div className="row">
                <Link href={`/new?goal=cram&${here}`} className="btn btn-sm"><Icon name="plus" size={17} />Unit test</Link>
                <Link href={`/assignment/new?${here}`} className="btn btn-sm"><Icon name="plus" size={17} />Assignment</Link>
              </div>
            </div>
            {tests.length + work.length > 0 ? <div className="grid">{dueList(tests, work).map((d) => <DueRow key={d.kind === "test" ? d.exam.id : d.assignment.id} item={d} />)}</div> : <p className="empty">Add a unit test and Mullwell plans your studying up to the day.</p>}
          </section>
        </>
      )}

      {tutor && (
        <TutorDrawer
          subject={{ id: unit.id, sections: all.sections, intro: `Ask about anything in ${unit.name}. I'll point you to the passage it comes from.` }}
          focus={null}
          onClearFocus={() => {}}
          onClose={() => {
            setTutor(false);
            requestAnimationFrame(() => tutorButton.current?.focus());
          }}
          onCite={(n) => {
            const p = all.find(n);
            if (p?.setId) cite(p.setId, p.section);
          }}
        />
      )}
    </main>
  );
}
