"use client";
import Link from "next/link";
import { generatePrimer, generateQuestions, useJob } from "@/lib/client/jobs";
import { calibration, confidentMisses } from "@/lib/study/calibration";
import type { ExamItem, Readiness as Counts } from "@/lib/study/exam";
import type { Attempt, StudySet } from "@/lib/study/types";

// Where the student stands for a test: what they'd likely recall on the day,
// what's at risk, and how well they judge themselves.

function PrepareRow({ setId, title }: { setId: string; title: string }) {
  const job = useJob(setId, "questions");
  return (
    <div className="spread inset small">
      <span>{title} has no questions yet.</span>
      <button className="btn btn-sm" disabled={job.running} onClick={() => void generateQuestions(setId)}>{job.running ? "Writing…" : "Write questions"}</button>
    </div>
  );
}

/** A set whose topic is still being looked up or photos read, or where that failed. */
function MaterialRow({ set }: { set: StudySet }) {
  const job = useJob(set.id, "prepare");
  if (job.running) return <p className="inset small pulse" role="status">Getting {set.title} ready…</p>;
  return (
    <div className="spread inset small">
      <span role={job.error ? "alert" : undefined}>{set.title} has nothing to study yet.{job.error ? ` ${job.error}` : ""}</span>
      {set.origin === "web" ? (
        <button className="btn btn-sm" onClick={() => void generatePrimer(set.id, set.title, "exam", set.pace)}>Try again</button>
      ) : (
        <Link href={`/set/${set.id}?tab=source`} className="btn btn-sm">Add material</Link>
      )}
    </div>
  );
}

// Unsure is left out: multiple choice answered without picking is logged as Unsure.
const LEVELS = [
  { id: "sure", label: "Sure" },
  { id: "guess", label: "Guessing" },
] as const;

/** Fewer answers than this at a level says nothing about calibration. */
const MIN_JUDGED = 2;

/** How often each level of confidence was right, and the latest sure-but-wrong answers. */
function SelfJudgement({ items, attempts }: { items: ExamItem[]; attempts: Attempt[] }) {
  const ids = new Set(items.map((i) => i.id));
  const mine = attempts.filter((a) => ids.has(a.itemId));
  const c = calibration(mine);
  const misses = confidentMisses(mine, items).slice(0, 5);
  const levels = LEVELS.filter((l) => c[l.id].n >= MIN_JUDGED);
  return (
    <>
      {levels.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <p className="small muted">How well you judge yourself</p>
          <div className="row small num" style={{ gap: 16 }}>
            {levels.map((l) => <span key={l.id}>{l.label}: {c[l.id].right} of {c[l.id].n} right</span>)}
          </div>
        </div>
      )}
      {misses.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <p className="small muted">Confident misses: you were sure, and it wasn&apos;t right.</p>
          {misses.map((i) => (
            <div key={i.id} className="spread inset small">
              <span className="clamp-2" style={{ flex: "1 1 240px", minWidth: 0 }}>{i.concept || i.prompt}</span>
              <Link href={`/set/${i.setId}?tab=practice`} className="btn btn-sm" aria-label={`Practice ${i.concept || "this question"}`}>Practice</Link>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function Readiness({ counts: r, sets, items, attempts }: { counts: Counts; sets: StudySet[]; items: ExamItem[]; attempts: Attempt[] }) {
  const pct = (n: number) => `${(n / Math.max(1, r.total)) * 100}%`;
  return (
    <section className="card stack">
      <h2 className="heading">Where you are</h2>
      {r.total ? (
        <>
          <div className="bar-split" role="img" aria-label={`${r.recalled} likely to recall on test day, ${r.shaky} at risk, ${r.untried} not tried`}>
            <span style={{ width: pct(r.recalled), background: "var(--water)" }} />
            <span style={{ width: pct(r.shaky), background: "var(--action)" }} />
          </div>
          <div className="row small num" style={{ gap: 16 }}>
            <span><span className="dot" style={{ background: "var(--water)" }} /> {r.recalled} likely to recall on the day</span>
            <span><span className="dot" style={{ background: "var(--action)" }} /> {r.shaky} at risk</span>
            <span><span className="dot" style={{ background: "var(--track)" }} /> {r.untried} not tried</span>
          </div>
        </>
      ) : (
        <p className="muted">{sets.length ? "No checked questions yet. They appear here as they're written." : "Pick which sets this test covers below."}</p>
      )}
      <SelfJudgement items={items} attempts={attempts} />
      {sets.filter((s) => !s.sections.length).map((s) => <MaterialRow key={s.id} set={s} />)}
      {sets.filter((s) => s.sections.length && !s.items.some((i) => i.status === "ok")).map((s) => <PrepareRow key={s.id} setId={s.id} title={s.title} />)}
    </section>
  );
}
