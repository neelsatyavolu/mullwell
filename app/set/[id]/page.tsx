"use client";
import { MathText } from "@/components/MathText";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Fill } from "@/components/class/Materials";
import { ClassPicker } from "@/components/new/ClassPicker";
import { CardsTab } from "@/components/CardsTab";
import { ConnectNotice } from "@/components/ConnectNotice";
import { confirmDialog } from "@/components/Dialog";
import { AudioRecap, ConceptMap } from "@/components/Extras";
import { Icon } from "@/components/Icon";
import { InlineRename } from "@/components/InlineRename";
import { Frog } from "@/components/Frog";
import { Markdown } from "@/components/Markdown";
import { NotesTab } from "@/components/NotesTab";
import { Practice, WritingPlaceholder } from "@/components/Practice";
import { TabList, TabPanel } from "@/components/SetTabs";
import { questionFocus, TutorDrawer, type TutorFocus } from "@/components/TutorDrawer";
import { Well } from "@/components/Well";
import { Lesson } from "@/components/lesson/Lesson";
import { appendMaterial, fileSet, fillSet, heldText, roomIn } from "@/lib/client/create";
import { unitOf } from "@/lib/client/places";
import { setStats } from "@/lib/client/derived";
import { generateNotes, generatePrimer, generateQuestions, recheck, useJob } from "@/lib/client/jobs";
import { deleteSet, updateSet, useLibrary } from "@/lib/client/store";
import { levelPercent } from "@/lib/study/well";
import type { StudySet } from "@/lib/study/types";

const TABS = ["learn", "practice", "cards", "notes", "source", "more"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { learn: "Learn", practice: "Practice", notes: "Notes", cards: "Cards", source: "Source", more: "More" };

/** Where a set opens: what the student came for, then practice once a lesson is finished and locked in. */
function defaultTab(set: StudySet | undefined): Tab {
  if (!set) return "learn";
  if (set.goal === "review") return "notes";
  if (set.lesson) return set.lesson.phase === "done" && set.lesson.lockedAt ? "practice" : "learn";
  if (set.goal === "cram") return "practice";
  return set.items.length ? "practice" : "learn";
}

export default function SetPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const { library, ready } = useLibrary();
  const set = library.sets[id];
  const asked = (TABS as readonly string[]).includes(search.get("tab") ?? "") ? (search.get("tab") as Tab) : null;
  // Null until the set has loaded; then the default is fixed once, so finishing the lesson doesn't yank the student to Practice.
  const [chosen, setTab] = useState<Tab | null>(asked);
  if (chosen === null && set) setTab(defaultTab(set));
  // The URL's tab wins when it changes (Back, a link from another page).
  const [seenAsk, setSeenAsk] = useState(asked);
  if (asked !== seenAsk) {
    setSeenAsk(asked);
    if (asked) setTab(asked);
  }
  const tab = chosen ?? defaultTab(set);
  const [lit, setLit] = useState<number | null>(null);
  // An old link to the Tutor tab opens the drawer.
  const [tutorOpen, setTutorOpen] = useState(search.get("tab") === "tutor");
  const [tutorFocus, setTutorFocus] = useState<TutorFocus | null>(null);
  /** Practice narrowed to the passages of ideas the student couldn't recall. */
  const [gaps, setGaps] = useState<number[] | null>(null);
  const [editing, setEditing] = useState(false);
  const questions = useJob(id, "questions");
  const prepare = useJob(id, "prepare");
  const lessonJob = useJob(id, "lesson");
  const started = useRef(false);
  const rechecked = useRef(false);
  const cited = useRef<number | null>(null);
  const tutorButton = useRef<HTMLButtonElement>(null);
  const renameButton = useRef<HTMLButtonElement>(null);

  /** Switches tab and records it in the URL, so a refresh or Back lands here again. */
  const selectTab = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, "", `/set/${id}?tab=${t}`);
  };
  const cite = (n: number) => {
    selectTab("source");
    setLit(n);
    requestAnimationFrame(() => document.getElementById(`passage-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    setTimeout(() => setLit((x) => (x === n ? null : x)), 2200);
  };

  // A citation opened from another page (?passage=n) jumps to and lights that passage once the set is here.
  const passage = Number(search.get("passage")) || null;
  const citeFromUrl = useEffectEvent((n: number) => cite(n));
  const loaded = Boolean(set);
  useEffect(() => {
    if (!loaded || passage === null || cited.current === passage) return;
    cited.current = passage;
    citeFromUrl(passage);
  }, [loaded, passage]);

  // Questions still marked "checking" with no job running were cut off; check them again.
  useEffect(() => {
    if (!set || rechecked.current || questions.running || prepare.running || lessonJob.running) return;
    rechecked.current = true;
    if (set.items.some((i) => i.status === "checking")) void recheck(set.id);
  }, [set, questions.running, prepare.running, lessonJob.running]);

  // Notes are prepared in the background once the lesson is finished (or for sets without one), so they don't slow the lesson down.
  useEffect(() => {
    if (!set || started.current || set.notes !== null || !set.sections.length || prepare.running) return;
    const reviewing = set.goal === "review";
    if (!reviewing && questions.running) return;
    if (set.lesson && set.lesson.phase !== "done") return;
    if (reviewing || set.items.some((i) => i.status === "ok")) {
      started.current = true;
      void generateNotes(set.id);
    }
  }, [set, questions.running, prepare.running]);

  if (!ready) return <main className="page page-narrow"><WritingPlaceholder text="Opening…" /></main>;
  if (!set) {
    return (
      <main className="page page-narrow stack">
        <h1 className="title">Set not found</h1>
        <p className="muted">It may have been deleted, or it hasn&apos;t synced to this device yet.</p>
        <Link href="/" className="btn">Back to Today</Link>
      </main>
    );
  }

  const course = set.courseId ? library.courses[set.courseId] : null;
  const unit = unitOf(course, set.unitId);
  /** Its research or its photos failed, or the page closed before they finished. */
  const bare = !set.sections.length && !prepare.running;
  const items = set.items.map((i) => ({ ...i, setId: set.id }));
  const ready_ = items.filter((i) => i.status === "ok");
  const writing = questions.running || prepare.running;
  const jobError = questions.error ?? prepare.error;
  const stats = setStats(library, set.id);
  const inGaps = gaps ? items.filter((i) => gaps.includes(i.section)) : [];
  const practice = (sections?: number[]) => {
    setGaps(sections?.length ? sections : null);
    selectTab("practice");
    window.scrollTo({ top: 0 });
  };
  const openTutor = (focus: TutorFocus | null) => {
    if (focus) setTutorFocus(focus);
    setTutorOpen(true);
  };
  const closeTutor = () => {
    setTutorOpen(false);
    requestAnimationFrame(() => tutorButton.current?.focus());
  };
  const remove = async () => {
    const count = set.items.filter((i) => i.status !== "dropped").length;
    const ok = await confirmDialog({
      title: `Delete ${set.title}?`,
      body: count ? `Its ${count} ${count === 1 ? "question" : "questions"} and review history go too.` : "Its material and notes go too.",
      confirmLabel: "Delete set",
      danger: true,
    });
    if (!ok) return;
    deleteSet(set.id);
    router.push(course ? `/class/${course.id}` : "/");
  };

  return (
    <main className="page page-study stack">
      <div className={`set-head hue-${course?.hue ?? "sage"}`}>
        {stats.ready > 0 && <Well level={stats.level} size="sm" className="well-rim" />}
        <div className="stack" style={{ gap: 4, minWidth: 0 }}>
          <div className="row small muted">
            {course ? (
              <Link href={`/class/${course.id}`} className={`row hue-${course.hue}`} style={{ textDecoration: "none", gap: 6 }}>
                <span className="dot" />{course.name}
              </Link>
            ) : (
              <span>No class</span>
            )}
            {course && unit && <><span aria-hidden>·</span><Link href={`/class/${course.id}/unit/${unit.id}`} style={{ textDecoration: "none" }}>{unit.name}</Link></>}
            <span className="set-origin" aria-hidden>·</span>
            <span className="set-origin">{set.origin === "web" ? "From the web" : "From your notes"}</span>
            {stats.ready > 0 && <><span aria-hidden>·</span><span className="num">{levelPercent(stats.level)}% full</span></>}
          </div>
          {editing ? (
            <InlineRename value={set.title} label="Set title" onSave={(title) => updateSet(set.id, (s) => ({ ...s, title, titleEdited: true }))} onClose={() => setEditing(false)} returnFocus={renameButton} />
          ) : (
            <div className="row" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
              <h1 className="title" onDoubleClick={() => setEditing(true)}>{set.title}</h1>
              <button ref={renameButton} type="button" className="btn btn-ghost btn-sm" style={{ padding: 0, width: 38, flex: "none" }} aria-label="Rename set" title="Rename" onClick={() => setEditing(true)}><Icon name="edit" size={18} /></button>
            </div>
          )}
        </div>
        {set.sections.length > 0 && !tutorOpen && (
          <button ref={tutorButton} type="button" className="btn btn-tutor" aria-label="Ask the tutor" onClick={() => openTutor(null)}><Frog size={34} still /><span>Ask the tutor</span></button>
        )}
      </div>
      <ConnectNotice />
      {jobError && (
        <div className="notice notice-bad row" style={{ justifyContent: "space-between" }} role="alert">
          <span>{jobError}</span>
          {questions.needsConnect || prepare.needsConnect ? <Link className="btn btn-sm" href="/settings">Connect</Link> : questions.error && set.sections.length > 0 && <button className="btn btn-sm" onClick={() => void generateQuestions(set.id)}>Try again</button>}
        </div>
      )}

      {bare ? (
        <>
        {heldText(set) && (
          <div className="card stack">
            <h2 className="heading">Your photos weren&apos;t all read</h2>
            <p className="muted">This is what Mullwell has so far. Carry on with it, or add the photos again below and they&apos;ll be added to it.</p>
            <div className="inset" style={{ maxHeight: 220, overflowY: "auto" }} tabIndex={0} role="region" aria-label="Text so far"><Markdown text={heldText(set)} /></div>
            <div><button type="button" className="btn" onClick={() => fillSet(set.id, { text: "", images: [] })}>Carry on with this</button></div>
          </div>
        )}
        <Fill
          primary
          limit={roomIn(set)}
          onBring={(b) => fillSet(set.id, b)}
          write={{ title: set.topic ? "Try the research again" : "Have it written", about: `Mullwell looks up ${set.topic ?? set.title} on the web and writes it for you.`, label: "Write it for me", onWrite: () => void generatePrimer(set.id, set.goal === "learn" ? "intro" : "exam") }}
        />
        <div><button type="button" className="btn btn-sm btn-danger" onClick={() => void remove()}>Delete set</button></div>
        </>
      ) : (
      <>
      <TabList tabs={TABS} selected={tab} onSelect={selectTab}>
        {(t) => (
          <>
            {TAB_LABEL[t]}
            {t === "cards" && ready_.length > 0 && <span className="faint num"> {ready_.length}</span>}
          </>
        )}
      </TabList>

      {/* Learn, Practice and Notes stay mounted behind other tabs so citations don't reset where the student is. */}
      <TabPanel id="learn" selected={tab === "learn"}>
        <Lesson set={set} onPractice={practice} onCite={cite} onTutor={openTutor} active={tab === "learn"} />
      </TabPanel>
      <TabPanel id="practice" selected={tab === "practice"}>
        {!set.sections.length ? (
          <div className="stack">
            {prepare.running ? (
              <WritingPlaceholder text={prepare.status ? `${prepare.status}…` : set.origin === "web" ? "Researching your topic…" : "Reading your photos…"} />
            ) : (
              !prepare.error && <p className="empty">This set has no material yet.</p>
            )}
            {set.notes && <div className="card"><Markdown text={set.notes} /></div>}
          </div>
        ) : (
          <div className="step-screen">
          {inGaps.length > 0 && (
            <div className="spread">
              <span className="chip chip-accent">Working on your gaps</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setGaps(null)}>Practice everything</button>
            </div>
          )}
          <Practice
            key={inGaps.length ? `gaps:${gaps?.join()}` : set.id}
            items={inGaps.length ? inGaps : items}
            writing={writing}
            onMore={() => void generateQuestions(set.id)}
            onCite={(_, n) => cite(n)}
            onAskTutor={(item) => openTutor(questionFocus(item))}
            emptyText={jobError ? "No questions yet." : "No questions yet. Use More questions to write some."}
            active={tab === "practice"}
          />
          </div>
        )}
      </TabPanel>

      <TabPanel id="notes" selected={tab === "notes"}>
        <div className="step-screen"><NotesTab set={set} onCite={cite} onPractice={practice} active={tab === "notes"} /></div>
      </TabPanel>

      <TabPanel id="cards" selected={tab === "cards"}>
        {tab === "cards" && <div className="step-screen"><CardsTab key={set.id} set={set} writing={writing} onPractice={() => practice()} onCite={cite} /></div>}
      </TabPanel>

      <TabPanel id="source" selected={tab === "source"}>
        {tab === "source" && (
          <div className="stack">
            {set.sources.length > 0 && (
              <div className="card stack">
                <p className="label">Web sources</p>
                <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
                  {set.sources.map((s) => (
                    <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer noopener">{s.title ?? new URL(s.url).hostname}</a></li>
                  ))}
                </ul>
              </div>
            )}
            <div className="card" style={{ padding: 8 }}>
              {set.sections.map((s) => (
                <section key={s.id} id={`passage-${s.id}`} className={`passage${lit === s.id ? " is-lit" : ""}`}>
                  <p className="small faint" style={{ marginBottom: 4 }}><span className="cite">§{s.id}</span> {s.title}</p>
                  <div className="reading passage-text"><MathText text={s.text} /></div>
                </section>
              ))}
            </div>
            {set.sections.length > 0 && !prepare.running && (
              <Fill limit={roomIn(set)} onBring={(b) => (appendMaterial(set.id, b), selectTab("practice"))} bringLabel="Add and practice" />
            )}
          </div>
        )}
      </TabPanel>

      <TabPanel id="more" selected={tab === "more"}>
        {tab === "more" && (
          <div className="stack">
            <AudioRecap set={set} />
            <ConceptMap set={set} />
            <div className="card stack">
              <h3 className="heading">This set</h3>
              <ClassPicker value={{ courseId: set.courseId ?? "", unitId: set.unitId ?? "" }} onChange={(p) => fileSet(set.id, p)} />
              <div className="row">
                <button className="btn btn-sm" onClick={() => setEditing(true)}>Rename</button>
                <button className="btn btn-sm btn-danger" onClick={() => void remove()}>Delete set</button>
              </div>
            </div>
          </div>
        )}
      </TabPanel>

      </>
      )}

      {tutorOpen && set.sections.length > 0 && (
        <TutorDrawer key={set.id} subject={set} focus={tutorFocus} onClearFocus={() => setTutorFocus(null)} onClose={closeTutor} onCite={cite} />
      )}
    </main>
  );
}
