"use client";
import { useEffect, useRef, useState } from "react";
import { Markdown } from "../Markdown";
import type { TutorFocus } from "../TutorDrawer";
import { runTask } from "@/lib/client/ai";
import type { Beat } from "@/lib/study/beats";
import type { LessonStep, StudySet } from "@/lib/study/types";

// Under each card of a lesson: the same idea another way, or a question for
// the tutor. What a student would say to a person sitting next to them.

const STYLES = [
  { id: "simpler", label: "Simpler" },
  { id: "example", label: "Another example" },
  { id: "why", label: "Why?" },
] as const;
type Style = (typeof STYLES)[number]["id"];

type Props = { set: StudySet; step: LessonStep; beat: Beat; onCite: (section: number) => void; onTutor: (focus: TutorFocus) => void };

export function BeatHelp({ set, step, beat, onCite, onTutor }: Props) {
  const [style, setStyle] = useState<Style | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  async function ask(next: Style) {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setStyle(next);
    setText("");
    setError(null);
    setBusy(true);
    try {
      const sections = set.sections.filter((s) => step.sections.includes(s.id));
      await runTask("reword", { sections, title: step.title, beat: beat.body, style: next }, { onText: (_, all) => setText(all), signal: controller.signal });
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Couldn't do that just now.");
    } finally {
      if (abort.current === controller) setBusy(false);
    }
  }

  return (
    <div className="stack" style={{ gap: 12 }}>
      {style && (
        <div className="beat-aside fade-in" aria-live="polite" aria-busy={busy}>
          {error ? <p>{error}</p> : text ? <Markdown text={text} onCite={onCite} compact /> : <p className="muted pulse">One moment…</p>}
        </div>
      )}
      <div className="beat-help" role="group" aria-label="Explain it another way">
        {STYLES.map((s) => <button key={s.id} type="button" className="pill pill-sm" aria-pressed={style === s.id} disabled={busy && style === s.id} onClick={() => void ask(s.id)}>{s.label}</button>)}
        <button
          type="button"
          className="pill pill-sm"
          onClick={() => onTutor({ id: `${step.id}:${beat.body.slice(0, 40)}`, title: `${step.title}: ${beat.label}`, context: `They are reading this lesson card on "${step.title}":\n${beat.body}`, opener: "" })}
        >
          Ask the tutor
        </button>
      </div>
    </div>
  );
}
