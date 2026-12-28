"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { UnitEditor } from "@/components/class/UnitEditor";
import { dayPlus } from "@/lib/client/dates";
import { createCourse, saveExam, useLibrary } from "@/lib/client/store";
import { apCourseNamed, findApCourses, loadApCourses, unitsOf, type ApCourse } from "@/lib/study/ap";
import { newId } from "@/lib/study/ids";
import { COURSE_HUES, type Unit } from "@/lib/study/types";

// A new class: a name is enough. An AP class comes with College Board's units
// and its exam date.

const longDay = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

export default function NewClassPage() {
  const router = useRouter();
  const { library, ready } = useLibrary();
  const [courses, setCourses] = useState<ApCourse[]>([]);
  const [name, setName] = useState("");
  const [ap, setAp] = useState<ApCourse | null>(null);
  const [units, setUnits] = useState<Unit[]>([]);
  const [editing, setEditing] = useState(false);
  const [withExam, setWithExam] = useState(true);
  useEffect(() => {
    // Without the list a class can still be made by hand.
    loadApCourses().then(setCourses, () => {});
  }, []);

  const pick = (course: ApCourse) => {
    setAp(course);
    setName(course.name);
    setUnits(unitsOf(course));
    setEditing(false);
  };
  const clear = () => {
    setAp(null);
    setUnits([]);
    setEditing(false);
  };
  const found = ap ? [] : findApCourses(courses, name);
  const examDay = ap?.exam && ap.exam >= dayPlus(0) ? ap.exam : null;

  function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    // Someone who typed the full name and pressed Enter means that course.
    const exact = ap ?? (units.length ? null : apCourseNamed(courses, name));
    const course = createCourse(name, COURSE_HUES[Object.keys(library.courses).length % COURSE_HUES.length], { ap: exact?.id, units: ap || !exact ? units : unitsOf(exact) });
    const day = exact?.exam && exact.exam >= dayPlus(0) && (withExam || !ap) ? exact.exam : null;
    if (day) saveExam({ id: newId("t"), courseId: course.id, name: `${exact!.name} Exam`.slice(0, 80), date: day, setIds: [], unitIds: (course.units ?? []).map((u) => u.id), createdAt: Date.now() });
    router.push(`/class/${course.id}`);
  }

  return (
    <main className="page page-narrow stack" style={{ gap: 24 }}>
      <h1 className="display">Add a class</h1>
      {!ready ? <div className="skeleton" style={{ height: 220 }} aria-busy /> : (
        <form className="card stack" style={{ gap: 24 }} onSubmit={create}>
          <div className="stack" style={{ gap: 12 }}>
            <label className="field">
              <span>What&apos;s it called?</span>
              <input className="input" style={{ fontSize: 20, minHeight: 58 }} autoFocus autoComplete="off" maxLength={80} placeholder="AP Biology, Algebra 2, World History…" value={name} onChange={(e) => (setName(e.target.value), ap && clear())} />
            </label>
            {found.length > 0 && (
              <div className="suggest" role="group" aria-label="AP classes">
                {found.map((c) => (
                  <button key={c.id} type="button" className="suggest-item" onClick={() => pick(c)}>
                    <strong>{c.name}</strong>
                    <span className="small muted num" style={{ flex: "none" }}>{c.units.length ? `${c.units.length} units` : "Exam date"}</span>
                  </button>
                ))}
                <p className="small muted">Pick an AP class to get its official units, or keep typing your own.</p>
              </div>
            )}
          </div>

          <section className="stack" style={{ gap: 12 }} aria-labelledby="units">
            <div className="spread">
              <h2 id="units" className="heading" style={{ fontSize: 16 }}>{ap && units.length ? `${units.length} units, from College Board` : "Units (optional)"}</h2>
              {ap && units.length > 0 && <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditing((x) => !x)}>{editing ? "Done" : "Change them"}</button>}
            </div>
            {ap && !ap.units.length && <p className="small muted">College Board&apos;s student site doesn&apos;t list units for this one yet. Add the ones your teacher uses.</p>}
            {ap && units.length > 0 && !editing ? (
              <ul className="plain-list" style={{ listStyle: "none", padding: 0 }}>{units.map((u) => <li key={u.id}>{u.name}{u.weight && <span className="small muted num"> · {u.weight}</span>}</li>)}</ul>
            ) : (
              <UnitEditor units={units} onChange={setUnits} />
            )}
          </section>

          {examDay && (
            <label className="check-row">
              <input type="checkbox" checked={withExam} onChange={(e) => setWithExam(e.target.checked)} />
              <span>Add the AP Exam on {longDay(examDay)}, covering every unit</span>
            </label>
          )}
          <div><button className="btn btn-primary btn-lg" disabled={!name.trim()}>Add class</button></div>
          {(ap || found.length > 0) && <p className="small muted">AP and Advanced Placement are trademarks of College Board, which isn&apos;t affiliated with Mullwell. Your teacher may teach the units in another order.</p>}
        </form>
      )}
    </main>
  );
}
