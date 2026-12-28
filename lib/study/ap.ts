import { newId } from "./ids";
import type { Unit } from "./types";

// AP courses as College Board lists them: units, topics and exam weightings
// from each course's page on apstudents.collegeboard.org, and the 2027 exam
// dates from apcentral.collegeboard.org (both read on 2026-12-27).

export type ApUnit = { name: string; topics: string[]; weight?: string };
export type ApCourse = {
  id: string;
  name: string;
  /** Empty when College Board hasn't listed any yet. */
  units: ApUnit[];
  /** Exam day as YYYY-MM-DD. Portfolio courses have none. */
  exam?: string;
};

/** Loaded only where it's needed: it's a big list. */
export const loadApCourses = async (): Promise<ApCourse[]> => (await import("./ap-courses.json")).default as ApCourse[];

/** What students call them. */
const NICKNAMES: Record<string, string> = {
  "united-states-history": "apush us history u.s.",
  "united-states-government-and-politics": "apgov us gov u.s. american",
  "comparative-government-and-politics": "comp gov",
  "world-history-modern": "apwh whap",
  "european-history": "euro apeh",
  "environmental-science": "apes enviro",
  "human-geography": "aphug hug",
  "computer-science-a": "csa apcsa java comp sci",
  "computer-science-principles": "csp apcsp comp sci",
  "english-language-and-composition": "lang ap lang",
  "english-literature-and-composition": "lit ap lit",
  "african-american-studies": "apaas",
  "physics-c-mechanics": "mech",
  "physics-c-electricity-and-magnetism": "e&m em",
  "macroeconomics": "macro econ",
  "microeconomics": "micro econ",
  "psychology": "psych",
  "statistics": "stats",
  "calculus-ab": "calc",
  "calculus-bc": "calc",
  "precalculus": "precalc",
};

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9&]+/).filter(Boolean);

/** Courses matching what's typed so far, best first. Every word must start a word of the name or a nickname. */
export function findApCourses(courses: ApCourse[], query: string, limit = 6): ApCourse[] {
  const asked = words(query);
  const typed = asked.filter((w) => w !== "ap");
  if (!asked.length) return [];
  const scored = courses.flatMap((c) => {
    const name = words(c.name);
    const nick = words(NICKNAMES[c.id] ?? "");
    if (!typed.every((w) => [...name, ...nick].some((n) => n.startsWith(w)))) return [];
    // A nickname, or the name's own first word, is what they most likely mean.
    const score = typed.filter((w) => nick.includes(w) || name[1]?.startsWith(w)).length;
    return [{ c, score }];
  });
  return scored.sort((a, b) => b.score - a.score || a.c.name.localeCompare(b.c.name)).slice(0, limit).map((s) => s.c);
}

/** The course a class is, when its name says so exactly ("AP Biology", "ap biology"). */
export function apCourseNamed(courses: ApCourse[], name: string): ApCourse | null {
  const asked = words(name).join(" ");
  return courses.find((c) => words(c.name).join(" ") === asked) ?? null;
}

export const unitsOf = (course: ApCourse): Unit[] => course.units.map((u) => ({ id: newId("u"), ...u }));
