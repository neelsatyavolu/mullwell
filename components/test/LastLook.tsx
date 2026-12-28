"use client";
import { useState } from "react";
import { Markdown } from "../Markdown";
import { generateSheet, useJob } from "@/lib/client/jobs";
import { useLibrary } from "@/lib/client/store";
import { reviewPlan, type ExamItem } from "@/lib/study/exam";
import { verdictsOf } from "@/lib/study/well";
import type { StudySet } from "@/lib/study/types";

// The last look: one page per set to read in the final minutes, weighted to
// what this student is shakiest on.

type Props = { sets: StudySet[]; items: ExamItem[]; testAt: number; onCite: (setId: string, section: number) => void };

export function LastLook({ sets, items, testAt, onCite }: Props) {
  const usable = sets.filter((s) => s.sections.length);
  if (!usable.length) return null;
  return (
    <section className="card stack">
      <div className="stack" style={{ gap: 2 }}>
        <h2 className="heading">Last look</h2>
        <p className="muted">One page for the ten minutes before you walk in. It gives the most room to what you keep missing, so make it after you&apos;ve practiced.</p>
      </div>
      {usable.map((s) => <Sheet key={s.id} set={s} items={items.filter((i) => i.setId === s.id)} testAt={testAt} named={usable.length > 1} onCite={(n) => onCite(s.id, n)} />)}
    </section>
  );
}

function Sheet({ set, items, testAt, named, onCite }: { set: StudySet; items: ExamItem[]; testAt: number; named: boolean; onCite: (section: number) => void }) {
  const { library } = useLibrary();
  const job = useJob(set.id, "sheet");
  const [open, setOpen] = useState(false);
  const last = verdictsOf(library.attempts);
  const weak = [...new Set(reviewPlan(items.filter((i) => last.has(i.id)), new Map(Object.entries(library.cards)), testAt, last).map((i) => i.concept || i.prompt.slice(0, 200)))];
  const write = () => {
    setOpen(true);
    void generateSheet(set.id, weak);
  };
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="spread">
        {named ? <h3 style={{ margin: 0, fontSize: 17 }}>{set.title}</h3> : <span />}
        <div className="row">
          {set.sheet && <button type="button" className="btn btn-ghost btn-sm" disabled={job.running} onClick={write}>{job.running ? "Rewriting…" : "Rewrite"}</button>}
          {set.sheet ? (
            <button type="button" className="btn btn-sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? "Hide" : "Open"}</button>
          ) : (
            <button type="button" className="btn btn-sm" disabled={job.running} onClick={write}>{job.running ? "Writing…" : "Write my last look"}</button>
          )}
        </div>
      </div>
      {job.error && <p className="notice notice-bad" role="alert">{job.error}</p>}
      {open && set.sheet && <div className="inset fade-in"><Markdown text={set.sheet} onCite={onCite} compact /></div>}
    </div>
  );
}
