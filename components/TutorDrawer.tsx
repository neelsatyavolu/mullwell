"use client";
import { useEffect, useRef, useState } from "react";
import { Frog } from "./Frog";
import { Icon } from "./Icon";
import { Markdown } from "./Markdown";
import { runTask } from "@/lib/client/ai";
import { contextSections } from "@/lib/client/jobs";
import { readSession, tutorKey, writeSession } from "@/lib/client/session";
import type { Item, Section } from "@/lib/study/types";

// The tutor, one press away on every tab of a set. It opens beside the work,
// knows the question or card on screen, and keeps the conversation while the
// student moves around (and across a refresh, in this tab).

type Turn = { role: "user" | "assistant"; content: string };
const MAX_TURNS = 30;
const MAX_FOCUS = 2000;
const MISSED_OPENER = "I missed this one. Can you help me understand it?";
const STARTERS = ["Quiz me on the hardest idea here", "Explain the big picture simply", "What do students usually mix up here?", "Give me a worked example"];

/** What the student asked about: shown at the top and sent with each message. */
export type TutorFocus = { id: string; title: string; context: string; opener: string };

export function questionFocus(item: Item): TutorFocus {
  return {
    id: item.id,
    title: item.prompt,
    context: `Question: ${item.prompt}\nCorrect answer: ${item.answer}\nSource quote: "${item.quote}" [§${item.section}]`,
    opener: MISSED_OPENER,
  };
}

function savedTurns(setId: string): Turn[] {
  const raw = readSession(tutorKey(setId));
  return Array.isArray(raw) ? raw.filter((t): t is Turn => (t?.role === "user" || t?.role === "assistant") && typeof t?.content === "string").slice(-MAX_TURNS) : [];
}

/** What the conversation is about: one set, a whole unit, or an assignment. */
export type TutorSubject = {
  id: string;
  sections: Section[];
  /** Said before the first message. */
  intro?: string;
  starters?: string[];
  /** The instructions of graded work, which the tutor guides but never writes. */
  assignment?: string;
};

type Props = { subject: TutorSubject; focus: TutorFocus | null; onClearFocus: () => void; onClose: () => void; onCite: (n: number) => void };

export function TutorDrawer({ subject, focus, onClearFocus, onClose, onCite }: Props) {
  const [mode, setMode] = useState<"socratic" | "direct">("socratic");
  const [turns, setTurns] = useState<Turn[]>(() => savedTurns(subject.id));
  const [draft, setDraft] = useState(focus?.opener ?? "");
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // A new thing to talk about offers its own opening line, unless something is half typed.
  const [seen, setSeen] = useState(focus?.id);
  if (focus && focus.id !== seen) {
    setSeen(focus.id);
    if (!draft.trim() || draft === MISSED_OPENER) setDraft(focus.opener);
  }

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => inputRef.current?.focus({ preventScroll: true }), [focus?.id]);
  // Escape closes it wherever the focus is, except in a dialog on top.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => writeSession(tutorKey(subject.id), turns), [subject.id, turns]);
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns.length, streaming]);

  async function ask(text: string) {
    const content = text.trim();
    if (!content || streaming !== null) return;
    const next = [...turns, { role: "user" as const, content }].slice(-MAX_TURNS);
    setTurns(next);
    setDraft("");
    setError(null);
    setStreaming("");
    const controller = new AbortController();
    abortRef.current = controller;
    let soFar = "";
    try {
      const { text: reply } = await runTask(
        "tutor",
        { sections: contextSections(subject.sections), mode, assignment: subject.assignment, focus: focus?.context.slice(0, MAX_FOCUS), messages: next },
        { onText: (_, all) => setStreaming((soFar = all)), signal: controller.signal },
      );
      setTurns((t) => [...t, { role: "assistant", content: reply || "…" }]);
    } catch (err) {
      // Stopped by the student: what was written so far stays. Otherwise the message goes back in the box to resend.
      if (controller.signal.aborted) {
        setTurns((t) => (soFar ? [...t, { role: "assistant", content: soFar }] : t.slice(0, -1)));
      } else {
        setError(err instanceof Error ? err.message : "The tutor couldn't answer.");
        setTurns((t) => t.slice(0, -1));
        setDraft(content);
      }
    } finally {
      setStreaming(null);
    }
  }

  return (
    <aside className="tutor" aria-label="Tutor" onKeyDown={(e) => (e.stopPropagation(), e.key === "Escape" && onClose())}>
      <div className="tutor-head">
        <Frog mood={streaming !== null ? "think" : "calm"} size={44} />
        <h2 className="heading" style={{ flex: 1 }}>Tutor</h2>
        {turns.length > 0 && streaming === null && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTurns([])}>Clear</button>}
        <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 0, width: 44 }} aria-label="Close tutor" onClick={onClose}><Icon name="close" /></button>
      </div>
      <div className="tutor-body" ref={bodyRef}>
        {turns.length === 0 && streaming === null && (
          <div className="stack" style={{ gap: 12 }}>
            <p className="muted">{subject.intro ?? "Ask about anything in this set. I'll point you to the passage it comes from."}</p>
            {!focus && <div className="row">{(subject.starters ?? STARTERS).map((s) => <button key={s} type="button" className="pill" style={{ textAlign: "left" }} onClick={() => void ask(s)}>{s}</button>)}</div>}
          </div>
        )}
        {turns.map((t, i) =>
          t.role === "user" ? (
            <div key={i} className="bubble-user">{t.content}</div>
          ) : (
            <div key={i} className="bubble-ai"><Markdown text={t.content} onCite={onCite} compact /></div>
          ),
        )}
        {streaming !== null && <div className="bubble-ai">{streaming ? <Markdown text={streaming} onCite={onCite} compact /> : <p className="muted pulse">Thinking…</p>}</div>}
        {error && <p className="notice notice-bad" role="alert">{error}</p>}
      </div>
      <form className="tutor-foot" onSubmit={(e) => (e.preventDefault(), void ask(draft))}>
        {focus && (
          <div className="inset small row" style={{ flexWrap: "nowrap", padding: "8px 6px 8px 14px" }}>
            <span className="clamp-2" style={{ flex: 1 }}><span className="muted">About: </span>{focus.title}</span>
            <button type="button" className="btn btn-ghost btn-sm" style={{ padding: 0, width: 38, flex: "none" }} aria-label="Stop talking about this" onClick={onClearFocus}><Icon name="close" size={16} /></button>
          </div>
        )}
        <div className="composer">
          <textarea
            ref={inputRef}
            className="textarea"
            rows={2}
            value={draft}
            maxLength={4000}
            placeholder="Ask anything about this material"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && (e.preventDefault(), void ask(draft))}
            aria-label="Message the tutor"
          />
          {streaming !== null ? <button type="button" className="btn" onClick={() => abortRef.current?.abort()}>Stop</button> : <button className="btn btn-primary" disabled={!draft.trim()}>Send</button>}
        </div>
        <div className="modes" role="group" aria-label="Tutor style">
          <button type="button" className="mode" aria-pressed={mode === "socratic"} onClick={() => setMode("socratic")}>Guide me</button>
          <button type="button" className="mode" aria-pressed={mode === "direct"} onClick={() => setMode("direct")}>Just explain</button>
        </div>
      </form>
    </aside>
  );
}
