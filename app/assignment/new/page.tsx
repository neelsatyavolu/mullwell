"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Attach, NOTHING, type Brought } from "@/components/Attach";
import { ConnectNotice } from "@/components/ConnectNotice";
import { ClassPicker, type Place } from "@/components/new/ClassPicker";
import { createAssignment, MAX_INSTRUCTIONS } from "@/lib/client/assignments";
import { useLibrary } from "@/lib/client/store";
import type { AssignmentKind } from "@/lib/study/types";

// A new assignment or project. The instructions are enough: Mullwell reads the
// rest off them. A name alone is enough too.

function Form({ from }: { from: Place }) {
  const router = useRouter();
  const [sheet, setSheet] = useState<Brought>(NOTHING);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<AssignmentKind | null>(null);
  const [due, setDue] = useState("");
  const [time, setTime] = useState("");
  const [place, setPlace] = useState(from);
  const ready = !sheet.busy && !sheet.tooLong && Boolean(title.trim() || sheet.text || sheet.images.length);
  return (
    <form
      className="card stack"
      style={{ gap: 24 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) router.push(`/assignment/${createAssignment({ courseId: place.courseId || null, unitId: place.unitId || undefined, title, kind, due, time }, sheet)}`);
      }}
    >
      <div className="stack" style={{ gap: 10 }}>
        <h2 className="heading" style={{ fontSize: 16 }}>The instructions</h2>
        <Attach label="The instructions" limit={MAX_INSTRUCTIONS} placeholder="Paste what your teacher gave you, or add the handout, a photo of the board, a rubric…" onChange={setSheet} />
      </div>
      <ClassPicker value={place} onChange={setPlace} />
      <fieldset className="stack" style={{ border: "none", padding: 0, margin: 0, gap: 16 }}>
        <legend className="small muted" style={{ padding: 0, marginBottom: 12 }}>Leave these empty if they&apos;re in the instructions.</legend>
        <label className="field"><span>Name</span><input className="input" value={title} maxLength={80} placeholder="Enzyme lab report" onChange={(e) => setTitle(e.target.value)} /></label>
        <div className="pair">
          <label className="field"><span>Due</span><input className="input" type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
          <label className="field"><span>Time</span><input className="input" type="time" value={time} disabled={!due} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <div className="pills" role="group" aria-label="What it is">
          {(["assignment", "project"] as const).map((k) => <button key={k} type="button" className="pill" aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>{k === "project" ? "Project" : "Assignment"}</button>)}
        </div>
      </fieldset>
      <div><button className="btn btn-primary btn-lg" disabled={!ready}>{sheet.busy ? "Reading your files…" : "Add it"}</button></div>
    </form>
  );
}

function New() {
  const search = useSearchParams();
  // Nothing can be saved until the account's library is here.
  const { ready } = useLibrary();
  return (
    <main className="page page-narrow stack" style={{ gap: 24 }}>
      <h1 className="display">What&apos;s the assignment?</h1>
      <ConnectNotice />
      {ready ? <Form from={{ courseId: search.get("class") ?? "", unitId: search.get("unit") ?? "" }} /> : <div className="skeleton" style={{ height: 420 }} aria-busy />}
    </main>
  );
}

export default function NewAssignmentPage() {
  return <Suspense><New /></Suspense>;
}
