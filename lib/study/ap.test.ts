import { describe, expect, it } from "vitest";
import { apCourseNamed, findApCourses, loadApCourses, unitsOf } from "./ap";

const courses = await loadApCourses();
const names = (q: string) => findApCourses(courses, q).map((c) => c.name);

describe("the AP list", () => {
  it("has every course once, each with named units", () => {
    expect(courses).toHaveLength(42);
    expect(new Set(courses.map((c) => c.id)).size).toBe(42);
    // College Board hasn't listed this one's units.
    expect(courses.filter((c) => !c.units.length).map((c) => c.id)).toEqual(["business-with-personal-finance"]);
    for (const c of courses) {
      for (const [i, u] of c.units.entries()) {
        expect(u.name, c.name).toMatch(/^(Unit|Big Idea) \d+/);
        expect(u.topics.length, `${c.name} ${u.name}`).toBeGreaterThan(0);
        const n = (x: string) => Number(/\d+/.exec(x)![0]);
        if (i) expect(n(u.name), `${c.name} ${u.name}`).toBe(n(c.units[i - 1].name) + 1);
        if (u.weight) expect(u.weight).toMatch(/^(About \d+|\d+–\d+)% of (the exam|multiple choice)$/);
      }
      if (c.exam) expect(c.exam).toMatch(/^2027-05-(0[3-7]|1[0-4])$/);
    }
  });

  it("has exam weightings that can add up to 100%", () => {
    for (const c of courses.filter((x) => x.units.length && x.units.every((u) => u.weight))) {
      const ranges = c.units.map((u) => (u.weight!.match(/\d+/g) ?? []).map(Number));
      const low = ranges.reduce((n, r) => n + r[0], 0);
      const high = ranges.reduce((n, r) => n + (r[1] ?? r[0]), 0);
      expect(low, c.name).toBeLessThanOrEqual(100);
      expect(high, c.name).toBeGreaterThanOrEqual(100);
    }
  });
});

describe("finding a course", () => {
  it("knows what students call them", () => {
    expect(names("apush")[0]).toBe("AP United States History");
    expect(names("ap bio")).toEqual(["AP Biology"]);
    expect(names("lang")[0]).toBe("AP English Language and Composition");
    expect(names("csa")[0]).toBe("AP Computer Science A");
    expect(names("psych")).toEqual(["AP Psychology"]);
    expect(names("calc")).toEqual(["AP Calculus AB", "AP Calculus BC"]);
    expect(names("physics c mech")).toEqual(["AP Physics C: Mechanics"]);
  });
  it("offers some for just 'ap', and none for a class that isn't one", () => {
    expect(names("AP")).toHaveLength(6);
    expect(names("Honors English 10")).toEqual([]);
    expect(names("  ")).toEqual([]);
  });
  it("recognizes a class by its full name only", () => {
    expect(apCourseNamed(courses, "ap  biology")?.id).toBe("biology");
    expect(apCourseNamed(courses, "Biology")).toBeNull();
  });
  it("copies units with their own ids", () => {
    const units = unitsOf(courses.find((c) => c.id === "biology")!);
    expect(units).toHaveLength(8);
    expect(new Set(units.map((u) => u.id)).size).toBe(8);
  });
});
