"use client";
import { useEffect, useRef, useState } from "react";
import { Rating } from "ts-fsrs";
import { Icon } from "./Icon";
import { QuestionCard } from "./QuestionCard";
import type { Graded } from "@/lib/client/grading";
import { getLibrary, overrideAnswer, recordAnswer, useLibrary } from "@/lib/client/store";
import { answerInDrill, drillProgress, dropFromDrill, nextInDrill, startDrill, type Drill as DrillState } from "@/lib/study/drill";
import { formatElapsed } from "@/lib/study/run";
import type { ExamItem } from "@/lib/study/exam";
import type { StoredCard } from "@/lib/study/schedule";
import type { AttemptMode, Confidence, Item, Verdict } from "@/lib/study/types";

// A drill on screen: one question at a time until each has been recalled (see
// lib/study/drill.ts). Used to lock in a lesson and to cram. With a time
// limit, the question being answered when it runs out can still be finished.

/** The answer on screen, kept so "I was right" can replace it. */
type Last = { id: string; before: DrillState; prevCard: StoredCard | null; attemptKey: string; confidence: Confidence; response: string; hints: number };

type Props = {
  items: ExamItem[];
  /** Times each question must be recalled. */
  target: number;
  mode: Extract<AttemptMode, "lock" | "cram">;
  /** When the time is up, if there's a limit. */
  endsAt?: number;
  onFinish: (drill: DrillState) => void;
  onCite?: (setId: string, section: number) => void;
  onAskTutor?: (item: Item) => void;
  active?: boolean;
};

export function Drill({ items, target, mode, endsAt, onFinish, onCite, onAskTutor, active = true }: Props) {
  const { library } = useLibrary();
  const [drill, setDrill] = useState(() => startDrill(items.map((i) => i.id), target));
  const [last, setLast] = useState<Last | null>(null);
  // An answer still being graded when the student stops doesn't count: the results are already on screen.
  const stopped = useRef(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  const id = last?.id ?? nextInDrill(drill);
  const base = items.find((i) => i.id === id);
  // The latest copy, so an edited answer shows.
  const stored = base && library.sets[base.setId]?.items.find((i) => i.id === base.id);
  const item: ExamItem | undefined = base && (stored ? { ...stored, setId: base.setId } : base);
  const progress = drillProgress(drill);
  const timeLeft = endsAt ? endsAt - now : null;
  // Asked `seen` times before the one on screen.
  const card = drill.cards.find((c) => c.id === id);
  const prior = (card?.seen ?? 0) - (last ? 1 : 0);

  function graded(q: ExamItem, verdict: Verdict, confidence: Confidence, response: string, g: Graded) {
    if (stopped.current) return;
    const prevCard = getLibrary().cards[q.id] ?? null;
    const hints = g.hints ?? 0;
    // Answers minutes apart say little about next month, so none counts as Easy.
    const attemptKey = recordAnswer(q.setId, q.id, verdict, confidence, { mode, response, feedback: g.feedback, missing: g.missing, source: g.source, hints, cap: Rating.Good });
    setLast({ id: q.id, before: drill, prevCard, attemptKey, confidence, response, hints });
    setDrill(answerInDrill(drill, q.id, { verdict, confidence, hints }));
  }

  /** "I was right": the stored grade and the drill both take the answer as right. */
  function overrule(q: ExamItem) {
    if (!last || last.id !== q.id) return;
    overrideAnswer(q.setId, q.id, last.prevCard, last.attemptKey, last.confidence, { mode, response: last.response, hints: last.hints, cap: Rating.Good });
    setDrill(answerInDrill(last.before, q.id, { verdict: "right", confidence: last.confidence, hints: last.hints }));
  }

  function next() {
    // A question reported on this screen leaves the drill.
    const gone = last && getLibrary().sets[base?.setId ?? ""]?.items.find((i) => i.id === last.id)?.status !== "ok";
    const after = gone && last ? dropFromDrill(drill, last.id) : drill;
    setDrill(after);
    setLast(null);
    if (nextInDrill(after) === null || (endsAt && Date.now() >= endsAt)) onFinish(after);
  }

  if (!item) return null;
  return (
    <div className="stack">
      <div className="stack" style={{ gap: 8 }}>
        <div className="spread small muted num">
          <span>{progress.done} of {progress.total} locked in{prior > 0 ? " · back to an earlier one" : ""}</span>
          <span className="row" style={{ gap: 12 }}>
            {timeLeft !== null && (
              <span className="row" style={{ gap: 6 }} role="timer" aria-live="off"><Icon name="clock" size={16} />{timeLeft > 0 ? `${formatElapsed(timeLeft)} left` : "Time's up after this one"}</span>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { stopped.current = true; onFinish(drill); }}>Stop here</button>
          </span>
        </div>
        <div className="progress" role="img" aria-label={`${progress.done} of ${progress.total} locked in`}><span style={{ width: `${progress.share * 100}%` }} /></div>
      </div>
      <QuestionCard
        key={`${item.id}:${prior}`}
        item={item}
        sourceLabel={library.sets[item.setId]?.sections.find((s) => s.id === item.section)?.title ?? "Your notes"}
        onGraded={(v, c, r, g) => graded(item, v, c, r, g)}
        onOverride={() => overrule(item)}
        setId={item.setId}
        onNext={next}
        onCite={onCite ? (n) => onCite(item.setId, n) : undefined}
        onAskTutor={onAskTutor}
        active={active}
      />
    </div>
  );
}
