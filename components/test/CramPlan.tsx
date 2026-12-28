"use client";
import { useState } from "react";
import { timeLeft, whenLabel } from "@/lib/client/dates";
import { cramSize, cramTimeline, type CramBlock } from "@/lib/study/cram";

// The plan for the hours left before a test: when to sit down, for how long,
// and what each session is for. Then: how long have you got right now?

const ABOUT: Record<CramBlock["kind"], { title: string; why: string }> = {
  fill: { title: "Cover the big ideas", why: "Your weakest first, each until you've recalled it twice." },
  again: { title: "Pull it back again", why: "After a gap, remembering takes effort. That's the part that lasts." },
  warmup: { title: "Warm up", why: "A quick pass over the shaky ones, then the last look." },
};
const LENGTHS = [10, 20, 40];

type Props = { now: number; testAt: number; questions: number; primary: boolean; onStart: (minutes: number) => void };

export function CramPlan({ now, testAt, questions, primary, onStart }: Props) {
  const blocks = cramTimeline(now, testAt);
  const left = testAt - now;
  const lengths = LENGTHS.filter((m) => m * 60_000 < left);
  const [picked, setPicked] = useState<number | null>(null);
  const suggested = lengths.findLast((m) => m <= (blocks[0]?.minutes ?? 10)) ?? 10;
  const minutes = picked ?? suggested;
  return (
    <section className="card stack">
      <h2 className="heading">{primary ? "Your plan until the test" : "Cram session"}</h2>
      {primary && blocks.length > 1 && (
        <ol className="timeline">
          {blocks.map((b, i) => (
            <li key={b.at} className={i === 0 ? "is-now" : undefined}>
              <span style={{ gridColumn: 2 }}><strong>{ABOUT[b.kind].title}</strong><span className="choice-why">{ABOUT[b.kind].why}</span></span>
              <span className="meta num" style={{ textAlign: "right" }}>{whenLabel(b.at, now)}<br />{b.minutes} min</span>
            </li>
          ))}
        </ol>
      )}
      {!primary && <p className="muted">Drill your weakest questions until you&apos;ve recalled each one twice.</p>}
      {left < 10 * 60_000 && <p className="muted num">{timeLeft(left)} to go. Read the last look below and breathe.</p>}
      <div className="spread">
        <div className="pills" role="group" aria-label="How long have you got now?">
          {(lengths.length ? lengths : [10]).map((m) => <button key={m} type="button" className="pill num" aria-pressed={minutes === m} onClick={() => setPicked(m)}>{m} min</button>)}
        </div>
        <button type="button" className={`btn ${primary ? "btn-primary btn-lg" : ""}`} disabled={!questions} onClick={() => onStart(minutes)}>{questions ? "Start cramming" : "Waiting for questions"}</button>
      </div>
      {questions > 0 && <p className="small muted num">About {Math.min(questions, cramSize(minutes))} questions in {minutes} minutes.</p>}
    </section>
  );
}
