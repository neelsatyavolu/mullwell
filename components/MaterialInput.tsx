"use client";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";
import { createFromImages, createFromText, createFromTopic, MAX_MATERIAL_CHARS, type StudyOptions } from "@/lib/client/create";
import { extractFiles } from "@/lib/client/extract";
import { canTranscribe, startTranscribing } from "@/lib/client/speech";

// The one place material comes in: pasted, a file or photos, a lecture, or
// only a topic to look up. It hands over what it has; the page around it
// decides what to do with it.

export type Material =
  | { kind: "text"; text: string; title?: string }
  | { kind: "images"; images: string[]; title: string }
  | { kind: "topic"; topic: string; level: "intro" | "exam" };

/** Shorter than this there's nothing to write questions from. */
export const MIN_MATERIAL = 80;

export function isUsable(m: Material | null): m is Material {
  if (!m) return false;
  return m.kind === "text" ? m.text.trim().length >= MIN_MATERIAL : m.kind === "images" ? m.images.length > 0 : m.topic.trim().length >= 2;
}

/** Makes a set from the material and starts writing it. Returns its id. */
export function createSet(m: Material, courseId: string | null, options: StudyOptions): string {
  if (m.kind === "text") return createFromText(m.text, courseId, m.title, options);
  if (m.kind === "images") return createFromImages(m.images, courseId, m.title, options);
  return createFromTopic(m.topic, courseId, m.level, options);
}

type Source = "topic" | "paste" | "file" | "lecture";
const SOURCES: Record<Source, { label: string; icon: IconName }> = {
  topic: { label: "Just a topic", icon: "spark" },
  paste: { label: "Paste notes", icon: "notes" },
  file: { label: "PDF or photos", icon: "picture" },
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
  const [text, setText] = useState("");
  const [file, setFile] = useState<Material | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const stopRef = useRef<(() => void) | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // What's chosen now, for a file that finishes reading after the student moved on.
  const sourceRef = useRef<Source>(sources[0]);
  useEffect(() => () => stopRef.current?.(), []);

  const lectureTitle = () => `Lecture ${new Date().toLocaleDateString()}`;
  const typed = (value: string, from: Source): Material => ({ kind: "text", text: value, title: from === "lecture" ? lectureTitle() : undefined });
  const materialOf = (s: Source): Material | null => (s === "topic" ? { kind: "topic", topic, level } : s === "file" ? file : text ? typed(text, s) : null);

  function choose(next: Source) {
    if (listening) stopListening();
    setSource(next);
    sourceRef.current = next;
    setError(null);
    onChange(materialOf(next));
  }

  function changeText(value: string) {
    setText(value);
    onChange(value ? typed(value, source) : null);
  }

  async function readFiles(files: File[]) {
    if (!files.length || busy) return;
    setError(null);
    setBusy(true);
    setFile(null);
    onChange(null);
    try {
      const got = await extractFiles(files);
      if (got.kind === "text" && got.text.trim().length < MIN_MATERIAL) throw new Error("There's hardly any text in that file. If it's a scan, take photos of the pages instead.");
      const material: Material = got.kind === "text" ? { kind: "text", text: got.text, title: got.title } : { kind: "images", images: got.images, title: got.title };
      setFile(material);
      if (sourceRef.current === "file") onChange(material);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't read that file.");
    } finally {
      setBusy(false);
      // So choosing the same file again still counts as a change.
      if (fileRef.current) fileRef.current.value = "";
    }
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
    const base = text ? `${text.trim()} ` : "";
    stopRef.current = startTranscribing(
      (finalText, heard) => {
        changeText(base + finalText);
        setInterim(heard);
      },
      (message) => {
        setError(message);
        setListening(false);
      },
    );
    setListening(true);
  }

  const short = source !== "topic" && source !== "file" && text.trim().length > 0 && text.trim().length < MIN_MATERIAL;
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

      {source === "paste" && (
        <textarea className="textarea" rows={7} maxLength={MAX_MATERIAL_CHARS} placeholder="Class notes, a reading, slide text or a study guide." value={text} onChange={(e) => changeText(e.target.value)} aria-label="Your notes" />
      )}

      {source === "file" && (
        <div
          className={`drop stack${over ? " is-over" : ""}`}
          style={{ padding: 24, alignItems: "center", textAlign: "center", gap: 12 }}
          onDragOver={(e) => (e.preventDefault(), setOver(true))}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void readFiles([...e.dataTransfer.files]);
          }}
        >
          <input ref={fileRef} type="file" hidden multiple accept="application/pdf,image/*,.txt,.md,.markdown,.tex,.csv" onChange={(e) => void readFiles([...(e.target.files ?? [])])} />
          {file ? (
            <p role="status"><strong>{file.kind === "topic" ? "" : file.title}</strong><br /><span className="small muted num">{file.kind === "text" ? `${file.text.length.toLocaleString()} characters` : file.kind === "images" ? `${file.images.length} ${file.images.length === 1 ? "photo" : "photos"}` : ""}</span></p>
          ) : (
            <p className="muted">Drop a PDF, a text file, or up to 6 photos of handwritten notes or slides.</p>
          )}
          <button type="button" className="btn" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? "Reading your file…" : file ? "Choose a different file" : "Choose files"}</button>
          <p className="small muted">PDFs are read in your browser. Photos are read by your connected AI.</p>
        </div>
      )}

      {source === "lecture" && (
        <div className="stack" style={{ gap: 12 }}>
          {!canTranscribe() && <p className="notice">This browser can&apos;t transcribe speech. Use Chrome, Edge or Safari, or paste a transcript.</p>}
          <div className="row">
            <button type="button" className="btn" onClick={toggleLecture} disabled={!canTranscribe()}><Icon name="mic" />{listening ? "Stop listening" : text ? "Keep listening" : "Start listening"}</button>
            <span className={`small muted${listening ? " pulse" : ""}`}>{listening ? "Listening. Keep this tab open." : "Transcribed by your browser. No audio is saved."}</span>
          </div>
          <textarea className="textarea" rows={6} value={text + (interim ? ` ${interim}` : "")} onChange={(e) => changeText(e.target.value)} placeholder="The transcript appears here as the lecture goes. You can edit it." aria-label="Lecture transcript" />
        </div>
      )}

      {short && <p className="small muted">A bit more, please: a paragraph or two gives Mullwell something to ask about.</p>}
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
    </div>
  );
}
