// Shapes shared by the browser and the server.

/** A numbered passage of the student's material. Questions and notes cite these by id. */
export type Section = { id: number; title: string; text: string };

export type ItemKind = "mcq" | "short" | "cloze";

/** "checking" until the answer-key check runs; "dropped" items are never shown; "suspended" ones were reported by the student and sit out until restored. */
export type ItemStatus = "checking" | "ok" | "dropped" | "suspended";

/** Why the student reported a question. */
export type ReportReason = "wrong-key" | "unclear" | "not-in-notes" | "duplicate";

export type Item = {
  id: string;
  kind: ItemKind;
  prompt: string;
  /** Multiple choice only. */
  choices?: string[];
  /** Multiple choice: index of the right choice. */
  correct?: number;
  /** The model answer (for mcq, the text of the right choice). */
  answer: string;
  /** Verbatim text from the cited section that supports the answer. */
  quote: string;
  section: number;
  explain: string;
  concept: string;
  status: ItemStatus;
  /** True when the answer check couldn't run (network or rate limit); shown to the student. */
  unchecked?: boolean;
  /** Set while the item is suspended: what the student reported, and when. */
  report?: { reason: ReportReason; at: number };
  /** True once the student has rewritten the answer. */
  edited?: true;
};

export type Verdict = "right" | "partly" | "wrong";
export type Confidence = "guess" | "unsure" | "sure";

export type Origin = "notes" | "web";

/** A class the student is taking. Sets and tests belong to one. */
export type Course = {
  id: string;
  name: string;
  /** One of the palette hues in DESIGN.md. */
  hue: CourseHue;
  createdAt: number;
  /** The AP course it came from (an id in ap-courses.json). */
  ap?: string;
  /** In teaching order. Classes from before units existed lack this. */
  units?: Unit[];
};

/** A unit of a class. Sets, tests and assignments can belong to one. */
export type Unit = {
  id: string;
  name: string;
  topics?: string[];
  /** Its share of the AP Exam, in words. */
  weight?: string;
};

export const COURSE_HUES = ["sage", "sky", "clay", "plum", "sand", "slate"] as const;
export type CourseHue = (typeof COURSE_HUES)[number];

/** An upcoming test or exam, covering some of a class's sets. */
export type Exam = {
  id: string;
  courseId: string;
  name: string;
  /** Local date as YYYY-MM-DD. */
  date: string;
  setIds: string[];
  /** Units it covers. New material in one of them joins the test. */
  unitIds?: string[];
  /** Local start time as HH:MM, when the student knows it. */
  time?: string;
  createdAt: number;
};

export type AssignmentKind = "assignment" | "project";
/** `mine` marks one the student added, which reading the sheet again never removes. */
export type AssignmentStep = { id: string; text: string; done?: true; mine?: true };
/** Something the student has to know to do an assignment, and why it's needed. */
export type AssignmentIdea = { name: string; why: string };

/** Homework or a project: what the teacher asked for, broken down, and the material for it. */
export type Assignment = {
  id: string;
  courseId: string | null;
  unitId?: string;
  kind: AssignmentKind;
  title: string;
  /** Local due date as YYYY-MM-DD, and time as HH:MM. */
  due?: string;
  time?: string;
  /** The teacher's instructions, as pasted or read from files. */
  instructions: string;
  /** What the instructions come down to, once read. */
  summary?: string;
  deliverable?: string;
  steps: AssignmentStep[];
  ideas: AssignmentIdea[];
  /** Easy-to-miss requirements. */
  watch: string[];
  /** Study material for it. */
  setIds: string[];
  doneAt?: number;
  createdAt: number;
};

/** What the student came to do with a set. It decides what gets written first and where the set opens. */
export type StudyGoal = "learn" | "cram" | "review";
/** "quick" plans a shorter lesson. */
export type Pace = "quick" | "full";

/** One idea in a free-recall check: did the student bring it up? */
export type RecallPoint = { point: string; status: "got" | "partly" | "missed"; note: string; section: number | null };
/** What the student could say from memory, compared with their material. */
export type RecallResult = { points: RecallPoint[]; summary: string; followUp: string };

/** How one question went in a practice test. */
export type RunResult = {
  itemId: string;
  setId: string;
  verdict: Verdict;
  /** What the student answered, at most 1000 characters. */
  response?: string;
  feedback?: string;
};

/** One sitting of a practice test. Fields after `missed` came later; older runs lack them. */
export type ExamRun = {
  id: string;
  examId: string;
  at: number;
  total: number;
  right: number;
  partly: number;
  /** Concepts the student missed. */
  missed: string[];
  /** Each graded question, in the order asked. */
  results?: RunResult[];
  /** How long the sitting took, rounded to whole minutes. */
  minutes?: number;
};

/** How well the student knew a lesson step before it was taught, from the gauge question. */
export type Familiarity = "new" | "shaky" | "known";

export type LessonStepStatus = "todo" | "done" | "review";

export type LessonStep = {
  id: string;
  title: string;
  /** What the student should be able to do after this step. */
  goal: string;
  sections: number[];
  /** The gauge question for this step (also kept in the set's items). */
  probeId: string | null;
  familiarity: Familiarity | null;
  /** The explanation as first taught, and any re-explanations after a missed checkpoint. */
  explanations: string[];
  /** Checkpoint question ids, in the order asked. */
  checkpointIds: string[];
  /** Checkpoint attempts so far. */
  tries: number;
  status: LessonStepStatus;
};

export type LessonPhase = "gauge" | "learn" | "done";

export type Lesson = {
  phase: LessonPhase;
  steps: LessonStep[];
  /** Index of the step being taught. */
  current: number;
  createdAt: number;
  /** When the student finished the mixed round at the end. Lessons from before it existed lack this. */
  lockedAt?: number;
};

export type StudySet = {
  id: string;
  courseId: string | null;
  unitId?: string;
  /** What it was written about, when the student asked for a topic instead of bringing material. */
  topic?: string;
  /** What that topic has to cover: the unit's topics, or what an assignment needs. */
  context?: string;
  title: string;
  origin: Origin;
  createdAt: number;
  updatedAt: number;
  sections: Section[];
  /** Web pages a topic primer was built from. */
  sources: { url: string; title: string | null }[];
  items: Item[];
  /** Index of the next batch of sections to write questions for. */
  nextBatch: number;
  /** True once the student renames the set, so a generated title never replaces theirs. */
  titleEdited?: boolean;
  /** The guided lesson for this material, once planned. */
  lesson?: Lesson | null;
  notes: string | null;
  map: string | null;
  podcast: { host: "A" | "B"; line: string }[] | null;
  /** Fields below came later; older sets lack them. */
  goal?: StudyGoal;
  pace?: Pace;
  /** What the student said they already knew, in their own words. */
  prior?: string;
  /** A one-page last look before a test (Markdown). */
  sheet?: string | null;
  /** The latest free-recall check. */
  recall?: RecallResult & { at: number };
};

/** Where an answer was given. */
export type AttemptMode = "practice" | "review" | "test" | "gauge" | "lesson" | "explain" | "lock" | "cram";

/** Who judged the answer: the local checker, the model grader, or the student. */
export type AttemptSource = "local" | "model" | "self";

/** One answer to one question. Fields after `confidence` came later; older records lack them. */
export type Attempt = {
  itemId: string;
  setId: string;
  at: number;
  verdict: Verdict;
  confidence: Confidence;
  mode?: AttemptMode;
  /** What the student answered, at most 1000 characters. */
  response?: string;
  feedback?: string;
  missing?: string;
  source?: AttemptSource;
  /** Hints shown before answering. */
  hints?: number;
};
