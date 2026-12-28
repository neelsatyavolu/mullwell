"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Details } from "@/components/assignment/Details";
import { Steps } from "@/components/assignment/Steps";
import { Attach, NOTHING, type Brought } from "@/components/Attach";
import { Materials } from "@/components/class/Materials";
import { TopicList } from "@/components/class/TopicList";
import { ConnectNotice } from "@/components/ConnectNotice";
import { confirmDialog } from "@/components/Dialog";
import { Frog } from "@/components/Frog";
import { Icon } from "@/components/Icon";
import { dayLabel } from "@/components/Library";
import { Practice, WritingPlaceholder } from "@/components/Practice";
import { TutorDrawer } from "@/components/TutorDrawer";
import { addInstructions, learnForAssignment, MAX_INSTRUCTIONS, readAssignment, unreadPhotos } from "@/lib/client/assignments";
import { createFromMaterial } from "@/lib/client/create";
import { readyItems } from "@/lib/client/derived";
import { useJob } from "@/lib/client/jobs";
import { openLesson, unitOf } from "@/lib/client/places";
import { deleteAssignment, updateAssignment, useLibrary } from "@/lib/client/store";
import { combineSections } from "@/lib/study/assignment";
import { toSections } from "@/lib/study/chunk";
import { examTime } from "@/lib/study/exam";
import type { Assignment } from "@/lib/study/types";

// One assignment or project: what it asks for, the steps, the ideas it needs,
// material to learn them from, and a tutor who has read the instructions.

const STARTERS = ["Help me get started", "What are they really asking for?", "I'm stuck. Can I show you what I have?", "What would lose me points?"];
const MAX_ASSIGNMENT = 8000;

function dueText(a: Assignment): string {
  if (!a.due) return "No due date";
  const at = new Date(examTime(a.due, a.time));
  const day = at.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  return `Due ${day}${a.time ? `, ${at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : ""}`;
}

/** Page two, a rubric, or the instructions themselves when there are none yet. */
function AddInstructions({ id, room, first, onDone }: { id: string; /** How much more text fits. */ room: number; first: boolean; onDone?: () => void }) {
  const [sheet, setSheet] = useState<Brought>(NOTHING);
  const has = !sheet.busy && !sheet.tooLong && Boolean(sheet.text || sheet.images.length);
  return (
    <div className="stack" style={{ gap: 12, alignItems: "flex-start" }}>
      <div style={{ width: "100%" }}><Attach limit={room} label={first ? "The instructions" : "More instructions"} rows={3} placeholder={first ? "Paste what your teacher gave you, or add the handout or a photo of it." : "Page two, a rubric, something the teacher said in class…"} onChange={setSheet} /></div>
      {unreadPhotos(id) > 0 && <p className="small muted">What you add here takes the place of the photos that weren&apos;t read.</p>}
      <button type="button" className={`btn${first && has ? " btn-primary" : ""}`} disabled={!has} onClick={() => (void addInstructions(id, sheet), onDone?.())}>{sheet.busy ? "Reading your files…" : first ? "Read them" : "Add and read again"}</button>
    </div>
  );
}

export default function AssignmentPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { library, ready } = useLibrary();
  const reading = useJob(id, "brief");
  const [editing, setEditing] = useState(false);
  const [practicing, setPracticing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const [tutor, setTutor] = useState(false);
  const tutorButton = useRef<HTMLButtonElement>(null);
  const a = library.assignments[id];

  if (!ready) return <main className="page page-narrow"><WritingPlaceholder text="Opening…" /></main>;
  if (!a) {
    return (
      <main className="page page-narrow stack">
        <h1 className="title">Assignment not found</h1>
        <p className="muted">It may have been deleted, or it hasn&apos;t synced to this device yet.</p>
        <Link href="/" className="btn">Back to Today</Link>
      </main>
    );
  }
  const course = a.courseId ? library.courses[a.courseId] : undefined;
  const unit = unitOf(course, a.unitId);
  const sets = a.setIds.map((s) => library.sets[s]).filter(Boolean);
  const items = readyItems(library, a.setIds);
  const lesson = openLesson(library, sets);
  const read = Boolean(a.summary || a.steps.length || a.ideas.length);
  const sheet = toSections(a.instructions);
  const all = combineSections([
    { setId: null, sections: sheet.length ? sheet : [{ id: 1, title: "The assignment", text: a.title }] },
    ...sets.map((s) => ({ setId: s.id, sections: s.sections })),
  ]);
  const cite = (setId: string, n: number) => router.push(`/set/${setId}?tab=source&passage=${n}`);

  const remove = async () => {
    const ok = await confirmDialog({ title: `Delete ${a.title}?`, body: "Its instructions and steps go too. Its study sets stay.", confirmLabel: `Delete ${a.kind}`, danger: true });
    if (!ok) return;
    deleteAssignment(a.id);
    router.push(course ? `/class/${course.id}` : "/");
  };

  return (
    <main className="page page-narrow stack" style={{ gap: 28 }}>
      <header className="stack" style={{ gap: 10 }}>
        {course && (
          <div className={`row small muted hue-${course.hue}`}>
            <Link href={`/class/${course.id}`} className="row" style={{ textDecoration: "none", gap: 8 }}><span className="dot" />{course.name}</Link>
            {unit && <><span aria-hidden>·</span><Link href={`/class/${course.id}/unit/${unit.id}`} style={{ textDecoration: "none" }}>{unit.name}</Link></>}
          </div>
        )}
        <h1 className="title">{a.title}</h1>
        <div className="row muted num">
          <span>{dueText(a)}</span>
          {a.doneAt ? <span className="chip">Done</span> : a.due && <span className="chip chip-accent">{dayLabel(a.due)}</span>}
        </div>
        <div className="row tutor-row">
          {!practicing && !a.doneAt && lesson && <Link href={`/set/${lesson.id}?tab=learn`} className="btn btn-primary">Continue: {lesson.title}</Link>}
          {!practicing && !a.doneAt && !lesson && items.length > 0 && <button type="button" className="btn btn-primary" onClick={() => setPracticing(true)}>Practice for this</button>}
          {!tutor && <button ref={tutorButton} type="button" className="btn btn-tutor" onClick={() => setTutor(true)}><Frog size={34} still /><span>Ask the tutor</span></button>}
          <button type="button" className="btn btn-ghost" onClick={() => updateAssignment(a.id, (x) => ({ ...x, doneAt: x.doneAt ? undefined : Date.now() }))}>{a.doneAt ? "Not done after all" : "Mark as done"}</button>
          <button type="button" className="btn btn-ghost" aria-expanded={editing} onClick={() => setEditing((e) => !e)}>{editing ? "Close details" : "Edit details"}</button>
        </div>
      </header>
      <ConnectNotice />
      {editing && <Details assignment={a} onDelete={() => void remove()} />}

      {practicing ? (
        <section className="stack">
          <div className="spread"><h2 className="heading">Practice for {a.title}</h2><button type="button" className="btn btn-ghost btn-sm" onClick={() => setPracticing(false)}>Done</button></div>
          <Practice items={items} onDone={() => setPracticing(false)} onCite={cite} />
        </section>
      ) : (
        <>
          {reading.running && <WritingPlaceholder text={`${reading.status ?? "Reading the instructions"}…`} />}
          {reading.error && (
            <div className="notice notice-bad spread" role="alert">
              <span>{reading.error}</span>
              {reading.needsConnect ? <Link className="btn btn-sm" href="/settings">Connect</Link> : (a.instructions || unreadPhotos(a.id) > 0) && <button type="button" className="btn btn-sm" onClick={() => void readAssignment(a.id)}>Try again</button>}
            </div>
          )}

          {a.instructions && !read && !reading.running && !reading.error && (
            <section className="card spread">
              <p style={{ maxWidth: "52ch" }}>Mullwell hasn&apos;t finished reading these instructions. If you added photos and they aren&apos;t under Instructions below, add them again there.</p>
              <button type="button" className="btn" onClick={() => void readAssignment(a.id)}>Read them now</button>
            </section>
          )}

          {!a.instructions && !reading.running && (
            <section className="card stack">
              <h2 className="heading">Add the instructions</h2>
              <p className="muted">Mullwell reads them and lays out what to do, what to know and what&apos;s easy to miss.</p>
              <AddInstructions id={a.id} room={MAX_INSTRUCTIONS} first />
            </section>
          )}

          {(a.summary || a.deliverable || a.watch.length > 0) && (
            <section className="card stack">
              <h2 className="heading">What it asks for</h2>
              {a.summary && <p>{a.summary}</p>}
              {a.deliverable && <p><strong>Hand in:</strong> {a.deliverable}</p>}
              {a.watch.length > 0 && <div className="notice"><strong>Easy to miss</strong><ul className="plain-list" style={{ marginTop: 6 }}>{a.watch.map((w) => <li key={w}>{w}</li>)}</ul></div>}
            </section>
          )}

          {!(reading.running && !read) && (
            <section className="stack">
              <h2 className="label num">Steps{a.steps.length > 0 && ` (${a.steps.filter((s) => s.done).length} of ${a.steps.length} done)`}</h2>
              <Steps assignment={a} />
            </section>
          )}

          {a.ideas.length > 0 && (
            <section className={`stack hue-${course?.hue ?? "sage"}`}>
              <h2 className="label">What you need to know</h2>
              <TopicList topics={a.ideas.map((i) => ({ name: i.name, note: i.why }))} sets={sets} onLearn={(idea) => learnForAssignment(a, idea)} />
            </section>
          )}

          {!(reading.running && !read) && (
            <Materials
              heading="Material for it"
              sets={sets}
              primary={Boolean(a.instructions) && !a.doneAt}
              onBring={(b) => router.push(`/set/${createFromMaterial(b, a.courseId, { goal: "learn", pace: "quick", unitId: a.unitId, assignmentId: a.id })}`)}
              bringLabel="Add and start learning"
              write={{ title: "Have it written", about: "Mullwell looks up what this assignment needs on the web and teaches it to you, with practice questions.", label: "Teach me what I need", onWrite: () => router.push(`/set/${learnForAssignment(a)}`) }}
            />
          )}

          {a.instructions && (
            <section id="sheet" className="stack">
              <div className="spread">
                <h2 className="label">Instructions</h2>
                <div className="row">
                  <button type="button" className="btn btn-sm" aria-expanded={showSheet} onClick={() => setShowSheet((s) => !s)}>{showSheet ? "Hide" : "Show"}</button>
                  <button type="button" className="btn btn-sm" aria-expanded={adding} disabled={reading.running} onClick={() => setAdding((x) => !x)}>{adding ? "Close" : <><Icon name="plus" size={17} />Add to them</>}</button>
                </div>
              </div>
              {adding && <div className="card"><AddInstructions id={a.id} room={MAX_INSTRUCTIONS - a.instructions.length - 2} first={false} onDone={() => setAdding(false)} /></div>}
              {showSheet && <div className="card sheet-text">{a.instructions}</div>}
            </section>
          )}
        </>
      )}

      {tutor && (
        <TutorDrawer
          subject={{ id: a.id, sections: all.sections, assignment: `${a.title}\n\n${a.instructions}`.slice(0, MAX_ASSIGNMENT), starters: STARTERS, intro: "I've read the instructions. I'll help you think it through and check what you have, but the writing is yours." }}
          focus={null}
          onClearFocus={() => {}}
          onClose={() => {
            setTutor(false);
            requestAnimationFrame(() => tutorButton.current?.focus());
          }}
          onCite={(n) => {
            const p = all.find(n);
            if (p?.setId) return cite(p.setId, p.section);
            setPracticing(false);
            setShowSheet(true);
            requestAnimationFrame(() => document.getElementById("sheet")?.scrollIntoView({ behavior: "smooth", block: "start" }));
          }}
        />
      )}
    </main>
  );
}
