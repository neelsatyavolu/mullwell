"use client";
import { useLibrary } from "@/lib/client/store";

/** Where something belongs: a class and, when the class has them, a unit. */
export type Place = { courseId: string; unitId: string };

/** Nothing to show until there are classes. */
export function ClassPicker({ value, onChange, units = true }: { value: Place; onChange: (place: Place) => void; units?: boolean }) {
  const { library } = useLibrary();
  const courses = Object.values(library.courses).sort((a, b) => a.name.localeCompare(b.name));
  if (!courses.length) return null;
  const course = library.courses[value.courseId];
  const choices = units ? (course?.units ?? []) : [];
  return (
    <div className={choices.length ? "pair" : undefined}>
      <label className="field">
        <span>Class</span>
        <select className="select" value={course ? value.courseId : ""} onChange={(e) => onChange({ courseId: e.target.value, unitId: "" })}>
          <option value="">No class</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {choices.length > 0 && (
        <label className="field">
          <span>Unit</span>
          <select className="select" value={choices.some((u) => u.id === value.unitId) ? value.unitId : ""} onChange={(e) => onChange({ ...value, unitId: e.target.value })}>
            <option value="">No unit</option>
            {choices.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
