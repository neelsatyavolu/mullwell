"use client";
import { useState } from "react";
import { createSet, isUsable, MaterialInput, type Material } from "../MaterialInput";
import { dayPlus } from "@/lib/client/dates";
import { getLibrary, saveExam, useLibrary } from "@/lib/client/store";
import { examTime } from "@/lib/study/exam";
import { newId } from "@/lib/study/ids";
import { ClassPicker } from "./ClassPicker";
import type { Exam } from "@/lib/study/types";

// Cram for a test: when it is and what's on it, from sets that exist, new
// material, or both. No class needed.

function createExam({ name, ...rest }: Omit<Exam, "id" | "createdAt">): string {
  const id = newId("t");
  saveExam({ id, name: name.slice(0, 80), createdAt: Date.now(), ...rest });
  return id;
}

const isPast = (date: string, time: string, now: number) => Boolean(date) && examTime(date, time) <= now;

export function NewCram({ courseId, onReady }: { courseId: string; onReady: (examId: string) => void }) {
  const { library } = useLibrary();
  const [openedAt] = useState(() => Date.now());
  const [name, setName] = useState("");
  const [date, setDate] = useState(() => dayPlus(1));
  const [time, setTime] = useState("09:00");
  const [course, setCourse] = useState(courseId);
  const [picked, setPicked] = useState<string[]>([]);
  const [material, setMaterial] = useState<Material | null>(null);
  const sets = Object.values(library.sets).filter((s) => !course || s.courseId === course).sort((a, b) => b.updatedAt - a.updatedAt);
  const chosen = picked.filter((id) => sets.some((s) => s.id === id));
  const past = isPast(date, time, openedAt);
  const ready = Boolean(date) && !past && (chosen.length > 0 || isUsable(material));

  function start(e: React.FormEvent) {
    e.preventDefault();
    if (!ready) return;
    const added = isUsable(material) ? [createSet(material, course || null, { goal: "cram" })] : [];
    const setIds = [...chosen, ...added];
    // Read after creating, so a new set's own title can name the test.
    const fallback = material?.kind === "topic" ? material.topic.trim() : (getLibrary().sets[setIds[0]]?.title ?? "My");
    onReady(createExam({ courseId: course, name: name.trim() || `${fallback} test`, date, time: time || undefined, setIds }));
  }

  return (
    <form className="stack" style={{ gap: 24 }} onSubmit={start}>
      <h1 className="display">When&apos;s the test?</h1>
      <div className="card stack" style={{ gap: 24 }}>
        <div className="pair">
          <label className="field"><span>Day</span><input className="input" type="date" required min={dayPlus(0)} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="field"><span>Start time</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        {past && <p className="notice" role="alert">That time has already passed. Pick a later one.</p>}
        <label className="field"><span>What&apos;s it called? (optional)</span><input className="input" value={name} maxLength={80} placeholder="Unit 3 test" onChange={(e) => setName(e.target.value)} /></label>
        <ClassPicker value={course} onChange={setCourse} />
        {sets.length > 0 && (
          <fieldset className="stack" style={{ border: "none", padding: 0, margin: 0, gap: 0 }}>
            <legend className="heading" style={{ fontSize: 16, padding: 0, marginBottom: 4 }}>What&apos;s on it?</legend>
            <div className="pick-list">
              {sets.map((s) => (
                <label key={s.id} className="check-row">
                  <input type="checkbox" checked={chosen.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} />
                  <span>{s.title}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="stack" style={{ gap: 10 }}>
          <h2 className="heading" style={{ fontSize: 16 }}>{sets.length ? "Anything else on it? (optional)" : "What's on it?"}</h2>
          <MaterialInput sources={["paste", "file", "topic"]} level="exam" onChange={setMaterial} />
        </div>
        <div><button className="btn btn-primary btn-lg" disabled={!ready}>Make my plan</button></div>
      </div>
    </form>
  );
}
