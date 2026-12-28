"use client";
import { useState } from "react";
import { Icon } from "./Icon";
import { Markdown } from "./Markdown";
import { WritingPlaceholder } from "./Practice";
import { Recall, RecallPoints } from "./Recall";
import { generateNotes, useJob } from "@/lib/client/jobs";
import { noteBlocks, type NoteBlock } from "@/lib/study/noteblocks";
import type { StudySet } from "@/lib/study/types";

// Reviewing notes. Rereading feels productive and does little, so this starts
// from memory: say what you remember, then uncover the notes a part at a
// time, then read them if you still want to.

const VIEWS = [
  { id: "memory", label: "From memory" },
  { id: "cover", label: "Cover and recall" },
  { id: "read", label: "Read" },
] as const;
type View = (typeof VIEWS)[number]["id"];

type Props = { set: StudySet; onCite: (section: number) => void; onPractice: (sections?: number[]) => void; active: boolean };

export function NotesTab({ set, onCite, onPractice, active }: Props) {
  const [view, setView] = useState<View>("memory");
  const job = useJob(set.id, "notes");
  const prepare = useJob(set.id, "prepare");
  if (!set.sections.length) return prepare.running ? <WritingPlaceholder text="Reading your material…" /> : <p className="empty">This set has no material yet.</p>;

  return (
    <div className="stack">
      <div className="modes" role="group" aria-label="How to review">
        {VIEWS.map((v) => <button key={v.id} type="button" className="mode" aria-pressed={view === v.id} onClick={() => setView(v.id)}>{v.label}</button>)}
      </div>
      {view === "memory" && <FromMemory set={set} onCite={onCite} onPractice={onPractice} active={active} onRead={() => setView("cover")} />}
      {view !== "memory" && (set.notes ? (
        view === "cover" ? <Covered key={job.running ? "writing" : "ready"} set={set} writing={job.running} onCite={onCite} onDone={() => onPractice()} /> : (
          <div className="card stack">
            <Markdown text={set.notes} onCite={onCite} />
            {job.running && <p className="small muted pulse">Writing…</p>}
            {!job.running && set.origin === "notes" && <div><button className="btn btn-sm btn-ghost" onClick={() => void generateNotes(set.id)}>Rewrite notes</button></div>}
          </div>
        )
      ) : job.running ? (
        <WritingPlaceholder text="Writing your notes…" />
      ) : (
        <div className="card stack">
          <p className="muted">Your material as organized notes, with every point linked to the passage it came from.</p>
          {job.error && <p className="notice notice-bad" role="alert">{job.error}</p>}
          <div><button className="btn btn-primary" onClick={() => void generateNotes(set.id)}>Write notes</button></div>
        </div>
      ))}
    </div>
  );
}

function FromMemory({ set, onCite, onPractice, active, onRead }: Props & { onRead: () => void }) {
  // The last check opens first, so its gaps are still there to work on.
  const [again, setAgain] = useState(false);
  const [opened] = useState(set.recall ?? null);
  if (opened && !again) return <RecallPoints result={opened} onCite={onCite} onPractice={onPractice} onAgain={() => setAgain(true)} />;
  return (
    <Recall
      set={set}
      title="What do you remember?"
      intro="Write down everything you can about this before you look. It's harder than rereading, and that effort is what makes it stick."
      onCite={onCite}
      onPractice={onPractice}
      active={active}
      skip={{ label: "I need a look first", onClick: onRead }}
    />
  );
}

type Mark = "knew" | "missed";

/** Each part of the notes under its heading: recall it, uncover it, say whether you had it. */
function Covered({ set, writing, onCite, onDone }: { set: StudySet; writing: boolean; onCite: (section: number) => void; onDone: () => void }) {
  const blocks = noteBlocks(set.notes ?? "");
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  if (writing) return <WritingPlaceholder text="Writing your notes…" />;
  if (!blocks.length) return <div className="card"><Markdown text={set.notes ?? ""} onCite={onCite} /></div>;
  const knew = Object.values(marks).filter((m) => m === "knew").length;
  const allMarked = Object.keys(marks).length === blocks.length;
  const mark = (i: number, m: Mark) => {
    setMarks((x) => ({ ...x, [i]: m }));
    // Known parts fold away again; missed ones stay open to read.
    if (m === "knew") setOpen((x) => new Set([...x].filter((n) => n !== i)));
  };
  return (
    <div className="stack">
      <p className="muted num">{allMarked ? `You knew ${knew} of ${blocks.length} parts.` : "Say what's under each heading, then uncover it to check."}</p>
      {blocks.map((b, i) => (
        <CoverCard key={i} block={b} open={open.has(i)} mark={marks[i]} onToggle={() => setOpen((x) => (x.has(i) ? new Set([...x].filter((n) => n !== i)) : new Set([...x, i])))} onMark={(m) => mark(i, m)} onCite={onCite} />
      ))}
      {allMarked && (
        <div className="row">
          <button className="btn btn-primary" onClick={onDone}>Practice this set</button>
          <button className="btn" onClick={() => (setMarks({}), setOpen(new Set()))}>Cover it all again</button>
        </div>
      )}
    </div>
  );
}

function CoverCard({ block, open, mark, onToggle, onMark, onCite }: { block: NoteBlock; open: boolean; mark?: Mark; onToggle: () => void; onMark: (m: Mark) => void; onCite: (section: number) => void }) {
  return (
    <section className="card stack">
      <div className="cover">
        <h3 className="heading row" style={{ flexWrap: "nowrap" }}>
          {mark && <span className={`recall-mark recall-${mark === "knew" ? "got" : "missed"}`} style={{ flex: "none" }}><Icon name={mark === "knew" ? "check" : "close"} size={17} /></span>}
          {block.heading}
          {mark && <span className="sr-only">({mark === "knew" ? "knew it" : "didn't know it"})</span>}
        </h3>
        <button type="button" className="btn btn-sm" aria-expanded={open} aria-label={`${open ? "Cover" : "Uncover"} ${block.heading}`} onClick={onToggle}>{open ? "Cover" : "Uncover"}</button>
      </div>
      {open && (
        <div className="stack fade-in">
          <Markdown text={block.body} onCite={onCite} />
          {!mark && (
            <div className="row">
              <button type="button" className="btn btn-sm" onClick={() => onMark("knew")}>I had it</button>
              <button type="button" className="btn btn-sm" onClick={() => onMark("missed")}>I missed some</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
