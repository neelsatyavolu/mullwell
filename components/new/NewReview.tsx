"use client";
import Link from "next/link";
import { useState } from "react";
import { SetRow } from "../Library";
import { createSet, isUsable, MaterialInput, type Material } from "../MaterialInput";
import { ClassPicker } from "./ClassPicker";
import { setStats } from "@/lib/client/derived";
import { useLibrary } from "@/lib/client/store";

// Review notes: bring some in, or pick up a set that's already here. Either
// way it opens on "say what you remember" before showing them.

const RECENT = 6;

export function NewReview({ courseId, onReady }: { courseId: string; onReady: (setId: string) => void }) {
  const { library } = useLibrary();
  const [material, setMaterial] = useState<Material | null>(null);
  const [course, setCourse] = useState(courseId);
  const sets = Object.values(library.sets).filter((s) => s.sections.length && (!courseId || s.courseId === courseId)).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, RECENT);
  return (
    <div className="stack" style={{ gap: 24 }}>
      <h1 className="display">Which notes?</h1>
      <form
        className="card stack"
        style={{ gap: 24 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (isUsable(material)) onReady(createSet(material, course || null, { goal: "review" }));
        }}
      >
        <MaterialInput sources={["paste", "file", "lecture"]} level="exam" onChange={setMaterial} />
        <ClassPicker value={course} onChange={setCourse} />
        <div><button className="btn btn-primary btn-lg" disabled={!isUsable(material)}>Review these</button></div>
      </form>
      {sets.length > 0 && (
        <section className="stack">
          <h2 className="label">Or notes you already have here</h2>
          <div className="grid">{sets.map((s) => <SetRow key={s.id} set={s} stats={setStats(library, s.id)} href={`/set/${s.id}?tab=notes`} />)}</div>
          {courseId && <Link href="/new?goal=review" className="small muted">Show notes from every class</Link>}
        </section>
      )}
    </div>
  );
}
