"use client";
import Link from "next/link";
import { useState } from "react";
import { Drill } from "../Drill";
import { Recall } from "../Recall";
import { questionFocus, type TutorFocus } from "../TutorDrawer";
import { Well } from "../Well";
import { levelOf } from "@/lib/client/derived";
import { useJob } from "@/lib/client/jobs";
import { updateSet, useLibrary } from "@/lib/client/store";
import { nextInDrill } from "@/lib/study/drill";
import { lockInItems } from "@/lib/study/lesson";
import { levelPercent } from "@/lib/study/well";
import type { ExamItem } from "@/lib/study/exam";
import type { Lesson, StudySet } from "@/lib/study/types";

// The end of a lesson. Reading it once isn't knowing it, so: a mixed round
// over every step (lock it in), then saying it all back from memory (teach it
// back), then spaced practice.

type Props = { set: StudySet; lesson: Lesson; onPractice: (sections?: number[]) => void; onCite: (section: number) => void; onTutor: (focus: TutorFocus) => void; active: boolean };

export function Finish({ set, lesson, onPractice, onCite, onTutor, active }: Props) {
  const { library } = useLibrary();
  const questions = useJob(set.id, "questions");
  const [round, setRound] = useState<{ items: ExamItem[]; from: number } | null>(null);
  const [teaching, setTeaching] = useState(false);
  // The level before the last mixed round, to show what it changed.
  const [from, setFrom] = useState<number | null>(null);
  const answered = new Set(Object.values(library.attempts).filter((a) => a.setId === set.id).map((a) => a.itemId));
  const mixed = lockInItems(set, answered).map((i) => ({ ...i, setId: set.id }));
  const level = levelOf(library, [set.id]);
  const exams = Object.values(library.exams).filter((e) => e.setIds.includes(set.id));
  const review = lesson.steps.filter((s) => s.status === "review");
  const locked = lesson.lockedAt !== undefined;
  const taught = locked && set.recall !== undefined && set.recall.at > lesson.lockedAt!;

  if (round) {
    return (
      <div className="step-screen">
        <Drill
          items={round.items}
          target={1}
          mode="lock"
          active={active}
          onCite={(_, n) => onCite(n)}
          onAskTutor={(item) => onTutor(questionFocus(item))}
          onFinish={(drill) => {
            setFrom(round.from);
            setRound(null);
            // Stopping early isn't locking it in.
            if (nextInDrill(drill) === null) updateSet(set.id, (s) => (s.lesson ? { ...s, lesson: { ...s.lesson, lockedAt: Date.now() } } : s));
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </div>
    );
  }

  if (teaching) {
    return (
      <div className="step-screen fade-in">
        <Recall
          set={set}
          title="Teach it back"
          intro={`Explain ${set.title} to someone who has never heard of it. No peeking. Whatever you can't explain is what to practice next.`}
          goals={lesson.steps.map((s) => s.goal || s.title)}
          onCite={onCite}
          onPractice={onPractice}
          active={active}
          skip={{ label: "Back", onClick: () => setTeaching(false) }}
        />
      </div>
    );
  }

  const start = () => setRound({ items: mixed, from: level });
  const lockButton = <button key="lock" className={`btn ${locked ? "" : "btn-primary btn-lg"}`} disabled={!mixed.length} onClick={start}>{locked ? "Another mixed round" : mixed.length ? `Lock it in: ${mixed.length} questions` : questions.running ? "Writing questions…" : "No questions yet"}</button>;
  const teachButton = <button key="teach" className={`btn ${locked && !taught ? "btn-primary btn-lg" : ""}`} onClick={() => setTeaching(true)}>Teach it back</button>;
  const practiceButton = <button key="practice" className={`btn ${taught ? "btn-primary btn-lg" : ""}`} onClick={() => onPractice()}>Keep practicing</button>;
  return (
    <div className="step-screen fade-in">
      <div className="card finish">
        <Well level={level} mood={locked ? "happy" : "calm"} className="finish-well" />
        <div className="finish-copy">
          <h2 className="step-title">{locked ? "It's filling up" : "You've been through it all"}</h2>
          <p className="num" style={{ fontWeight: 600 }}>
            {from !== null && levelPercent(from) !== levelPercent(level) ? `Your well went from ${levelPercent(from)}% to ${levelPercent(level)}%.` : `Your well is ${levelPercent(level)}% full.`}
          </p>
          <p className="muted">
            {locked
              ? taught
                ? "That's the share you'd likely still know tomorrow. Reviews will bring each idea back just before it fades."
                : "Last step: say it all in your own words. It shows you what's solid and what only felt that way."
              : "Now pull it back out of memory while it's fresh. The questions are mixed up on purpose, and one you miss comes back until you get it."}
          </p>
          <div className="row">{locked ? (taught ? [practiceButton, teachButton, lockButton] : [teachButton, lockButton, practiceButton]) : [lockButton, practiceButton]}</div>
          {exams.length > 0 && <div className="row">{exams.map((e) => <Link key={e.id} href={`/test/${e.id}`} className="chip chip-accent">Prep for {e.name}</Link>)}</div>}
        </div>
      </div>
      {review.length > 0 && (
        <div className="card stack">
          <h3 className="heading">Worth another look</h3>
          {review.map((s) => (
            <div key={s.id} className="spread">
              <span>{s.title}</span>
              <button
                className="btn btn-sm"
                onClick={() => updateSet(set.id, (x) => (x.lesson ? { ...x, lesson: { ...x.lesson, phase: "learn", current: x.lesson.steps.findIndex((y) => y.id === s.id), steps: x.lesson.steps.map((y) => (y.id === s.id ? { ...y, status: "todo", tries: 0, explanations: [], checkpointIds: [] } : y)) } } : x))}
              >
                Go over it again
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
