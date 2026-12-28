import { z } from "zod";
import type { RecallPoint, RecallResult, Section } from "./types";

// Free recall: the student writes what they remember, and the recall task
// lists the key ideas in their material and which ones they brought up.

const point = z.object({
  point: z.string().trim().min(2).max(300),
  status: z.enum(["got", "partly", "missed"]),
  note: z.string().trim().max(400).default(""),
  section: z.coerce.number().int().optional().catch(undefined),
});
const wrap = z.object({ summary: z.string().trim().min(1).max(600), followUp: z.string().trim().max(400).default("") });

export const MAX_POINTS = 10;

/** The result in the task's objects, or null when no idea came through. A section that doesn't exist is dropped, not the point. */
export function parseRecall(raws: unknown[], sections: Pick<Section, "id">[]): RecallResult | null {
  const ids = new Set(sections.map((s) => s.id));
  const points: RecallPoint[] = raws.flatMap((raw) => {
    const p = point.safeParse(raw);
    if (!p.success) return [];
    const { section, ...rest } = p.data;
    return [{ ...rest, section: section !== undefined && ids.has(section) ? section : null }];
  });
  if (!points.length) return null;
  const end = raws.map((r) => wrap.safeParse(r)).find((r) => r.success)?.data;
  return { points: points.slice(0, MAX_POINTS), summary: end?.summary ?? "", followUp: end?.followUp ?? "" };
}

/** Share of the ideas brought up, 0 to 1. Partly counts as half. */
export function recallScore(result: Pick<RecallResult, "points">): number {
  if (!result.points.length) return 0;
  return result.points.reduce((n, p) => n + (p.status === "got" ? 1 : p.status === "partly" ? 0.5 : 0), 0) / result.points.length;
}
