import { expect, it } from "vitest";
import { dayPlus, timeLeft, whenLabel } from "./dates";

const now = new Date(2026, 1, 27, 18, 0);
const MIN = 60_000;

it("dayPlus crosses months and pads", () => {
  expect(dayPlus(0, now)).toBe("2026-02-27");
  expect(dayPlus(2, now)).toBe("2026-03-01");
});
it("timeLeft picks a unit people would say", () => {
  expect([-5, 25, 60, 860, 48 * 60].map((m) => timeLeft(m * MIN))).toEqual(["0 min", "25 min", "1 h", "14 h 20 min", "2 days"]);
});
it("whenLabel names the day by the calendar, not by hours", () => {
  const t = now.getTime();
  expect(whenLabel(t, t)).toBe("Now");
  expect(whenLabel(t + 90 * MIN, t)).toMatch(/^Today /);
  expect(whenLabel(new Date(2026, 1, 28, 1).getTime(), t)).toMatch(/^Tomorrow /);
  expect(whenLabel(new Date(2026, 2, 2, 9).getTime(), t)).toMatch(/^Mon /);
});
