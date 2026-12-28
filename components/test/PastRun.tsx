"use client";
import { MissedBySet } from "../MissedBySet";
import type { ExamRun } from "@/lib/study/types";

/** One earlier sitting. Runs saved with per-question results open to show what was missed, by set. */
export function PastRun({ run }: { run: ExamRun }) {
  const date = new Date(run.at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const score = <strong className="num">{run.right}/{run.total}</strong>;
  if (!run.results?.some((x) => x.verdict !== "right")) {
    return (
      <div className="inset small stack" style={{ gap: 2 }}>
        <div className="spread num"><span>{date}{run.minutes ? ` · ${run.minutes} min` : ""}</span>{score}</div>
        {run.missed.length > 0 && <span className="muted">Missed: {run.missed.slice(0, 5).join(", ")}</span>}
      </div>
    );
  }
  return (
    <details className="inset small run-row">
      <summary className="num"><span style={{ flex: 1 }}>{date}{run.minutes ? ` · ${run.minutes} min` : ""}</span>{score}</summary>
      <div style={{ paddingTop: 12 }}><MissedBySet results={run.results} nested /></div>
    </details>
  );
}
