"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ConnectNotice } from "@/components/ConnectNotice";
import { confirmDialog } from "@/components/Dialog";
import { Materials } from "@/components/class/Materials";
import { dayLabel } from "@/components/Library";
import { Practice, WritingPlaceholder } from "@/components/Practice";
import { PracticeTest } from "@/components/PracticeTest";
import { CramPlan } from "@/components/test/CramPlan";
import { CramSession } from "@/components/test/CramSession";
import { LastLook } from "@/components/test/LastLook";
import { PastRun } from "@/components/test/PastRun";
import { Readiness } from "@/components/test/Readiness";
import { Well } from "@/components/Well";
import { createFromMaterial } from "@/lib/client/create";
import { timeLeft } from "@/lib/client/dates";
import { attemptsList, levelOf, readyItems } from "@/lib/client/derived";
import { clearSession, readSession, testDraftKey } from "@/lib/client/session";
import { unitSets, writeUnit } from "@/lib/client/places";
import { deleteExam, saveExam, useLibrary } from "@/lib/client/store";
import { cramSize, pickCram } from "@/lib/study/cram";
import { daysUntil, examTime, perDay, pickPracticeTest, readinessAt, reviewPlan, type ExamItem } from "@/lib/study/exam";
import { answeredCount, draftItems, parseDraft, type TestDraft } from "@/lib/study/run";
import { levelPercent, verdictsOf } from "@/lib/study/well";

/** This many days out or fewer, the page leads with the hour-by-hour plan. */
const CRAM_DAYS = 4;
/** More units than this are written one at a time: each is a few minutes of the student's AI. */
const MAX_WRITE = 3;

export default function TestPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { library, ready } = useLibrary();
  const exam = library.exams[id];
  const [mode, setMode] = useState<{ kind: "plan" } | { kind: "study"; items: ExamItem[]; title: string } | { kind: "cram"; items: ExamItem[]; minutes: number; n: number } | { kind: "test"; items: ExamItem[]; draft?: TestDraft }>({ kind: "plan" });
  const [size, setSize] = useState(10);
  const [editing, setEditing] = useState(false);
  // Bumped when a saved sitting is thrown away, so the plan reads storage again.
  const [, setDraftVersion] = useState(0);

  // The countdown and the plan move on while the page is open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!ready) return <main className="page page-narrow"><WritingPlaceholder text="Opening…" /></main>;
  if (!exam) {
    return (
      <main className="page page-narrow stack">
        <h1 className="title">Test not found</h1>
        <Link href="/" className="btn">Back to Today</Link>
      </main>
    );
  }
  const course = library.courses[exam.courseId];
  const sets = exam.setIds.map((s) => library.sets[s]).filter(Boolean);
  const items = readyItems(library, exam.setIds);
  const attempts = attemptsList(library);
  const days = daysUntil(exam.date);
  const cards = new Map(Object.entries(library.cards));
  const testAt = examTime(exam.date, exam.time);
  const last = verdictsOf(library.attempts);
  const r = readinessAt(items, cards, testAt, last);
  const plan = reviewPlan(items, cards, testAt, last);
  const today = plan.slice(0, perDay(plan.length, Math.max(1, days)));
  const runs = Object.values(library.runs).filter((x) => x.examId === exam.id).sort((a, b) => b.at - a.at);
  // A test without a class can cover any set.
  const pickable = Object.values(library.sets).filter((s) => !course || s.courseId === exam.courseId || exam.setIds.includes(s.id));
  const units = (course?.units ?? []).filter((u) => exam.unitIds?.includes(u.id));
  /** Units on the test with nothing to study from yet. */
  const bare = course ? units.filter((u) => !unitSets(library, course.id, u.id).length) : [];
  const over = testAt <= now;
  // Close enough that the hours matter more than the days.
  const cramming = !over && days <= CRAM_DAYS;
  const level = levelOf(library, exam.setIds);
  const cite = (setId: string, n: number) => router.push(`/set/${setId}?tab=source&passage=${n}`);
  const startCram = (list: ExamItem[], minutes: number) => {
    setMode({ kind: "cram", items: list, minutes, n: Date.now() });
    window.scrollTo({ top: 0 });
  };
  // An unsubmitted practice test in this tab, if all its questions still exist.
  const draft = mode.kind === "plan" ? parseDraft(readSession(testDraftKey(exam.id))) : null;
  const resumable = draft ? draftItems(draft, items) : null;
  const startOver = () => {
    clearSession(testDraftKey(exam.id));
    setDraftVersion((v) => v + 1);
  };

  const remove = async () => {
    const ok = await confirmDialog({
      title: `Delete ${exam.name}?`,
      body: "Its practice test scores go too. The study sets it covers stay.",
      confirmLabel: "Delete test",
      danger: true,
    });
    if (!ok) return;
    deleteExam(exam.id);
    router.push(course ? `/class/${course.id}` : "/");
  };

  return (
    <main className="page page-narrow stack" style={{ gap: 24 }}>
      <header className="test-head">
        <div className="stack" style={{ gap: 6, minWidth: 0 }}>
          {course && <Link href={`/class/${course.id}`} className={`row small muted hue-${course.hue}`} style={{ textDecoration: "none", gap: 8 }}><span className="dot" />{course.name}</Link>}
          <h1 className="title">{exam.name}</h1>
          {mode.kind === "plan" && <p className="countdown num">{over ? "Done" : timeLeft(testAt - now)}</p>}
          <p className="muted num">
            {new Date(testAt).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            {exam.time ? `, ${new Date(testAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : ""}
            {over ? ` (${dayLabel(exam.date).toLowerCase()})` : ""}
          </p>
        </div>
        {mode.kind === "plan" && <Well level={level} className="test-well"><p className="hero-level num"><strong style={{ fontSize: 28 }}>{levelPercent(level)}%</strong><span>full</span></p></Well>}
      </header>
      <ConnectNotice />

      {mode.kind === "study" && (
        <div className="stack">
          <div className="spread"><h2 className="heading">{mode.title}</h2><button className="btn btn-ghost btn-sm" onClick={() => setMode({ kind: "plan" })}>Done</button></div>
          <Practice items={mode.items} size={mode.items.length} onDone={() => setMode({ kind: "plan" })} />
        </div>
      )}
      {mode.kind === "cram" && (
        <CramSession key={mode.n} items={mode.items} minutes={mode.minutes} setIds={exam.setIds} testAt={testAt} onCite={cite} onAgain={(list) => startCram(list, 10)} onClose={() => setMode({ kind: "plan" })} />
      )}
      {mode.kind === "test" && (
        <PracticeTest
          examId={exam.id}
          items={mode.items}
          draft={mode.draft}
          onClose={() => setMode({ kind: "plan" })}
          onStudy={(missed) => setMode({ kind: "study", items: missed, title: "What you missed" })}
        />
      )}

      {mode.kind === "plan" && (
        <>
          {!over && !sets.length && (
            <Materials
              heading="Start with what's on it"
              sets={[]}
              primary
              onBring={(b) => createFromMaterial(b, exam.courseId || null, { goal: "cram", examId: exam.id, unitId: units.length === 1 ? units[0].id : undefined })}
              bringLabel="Add and write questions"
              write={course && bare.length && bare.length <= MAX_WRITE ? { title: "Have it written", about: `Mullwell researches ${bare.length === 1 ? bare[0].name : `these ${bare.length} units`} on the web and writes questions to practice with.`, label: bare.length === 1 ? "Write this unit" : `Write ${bare.length} units`, onWrite: () => bare.forEach((u) => writeUnit(course, u, exam.id)) } : null}
            />
          )}
          {/* Nothing below means anything until there's something to study. */}
          {sets.length > 0 && (
          <>
          {cramming && <CramPlan now={now} testAt={testAt} questions={items.length} primary onStart={(m) => startCram(pickCram(items, cards, last, testAt, cramSize(m)), m)} />}
          <Readiness counts={r} sets={sets} items={items} attempts={attempts} />

          {!cramming && !over && (
          <section className="card stack">
            <div className="spread">
              <div className="stack" style={{ gap: 2 }}>
                <h2 className="heading">Study today</h2>
                <p className="small muted num">
                  {plan.length
                    ? days > 0
                      ? `${plan.length} ${plan.length === 1 ? "question" : "questions"} you'd likely forget by test day. About ${today.length} today keeps you on track.`
                      : `${plan.length} ${plan.length === 1 ? "question" : "questions"} to go over before the test.`
                    : r.total ? "You're on track. Everything should still be fresh on test day." : "Questions appear here once your sets have some."}
                </p>
              </div>
              <button className="btn btn-primary" disabled={!today.length} onClick={() => setMode({ kind: "study", items: today, title: "Today's study" })}>Start</button>
            </div>
          </section>
          )}

          <section className="card stack">
            <div className="spread">
              <div className="stack" style={{ gap: 2 }}>
                <h2 className="heading">Practice test</h2>
                <p className="small muted">Mixed questions from every set, weighted toward what you&apos;ve missed. Graded at the end.</p>
              </div>
              {draft && resumable ? (
                <div className="row">
                  <button className="btn btn-ghost" onClick={startOver}>Start over</button>
                  <button className="btn num" onClick={() => setMode({ kind: "test", items: resumable, draft })}>
                    Resume your test ({answeredCount(draft.itemIds, draft.answers)} of {draft.itemIds.length} answered)
                  </button>
                </div>
              ) : (
                <div className="row">
                  <select className="select" style={{ width: "auto", padding: "6px 8px" }} value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label="Number of questions">
                    {[5, 10, 20, 30].map((n) => <option key={n} value={n}>{n} questions</option>)}
                  </select>
                  <button className="btn" disabled={!items.length} onClick={() => setMode({ kind: "test", items: pickPracticeTest(items, attempts, size, Date.now() % 100000) })}>Start test</button>
                </div>
              )}
            </div>
            {runs.length > 0 && (
              <div className="stack" style={{ gap: 8 }}>
                {runs.slice(0, 5).map((run) => <PastRun key={run.id} run={run} />)}
              </div>
            )}
          </section>

          {!over && !cramming && <CramPlan now={now} testAt={testAt} questions={items.length} primary={false} onStart={(m) => startCram(pickCram(items, cards, last, testAt, cramSize(m)), m)} />}
          {!over && <LastLook sets={sets} items={items} testAt={testAt} onCite={cite} />}
          </>
          )}

          <section className="stack">
            <div className="spread">
              <h2 className="label">{units.length && !editing ? "Covers" : "Test details"}</h2>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing((e) => !e)}>{editing ? "Done" : "Edit"}</button>
            </div>
            {editing ? (
              <div className="card stack" style={{ gap: 8 }}>
                <label className="field"><span>Name</span><input className="input" defaultValue={exam.name} maxLength={80} onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== exam.name && saveExam({ ...exam, name: e.target.value.trim() })} /></label>
                <div className="pair">
                  <label className="field"><span>Date</span><input className="input" type="date" value={exam.date} onChange={(e) => e.target.value && saveExam({ ...exam, date: e.target.value })} /></label>
                  <label className="field"><span>Start time</span><input className="input" type="time" value={exam.time ?? ""} onChange={(e) => saveExam({ ...exam, time: e.target.value || undefined })} /></label>
                </div>
                {pickable.map((s) => (
                  <label key={s.id} className="check-row">
                    <input type="checkbox" checked={exam.setIds.includes(s.id)} onChange={(e) => saveExam({ ...exam, setIds: e.target.checked ? [...exam.setIds, s.id] : exam.setIds.filter((x) => x !== s.id) })} />
                    {s.title}
                  </label>
                ))}
                {!pickable.length && <p className="small muted">There are no sets to pick yet.</p>}
                <div><button className="btn btn-sm btn-danger" onClick={() => void remove()}>Delete test</button></div>
              </div>
            ) : (
              course && units.length > 0 && (
                <ul className="rows">
                  {units.map((u) => (
                    <li key={u.id} className="row-item">
                      <Link href={`/class/${course.id}/unit/${u.id}`} className="row-text"><span className="row-title">{u.name}</span></Link>
                      {!over && bare.includes(u) ? <button type="button" className="btn btn-sm" aria-label={`Write ${u.name}`} onClick={() => writeUnit(course, u, exam.id)}>Write it for me</button> : <span className="small muted">Has material</span>}
                    </li>
                  ))}
                </ul>
              )
            )}
          </section>

          {sets.length > 0 && (
            <Materials sets={sets} onBring={(b) => createFromMaterial(b, exam.courseId || null, { goal: "cram", examId: exam.id, unitId: units.length === 1 ? units[0].id : undefined })} bringLabel="Add and write questions" />
          )}
        </>
      )}
    </main>
  );
}
