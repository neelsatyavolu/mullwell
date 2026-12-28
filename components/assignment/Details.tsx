"use client";
import { ClassPicker } from "../new/ClassPicker";
import { updateAssignment } from "@/lib/client/store";
import type { Assignment, AssignmentKind } from "@/lib/study/types";

/** The facts of an assignment, saved as they're changed. */
export function Details({ assignment: a, onDelete }: { assignment: Assignment; onDelete: () => void }) {
  const set = (change: Partial<Assignment>) => updateAssignment(a.id, (x) => ({ ...x, ...change }));
  return (
    <div className="card stack">
      <label className="field"><span>Name</span><input key={a.title} className="input" defaultValue={a.title} maxLength={80} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== a.title && set({ title: e.target.value.trim() })} /></label>
      <div className="pair">
        <label className="field"><span>Due</span><input className="input" type="date" value={a.due ?? ""} onChange={(e) => set({ due: e.target.value || undefined, ...(e.target.value ? {} : { time: undefined }) })} /></label>
        <label className="field"><span>Time</span><input className="input" type="time" disabled={!a.due} value={a.time ?? ""} onChange={(e) => set({ time: e.target.value || undefined })} /></label>
      </div>
      <label className="field">
        <span>Kind</span>
        <select className="select" value={a.kind} onChange={(e) => set({ kind: e.target.value as AssignmentKind })}><option value="assignment">Assignment</option><option value="project">Project</option></select>
      </label>
      <ClassPicker value={{ courseId: a.courseId ?? "", unitId: a.unitId ?? "" }} onChange={(p) => set({ courseId: p.courseId || null, unitId: p.unitId || undefined })} />
      <div><button type="button" className="btn btn-sm btn-danger" onClick={onDelete}>Delete {a.kind}</button></div>
    </div>
  );
}
