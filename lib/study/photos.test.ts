import { expect, it } from "vitest";
import { photoBatches } from "./photos";

it("keeps photos in order, at most six and one body's worth to a request", () => {
  const eight = Array.from({ length: 8 }, (_, i) => `p${i}`);
  expect(photoBatches(eight).map((b) => b.length)).toEqual([6, 2]);
  expect(photoBatches(eight).flat()).toEqual(eight);
  expect(photoBatches(["aaaa", "bbbb", "cc"], 6)).toEqual([["aaaa"], ["bbbb", "cc"]]);
  expect(photoBatches(["way too long"], 3)).toEqual([["way too long"]]);
  expect(photoBatches([])).toEqual([]);
});
