"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { UnitEditor } from "@/components/class/UnitEditor";
import { confirmDialog } from "@/components/Dialog";
import { Doors } from "@/components/Doors";
import { Icon } from "@/components/Icon";
import { InlineRename } from "@/components/InlineRename";
import { AssignmentRow, dayLabel, DueRow, dueList, ExamRow, SetRow } from "@/components/Library";
import { WritingPlaceholder } from "@/components/Practice";
import { Well } from "@/components/Well";
import { levelOf, setStats } from "@/lib/client/derived";
import { looseSets, unitSets } from "@/lib/client/places";
import { deleteCourse, saveCourse, useLibrary } from "@/lib/client/store";
import { apCourseNamed, loadApCourses, unitsOf, type ApCourse } from "@/lib/study/ap";
import { daysUntil } from "@/lib/study/exam";
import { levelPercent } from "@/lib/study/well";
import { COURSE_HUES, type Course, type Unit } from "@/lib/study/types";

function UnitRow({ course, unit }: { course: Course; unit: Unit }) {
  const { library } = useLibrary();
  const sets = unitSets(library, course.id, unit.id);
  const level = levelOf(library, sets.map((s) => s.id));
  const next = dueList(
    Object.values(library.exams).filter((e) => e.courseId === course.id && e.unitIds?.length === 1 && e.unitIds[0] === unit.id && daysUntil(e.date) >= 0),
    Object.values(library.assignments).filter((a) => a.unitId === unit.id && !a.doneAt && a.due),
  )[0];
  const due = next && (next.kind === "test" ? { name: next.exam.name, date: next.exam.date } : { name: next.assignment.title, date: next.assignment.due! });
  const about = [unit.weight, sets.length > 0 && `${sets.length} ${sets.length === 1 ? "set" : "sets"}`, due && `${due.name}: ${dayLabel(due.date).toLowerCase()}`].filter(Boolean).join(" · ");
  return (
    <Link href={`/class/${course.id}/unit/${unit.id}`} className="row-item">
      <span className="row-text"><span className="row-title">{unit.name}</span>{about && <span className="small muted num">{about}</span>}</span>
      <span className="row-end">
        {sets.length > 0 && <><span className="small muted num">{levelPercent(level)}% full</span><Well level={level} size="sm" className="well-rim row-hide" /></>}
        <span className="icon-go"><Icon name="arrowRight" /></span>
      </span>
    </Link>
  );
}

/** For a class made before units came along, whose name is an AP course. */
function useApCourse(course: Course | undefined): ApCourse | null {
  const [found, setFound] = useState<ApCourse | null>(null);
  const name = course && !course.units?.length ? course.name : null;
  useEffect(() => {
    if (!name || !/^ap\b/i.test(name)) return;
    let current = true;
    void loadApCourses().then((all) => current && setFound(apCourseNamed(all, name)), () => {});
    return () => {
      current = false;
    };
  }, [name]);
  return name && found?.units.length ? found : null;
}

export default function ClassPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { library, ready } = useLibrary();
  const course = library.courses[id];
  const [editing, setEditing] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const renameButton = useRef<HTMLButtonElement>(null);
  const suggested = useApCourse(course);

  if (!ready) return <main className="page"><WritingPlaceholder text="Opening…" /></main>;
  if (!course) {
    return (
      <main className="page page-narrow stack">
        <h1 className="title">Class not found</h1>
        <Link href="/" className="btn">Back to Today</Link>
      </main>
    );
  }
  const units = course.units ?? [];
  const sets = looseSets(library, course);
  const exams = Object.values(library.exams).filter((e) => e.courseId === id);
  const work = Object.values(library.assignments).filter((a) => a.courseId === id);
  const upcoming = dueList(exams.filter((e) => daysUntil(e.date) >= 0), work.filter((a) => !a.doneAt));
  const past = exams.filter((e) => daysUntil(e.date) < 0).sort((a, b) => b.date.localeCompare(a.date));
  const done = work.filter((a) => a.doneAt).sort((a, b) => b.doneAt! - a.doneAt!);
  const goes = [exams.length && `${exams.length} ${exams.length === 1 ? "test" : "tests"}`, work.length && `${work.length} ${work.length === 1 ? "assignment" : "assignments"}`].filter(Boolean).join(" and ");

  const remove = async () => {
    const ok = await confirmDialog({
      title: `Delete ${course.name}?`,
      body: `${goes ? `Its ${goes} ${exams.length + work.length === 1 ? "goes" : "go"} too. ` : ""}Its study sets stay, under Not in a class.`,
      confirmLabel: "Delete class",
      danger: true,
    });
    if (!ok) return;
    deleteCourse(course.id);
    router.push("/");
  };

  return (
    <main className="page stack" style={{ gap: 32 }}>
      <div className={`stack hue-${course.hue}`} style={{ gap: 10 }}>
        {renaming ? (
          <InlineRename value={course.name} label="Class name" onSave={(n) => saveCourse({ ...course, name: n })} onClose={() => setRenaming(false)} returnFocus={renameButton} />
        ) : (
          <div className="row"><span className="dot" style={{ width: 12, height: 12 }} /><h1 className="title">{course.name}</h1></div>
        )}
        <div className="row small">
          {COURSE_HUES.map((h) => (
            <button key={h} type="button" aria-label={`Color ${h}`} aria-pressed={course.hue === h} onClick={() => saveCourse({ ...course, hue: h })}
              className={`swatch hue-${h}`} />
          ))}
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <button ref={renameButton} className="btn btn-sm btn-ghost" onClick={() => setRenaming(true)}>Rename</button>
            <button className="btn btn-sm btn-ghost btn-danger" onClick={() => void remove()}>Delete</button>
          </div>
        </div>
      </div>

      <section className="stack">
        <div className="spread">
          <h2 className="label">Coming up</h2>
          <div className="row">
            <Link href={`/assignment/new?class=${course.id}`} className="btn btn-sm"><Icon name="plus" size={17} />Assignment</Link>
            <Link href={`/new?goal=cram&class=${course.id}`} className="btn btn-sm"><Icon name="plus" size={17} />Test</Link>
          </div>
        </div>
        {upcoming.length > 0 ? (
          <div className="grid">{upcoming.map((d) => <DueRow key={d.kind === "test" ? d.exam.id : d.assignment.id} item={d} />)}</div>
        ) : (
          <p className="empty">Nothing due. Add an assignment, a project or a test and Mullwell helps you get ready for it.</p>
        )}
      </section>

      <section className="stack">
        <div className="spread">
          <h2 className="label">Units</h2>
          {units.length > 0 && <button type="button" className="btn btn-sm" aria-expanded={editing} onClick={() => setEditing((e) => !e)}>{editing ? "Done" : "Add or change units"}</button>}
        </div>
        {suggested && (
          <div className="card spread">
            <p>College Board teaches {suggested.name} in {suggested.units.length} units.</p>
            <button type="button" className="btn" onClick={() => saveCourse({ ...course, ap: suggested.id, units: unitsOf(suggested) })}>Add its {suggested.units.length} units</button>
          </div>
        )}
        {editing || (!units.length && !suggested) ? (
          <div className="card stack">
            {!units.length && <p className="muted">Units keep each part of the class together: its notes, lessons, assignments and test.</p>}
            <UnitEditor units={units} onChange={(next) => saveCourse({ ...course, units: next })} />
            {editing && <p className="small muted">Removing a unit keeps its study sets, in the class but in no unit.</p>}
          </div>
        ) : (
          units.length > 0 && <ul className={`rows hue-${course.hue}`}>{units.map((u) => <li key={u.id}><UnitRow course={course} unit={u} /></li>)}</ul>
        )}
      </section>

      {sets.length > 0 && (
        <section className="stack">
          <h2 className="label">{units.length ? "Not in a unit" : "Study sets"}</h2>
          <div className="grid">{sets.map((s) => <SetRow key={s.id} set={s} stats={setStats(library, s.id)} />)}</div>
        </section>
      )}

      <section className="stack">
        <h2 className="label">Study something for this class</h2>
        <Doors courseId={course.id} />
      </section>

      {past.length + done.length > 0 && (
        <details>
          <summary className="muted" style={{ cursor: "pointer", minHeight: 44, lineHeight: "44px" }}>Done and past ({past.length + done.length})</summary>
          <div className="grid" style={{ paddingTop: 8 }}>
            {done.map((a) => <AssignmentRow key={a.id} assignment={a} />)}
            {past.map((e) => <ExamRow key={e.id} exam={e} />)}
          </div>
        </details>
      )}
    </main>
  );
}
