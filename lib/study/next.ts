// The one thing Today suggests, so there's never a choice to make first.

export type NextThing =
  | { kind: "cram"; examId: string }
  | { kind: "review"; reviews: number; fresh: number }
  | { kind: "lesson"; setId: string }
  | { kind: "none" };

type Input = {
  now: number;
  /** Upcoming tests that still have something to go over. */
  exams: { id: string; at: number; atRisk: number }[];
  reviews: number;
  fresh: number;
  lessonSetId: string | null;
};

/** A test this close is worth cramming for before anything else. */
const CRAM_WITHIN = 36 * 3_600_000;

export function nextThing({ now, exams, reviews, fresh, lessonSetId }: Input): NextThing {
  const soon = exams.filter((e) => e.at > now && e.at - now <= CRAM_WITHIN && e.atRisk > 0).sort((a, b) => a.at - b.at)[0];
  if (soon) return { kind: "cram", examId: soon.id };
  // A lesson under way comes before new questions, but not before reviews that are fading.
  if (reviews > 0) return { kind: "review", reviews, fresh };
  if (lessonSetId) return { kind: "lesson", setId: lessonSetId };
  if (fresh > 0) return { kind: "review", reviews, fresh };
  return { kind: "none" };
}
