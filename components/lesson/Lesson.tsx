"use client";
import { Icon } from "../Icon";
import { Frog } from "../Frog";
import { WritingPlaceholder } from "../Practice";
import type { TutorFocus } from "../TutorDrawer";
import { Finish } from "./Finish";
import { Gauge } from "./Gauge";
import { StepView } from "./StepView";
import { generateLesson, useJob } from "@/lib/client/jobs";
import { updateSet } from "@/lib/client/store";
import { advance } from "@/lib/study/lesson";
import type { Lesson as LessonType, StudySet } from "@/lib/study/types";

// Learn tab: gauge what the student knows, teach step by step with
// checkpoints, then a mixed round to lock it in. Steps are shown across the top;
// everything else moves forward with buttons.

type Props = { set: StudySet; onPractice: (sections?: number[]) => void; onCite: (section: number) => void; onTutor: (focus: TutorFocus) => void; active: boolean };

function save(set: StudySet, change: (lesson: LessonType) => LessonType) {
  updateSet(set.id, (s) => (s.lesson ? { ...s, lesson: change(s.lesson) } : s));
}

/** The lesson's steps as a row of numbered marks. Finished steps can be revisited. */
export function Stepper({ set, lesson }: { set: StudySet; lesson: LessonType }) {
  return (
    <ol className="stepper" aria-label="Lesson steps">
      {lesson.steps.map((s, i) => {
        const current = lesson.phase === "learn" && i === lesson.current;
        const state = current ? "current" : s.status;
        return (
          <li key={s.id} className={`stepper-item is-${state}`}>
            <button
              type="button"
              className="stepper-mark"
              aria-current={current ? "step" : undefined}
              aria-label={`Step ${i + 1}: ${s.title}${s.status === "done" ? " (done)" : s.status === "review" ? " (to review)" : ""}`}
              disabled={s.status === "todo" && !current}
              onClick={() => save(set, (l) => ({ ...l, phase: "learn", current: i }))}
            >
              {s.status === "done" && !current ? <Icon name="check" size={16} /> : <span className="num">{i + 1}</span>}
            </button>
            <span className="stepper-title">{s.title}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function Lesson({ set, onPractice, onCite, onTutor, active }: Props) {
  const job = useJob(set.id, "lesson");
  const lesson = set.lesson;

  if (!lesson) {
    if (job.running || (!set.sections.length && !job.error)) return <WritingPlaceholder text="Reading your material and planning a lesson…" />;
    return (
      <div className="step-screen">
        <div className="step-intro">
          <Frog size={120} />
          <h2 className="step-title">Learn this step by step</h2>
          <p className="step-goal">A quick check of what you already know, then short steps on the rest. You guess, try and answer along the way, and finish with a round that locks it in.</p>
        </div>
        {job.error && <p className="notice notice-bad" role="alert">{job.error}</p>}
        <div className="step-actions"><button className="btn btn-primary btn-lg" disabled={!set.sections.length} onClick={() => void generateLesson(set.id)}>{job.error ? "Try again" : "Build my lesson"}</button></div>
      </div>
    );
  }

  if (lesson.phase === "gauge") return <Gauge set={set} lesson={lesson} />;

  if (lesson.phase === "done") {
    return (
      <div className="stack" style={{ gap: 28 }}>
        <Stepper set={set} lesson={lesson} />
        <Finish set={set} lesson={lesson} onPractice={onPractice} onCite={onCite} onTutor={onTutor} active={active} />
      </div>
    );
  }

  const index = Math.min(lesson.current, lesson.steps.length - 1);
  const step = lesson.steps[index];
  const next = lesson.steps.slice(index + 1).find((s) => s.status === "todo") ?? null;
  return (
    <div className="stack" style={{ gap: 28 }}>
      <Stepper set={set} lesson={lesson} />
      <StepView
        key={step.id}
        set={set}
        step={step}
        index={index}
        total={lesson.steps.length}
        next={next}
        onDone={() => {
          save(set, (l) => advance({ ...l, current: index }));
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onCite={onCite}
        onTutor={onTutor}
        active={active}
      />
    </div>
  );
}
