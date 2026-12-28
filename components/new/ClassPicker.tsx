"use client";
import { useLibrary } from "@/lib/client/store";

/** Which class something belongs to. Nothing to show until there are classes. */
export function ClassPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { library } = useLibrary();
  const courses = Object.values(library.courses).sort((a, b) => a.name.localeCompare(b.name));
  if (!courses.length) return null;
  return (
    <label className="field">
      <span>Class</span>
      <select className="select" value={library.courses[value] ? value : ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">No class</option>
        {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}
