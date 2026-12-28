import { describe, expect, it } from "vitest";
import { applyBrief, assignmentContext, combineSections, parseBrief, testsForUnit } from "./assignment";
import type { Assignment, Course, Exam } from "./types";

const blank: Assignment = { id: "h1", courseId: "c1", kind: "assignment", title: "New assignment", instructions: "x", steps: [], ideas: [], watch: [], setIds: [], createdAt: 0 };
const course: Course = { id: "c1", name: "Bio", hue: "sage", createdAt: 0, units: [{ id: "u1", name: "Unit 1" }, { id: "u2", name: "Unit 2" }] };
const raw = { title: "Enzyme lab", kind: "project", due: "2027-01-15", time: "23:59", unit: 2, summary: "Test pH.", deliverable: "A report", steps: ["Plan", "Write"], ideas: [{ name: "Denaturation", why: "Explains the curve" }], watch: ["Cite 3 sources"] };

describe("parseBrief", () => {
  it("reads a full answer", () => expect(parseBrief(raw)).toMatchObject(raw));
  it("keeps what's usable and drops what isn't", () => {
    const b = parseBrief({ ...raw, due: "2027-02-31", time: "25:00", unit: null, kind: "essay", title: "  ", steps: ["Plan", 4, ""], ideas: [{ name: "A" }, { why: "no name" }], watch: "none" })!;
    expect(b).toMatchObject({ due: undefined, time: undefined, unit: undefined, kind: undefined, title: undefined, steps: ["Plan"], ideas: [{ name: "A", why: "" }], watch: [] });
  });
  it("rejects an empty answer", () => {
    expect(parseBrief(null)).toBeNull();
    expect(parseBrief({ title: "Only a title" })).toBeNull();
  });
});

describe("applyBrief", () => {
  it("fills everything in, including the unit by its number", () => {
    expect(applyBrief(blank, parseBrief(raw)!, course)).toMatchObject({ title: "Enzyme lab", kind: "project", due: "2027-01-15", time: "23:59", unitId: "u2", steps: [{ text: "Plan" }, { text: "Write" }] });
  });
  it("never replaces what the student typed", () => {
    const mine = { ...blank, title: "My lab", due: "2027-01-10", unitId: "u1" };
    expect(applyBrief(mine, parseBrief(raw)!, course, { title: true, kind: true })).toMatchObject({ title: "My lab", kind: "assignment", due: "2027-01-10", time: undefined, unitId: "u1" });
  });
  it("keeps ticks when the sheet is read again", () => {
    const again = applyBrief({ ...blank, steps: [{ id: "p", text: "Plan", done: true }] }, parseBrief(raw)!, course);
    expect(again.steps.map((s) => Boolean(s.done))).toEqual([true, false]);
  });
  it("keeps the student's own steps, and ticked ones the sheet no longer words that way", () => {
    const steps = [{ id: "a", text: "Pick a topic", done: true as const }, { id: "b", text: "Old wording" }, { id: "c", text: "Email Sam", mine: true as const }];
    expect(applyBrief({ ...blank, steps }, parseBrief(raw)!, course).steps.map((s) => s.text)).toEqual(["Pick a topic", "Plan", "Write", "Email Sam"]);
  });
  it("leaves alone what changed while it was reading", () => {
    const now = { ...blank, title: "Renamed", kind: "project" as const, courseId: "c2" };
    expect(applyBrief(now, parseBrief({ ...raw, kind: "assignment" })!, course, {}, blank)).toMatchObject({ title: "Renamed", kind: "project", unitId: undefined });
  });
  it("doesn't put back a date or unit the student cleared", () => {
    const now = applyBrief(blank, parseBrief(raw)!, course, {}, { ...blank, due: "2027-01-02", unitId: "u1" });
    expect([now.due, now.unitId]).toEqual([undefined, undefined]);
  });
  it("ignores a unit the class doesn't have", () => expect(applyBrief(blank, parseBrief({ ...raw, unit: 9 })!, course).unitId).toBeUndefined());
});

it("says what research has to cover", () => {
  expect(assignmentContext({ ...blank, summary: "Test pH.", ideas: [{ name: "Denaturation", why: "the curve" }, { name: "Buffers", why: "" }] })).toBe("Test pH.\n- Denaturation: the curve\n- Buffers");
});

it("finds the coming tests on a unit", () => {
  const exam = (id: string, date: string, unitIds?: string[]): Exam => ({ id, courseId: "c1", name: id, date, setIds: [], unitIds, createdAt: 0 });
  const all = [exam("past", "2027-01-01", ["u1"]), exam("today", "2027-01-05", ["u1", "u2"]), exam("other", "2027-01-09", ["u2"]), exam("old", "2027-01-09")];
  expect(testsForUnit(all, "u1", "2027-01-05").map((e) => e.id)).toEqual(["today"]);
});

it("numbers several sources as one and finds the way back", () => {
  const s = (id: number) => ({ id, title: `${id}`, text: "t" });
  const { sections, find } = combineSections([{ setId: null, sections: [s(1)] }, { setId: "a", sections: [s(1), s(2)] }]);
  expect(sections.map((x) => x.id)).toEqual([1, 2, 3]);
  expect(find(1)).toEqual({ setId: null, section: 1 });
  expect(find(3)).toEqual({ setId: "a", section: 2 });
  expect(find(4)).toBeNull();
});
