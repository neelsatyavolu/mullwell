"use client";
import { useEffect, useRef, useState } from "react";
import { Frog } from "./Frog";
import { Icon, type IconName } from "./Icon";
import { runObjects } from "@/lib/client/ai";
import { contextSections } from "@/lib/client/jobs";
import { updateSet } from "@/lib/client/store";
import { canTranscribe, startTranscribing } from "@/lib/client/speech";
import { MAX_POINTS, parseRecall, recallScore } from "@/lib/study/recall";
import type { RecallPoint, RecallResult, StudySet } from "@/lib/study/types";

// Say it from memory: the student writes (or says) everything they remember,
// then sees which of the key ideas they had, which were muddled and which
// were missing. Used to start a review and to teach a lesson back.

const STATUS: Record<RecallPoint["status"], { icon: IconName; label: string }> = {
  got: { icon: "check", label: "You had it" },
  partly: { icon: "partly", label: "Partly" },
  missed: { icon: "close", label: "Missing" },
};
/** Fewer words than this says too little to compare. */
const MIN_CHARS = 12;
const MAX_CHARS = 6000;

type Props = {
  set: StudySet;
  title: string;
  intro: string;
  /** What to compare with, when it's narrower than the material (a lesson's goals). */
  goals?: string[];
  onCite: (section: number) => void;
  /** Practice on the ideas that weren't there. */
  onPractice: (sections: number[]) => void;
  /** Shown beside the main action, to leave without doing this. */
  skip?: { label: string; onClick: () => void };
  /** False while its tab is hidden, which also stops the microphone. */
  active: boolean;
};

export function Recall({ set, title, intro, goals = [], onCite, onPractice, skip, active }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RecallResult | null>(null);
  const [listening, setListening] = useState(false);
  const stop = useRef<(() => void) | null>(null);

  useEffect(() => () => stop.current?.(), []);
  if (!active && listening) setListening(false);
  useEffect(() => {
    if (active) return;
    stop.current?.();
    stop.current = null;
  }, [active]);

  function endListening() {
    stop.current?.();
    stop.current = null;
    setListening(false);
  }

  function toggleListening() {
    if (listening) return endListening();
    const base = text ? `${text.trim()} ` : "";
    stop.current = startTranscribing((heard) => setText((base + heard).slice(0, MAX_CHARS)), (message) => (setError(message), setListening(false)));
    setListening(true);
  }

  async function check() {
    endListening();
    setBusy(true);
    setError(null);
    try {
      const raws: unknown[] = [];
      await runObjects("recall", { sections: contextSections(set.sections), topic: set.title.slice(0, 200), goals: goals.slice(0, 12), response: text.slice(0, MAX_CHARS) }, (v) => raws.push(v));
      const parsed = parseRecall(raws, set.sections);
      if (!parsed) throw new Error("That comparison came back empty. Try again.");
      setResult(parsed);
      updateSet(set.id, (s) => ({ ...s, recall: { ...parsed, at: Date.now() } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't compare that just now.");
    } finally {
      setBusy(false);
    }
  }

  if (result) return <RecallPoints result={result} onCite={onCite} onPractice={onPractice} onAgain={() => (setResult(null), setText(""))} />;

  return (
    <section className="card stack">
      <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start", gap: 16 }}>
        <div className="stack" style={{ gap: 6, flex: 1 }}>
          <h2 className="title">{title}</h2>
          <p className="muted">{intro}</p>
        </div>
        <Frog mood="think" size={72} />
      </div>
      <textarea
        className="textarea"
        rows={7}
        maxLength={MAX_CHARS}
        value={text}
        disabled={busy}
        onChange={(e) => setText(e.target.value)}
        placeholder="Key ideas, how they connect, an example. Messy is fine, and so is “I forget what comes next”."
        aria-label="What you remember"
      />
      {error && <p className="notice notice-bad" role="alert">{error}</p>}
      <div className="spread">
        {canTranscribe() ? (
          <button type="button" className="btn btn-ghost" aria-pressed={listening} disabled={busy} onClick={toggleListening}><Icon name="mic" /> {listening ? "Stop listening" : "Say it out loud"}</button>
        ) : <span />}
        <div className="row">
          {skip && <button type="button" className="btn btn-ghost" disabled={busy} onClick={skip.onClick}>{skip.label}</button>}
          <button type="button" className="btn btn-primary" disabled={busy || text.trim().length < MIN_CHARS || !set.sections.length} onClick={() => void check()}>{busy ? "Comparing with your material…" : "See what I had"}</button>
        </div>
      </div>
    </section>
  );
}

/** What the student had and what was missing, most useful action last. */
export function RecallPoints({ result, onCite, onPractice, onAgain }: { result: RecallResult; onCite: (section: number) => void; onPractice: (sections: number[]) => void; onAgain: () => void }) {
  const gaps = result.points.filter((p) => p.status !== "got");
  const got = result.points.length - gaps.length;
  const sections = [...new Set(gaps.flatMap((p) => (p.section === null ? [] : [p.section])))];
  const order = { missed: 0, partly: 1, got: 2 };
  return (
    <section className="card stack fade-in" aria-live="polite">
      <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start", gap: 16 }}>
        <div className="stack" style={{ gap: 6, flex: 1 }}>
          <h2 className="title num">You had {got} of {result.points.length} key ideas</h2>
          {result.summary && <p className="muted">{result.summary}</p>}
        </div>
        <Frog mood={recallScore(result) >= 0.7 ? "happy" : "calm"} size={72} />
      </div>
      <ul className="recall-points">
        {[...result.points].slice(0, MAX_POINTS).sort((a, b) => order[a.status] - order[b.status]).map((p, i) => (
          <li key={i}>
            <span className={`recall-mark recall-${p.status}`}><Icon name={STATUS[p.status].icon} size={17} /></span>
            <div>
              <p><span className="sr-only">{STATUS[p.status].label}: </span>{p.point} {p.section !== null && <button type="button" className="cite" aria-label={`Source section ${p.section}`} onClick={() => onCite(p.section!)}>§{p.section}</button>}</p>
              {p.note && <p className="small muted">{p.note}</p>}
            </div>
          </li>
        ))}
      </ul>
      {result.followUp && <div className="hint"><span className="hint-icon"><Icon name="idea" /></span><p>{result.followUp}</p></div>}
      <div className="row">
        {sections.length > 0 && <button type="button" className="btn btn-primary" onClick={() => onPractice(sections)}>Practice the gaps</button>}
        <button type="button" className={`btn ${sections.length ? "" : "btn-primary"}`} onClick={onAgain}>Try again from memory</button>
      </div>
    </section>
  );
}
