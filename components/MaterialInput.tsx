"use client";
import { useEffect, useRef, useState } from "react";
import { Attach, type Brought } from "./Attach";
import { Icon, type IconName } from "./Icon";
import { createFromMaterial, createFromTopic, type StudyOptions } from "@/lib/client/create";
import { canTranscribe, startTranscribing } from "@/lib/client/speech";

// The one place material comes in: notes and files in any mix, a lecture, or
// only a topic to look up. It hands over what it has; the page around it
// decides what to do with it.

export type Material =
  | ({ kind: "material" } & Brought)
  | { kind: "topic"; topic: string; level: "intro" | "exam" };

/** Shorter than this there's nothing to write questions from. */
export const MIN_MATERIAL = 80;

/** Enough to study from, with every file read. */
export const hasEnough = (b: Brought) => !b.busy && !b.tooLong && (b.images.length > 0 || b.text.trim().length >= MIN_MATERIAL);

export function isUsable(m: Material | null): m is Material {
  if (!m) return false;
  return m.kind === "topic" ? m.topic.trim().length >= 2 : hasEnough(m);
}

/** Makes a set from the material and starts writing it. Returns its id. */
export function createSet(m: Material, courseId: string | null, options: StudyOptions): string {
  if (m.kind === "material") return createFromMaterial(m, courseId, options);
  return createFromTopic(m.topic, courseId, m.level, options);
}

type Source = "topic" | "notes" | "lecture";
const SOURCES: Record<Source, { label: string; icon: IconName }> = {
  topic: { label: "Just a topic", icon: "spark" },
  notes: { label: "My notes or files", icon: "notes" },
  lecture: { label: "Record", icon: "mic" },
};

type Props = {
  sources: Source[];
  onChange: (m: Material | null) => void;
  /** How deep a researched topic goes. */
  level: "intro" | "exam";
  topicPlaceholder?: string;
};

export function MaterialInput({ sources, onChange, level, topicPlaceholder = "The Krebs cycle, supply and demand, trig derivatives…" }: Props) {
  const [source, setSource] = useState<Source>(sources[0]);
  const [topic, setTopic] = useState("");
  const [heard, setHeard] = useState("");
  const [brought, setBrought] = useState<Brought | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const stopRef = useRef<(() => void) | null>(null);
  // What's chosen now, for a file that finishes reading after the student moved on.
  const sourceRef = useRef<Source>(sources[0]);
  useEffect(() => () => stopRef.current?.(), []);

  const lecture = (text: string): Material => ({ kind: "material", text, images: [], busy: false, title: `Lecture ${new Date().toLocaleDateString()}` });
  const materialOf = (s: Source): Material | null => (s === "topic" ? { kind: "topic", topic, level } : s === "lecture" ? (heard ? lecture(heard) : null) : brought && { kind: "material", ...brought });

  function choose(next: Source) {
    if (listening) stopListening();
    setSource(next);
    sourceRef.current = next;
    setError(null);
    onChange(materialOf(next));
  }

  function changeHeard(value: string) {
    setHeard(value);
    onChange(value ? lecture(value) : null);
  }

  function changeBrought(b: Brought) {
    setBrought(b);
    if (sourceRef.current === "notes") onChange({ kind: "material", ...b });
  }

  function stopListening() {
    stopRef.current?.();
    stopRef.current = null;
    setListening(false);
    setInterim("");
  }

  function toggleLecture() {
    if (listening) return stopListening();
    setError(null);
    const base = heard ? `${heard.trim()} ` : "";
    stopRef.current = startTranscribing(
      (finalText, partial) => {
        changeHeard(base + finalText);
        setInterim(partial);
      },
      (message) => {
        setError(message);
        setListening(false);
      },
    );
    setListening(true);
  }

  const now = materialOf(source);
  const short = now?.kind === "material" && !now.busy && !now.tooLong && now.text.trim().length > 0 && !isUsable(now);
  return (
    <div className="stack">
      {sources.length > 1 && (
        <div className="pills" role="group" aria-label="Where it comes from">
          {sources.map((s) => (
            <button key={s} type="button" className="pill" aria-pressed={source === s} onClick={() => choose(s)}><Icon name={SOURCES[s].icon} size={17} />{SOURCES[s].label}</button>
          ))}
        </div>
      )}

      {source === "topic" && (
        <div className="stack" style={{ gap: 8 }}>
          <input className="input" style={{ fontSize: 20, minHeight: 58 }} placeholder={topicPlaceholder} value={topic} maxLength={300} aria-label="Topic" onChange={(e) => (setTopic(e.target.value), onChange({ kind: "topic", topic: e.target.value, level }))} />
          <p className="small muted">Mullwell looks it up on the web and lists its sources.</p>
        </div>
      )}

      {/* Stays mounted, so files keep reading while the student looks at another option. */}
      {sources.includes("notes") && (
        <div hidden={source !== "notes"}>
          <Attach label="Your notes" placeholder="Paste or type class notes, a reading or a study guide, and add any files that go with it." rows={6} onChange={changeBrought} />
        </div>
      )}

      {source === "lecture" && (
        <div className="stack" style={{ gap: 12 }}>
          {!canTranscribe() && <p className="notice">This browser can&apos;t transcribe speech. Use Chrome, Edge or Safari, or paste a transcript.</p>}
          <div className="row">
            <button type="button" className="btn" onClick={toggleLecture} disabled={!canTranscribe()}><Icon name="mic" />{listening ? "Stop listening" : heard ? "Keep listening" : "Start listening"}</button>
            <span className={`small muted${listening ? " pulse" : ""}`}>{listening ? "Listening. Keep this tab open." : "Transcribed by your browser. No audio is saved."}</span>
          </div>
          <textarea className="textarea" rows={6} value={heard + (interim ? ` ${interim}` : "")} onChange={(e) => changeHeard(e.target.value)} placeholder="The transcript appears here as the lecture goes. You can edit it." aria-label="Lecture transcript" />
        </div>
      )}

      {short && <p className="small muted">A bit more, please: a paragraph or two gives Mullwell something to ask about.</p>}
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
    </div>
  );
}
