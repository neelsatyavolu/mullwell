import type { Page, Route } from "@playwright/test";
import { BANK, NOTES_MD, PRIMER, SHEET, TEACH } from "./material";

// Stands in for /api/ai/run and /api/ai/status in the browser. Free-text
// answers are graded by what they say: "wrong" and "partly" mean that.

type Section = { id: number; title: string; text: string };
type Input = Record<string, unknown> & { sections?: Section[] };
export type FakeAi = {
  /** Every task asked for, in order. */
  calls: { task: string; input: Input }[];
  /** Tasks that fail with this message until removed. */
  fail: Map<string, string>;
  /** Milliseconds a task takes. */
  delay: Map<string, number>;
  connected: boolean;
  /** How many lesson plans stop after one step, as the real model sometimes does. */
  shortPlans: number;
};

const lines = (rows: unknown[]) => rows.map((r) => JSON.stringify(r)).join("\n");

function reply(task: string, input: Input): string {
  const sections = input.sections ?? [];
  const inSections = (quote: string) => sections.find((s) => s.text.includes(quote))?.id;
  switch (task) {
    case "questions": {
      const avoid = (input.avoid as string[]) ?? [];
      const fresh = BANK.filter((q) => inSections(q.quote) !== undefined && !avoid.includes(q.prompt));
      return lines(fresh.slice(0, input.count as number).map((q) => ({ ...q, section: inSections(q.quote) })));
    }
    case "verify":
      return lines((input.items as { id: string; kind: string; prompt: string; answer: string }[]).map((i) => ({ id: i.id, supported: true, ambiguous: false, answer: BANK.find((q) => q.prompt === i.prompt)?.correct ?? i.answer })));
    case "outline": {
      const steps = sections.filter((s) => BANK.some((q) => s.text.includes(q.quote)));
      return lines([
        ...steps.map((s) => {
          const q = BANK.find((b) => s.text.includes(b.quote))!;
          return { title: s.title, goal: `Explain what ${s.title.toLowerCase()} does and where`, sections: [s.id], probe: { ...q, section: s.id } };
        }),
        { setTitle: "Cellular respiration" },
      ]);
    }
    case "teach":
      return input.retry ? "### What went wrong\nThat mixes up two stages. The place matters.\n---\n### Picture it\nThink of a **relay race**: each runner has their own stretch. [§2]" : TEACH(String(input.title));
    case "grade": {
      const said = String(input.response).toLowerCase();
      const verdict = said.includes("wrong") ? "wrong" : said.includes("partly") ? "partly" : "right";
      return JSON.stringify({ verdict, feedback: verdict === "right" ? "You named the key idea." : "You left out what the source says about it.", missing: "" });
    }
    case "hint":
      return `Think about what this stage has to work with. (Hint ${((input.given as string[]) ?? []).length + 1})`;
    case "reword":
      return `Put ${input.style === "simpler" ? "simply" : "another way"}: it's a relay, and each stage passes energy along. [§2]`;
    case "recall":
      return lines([
        { point: "Glycolysis splits glucose in the cytoplasm", status: "got", note: "", section: 2 },
        { point: "The Krebs cycle releases carbon dioxide", status: "partly", note: "You said it makes oxygen. It releases carbon dioxide.", section: 3 },
        { point: "Oxygen accepts electrons at the end of the chain", status: "missed", note: "What is left holding the electrons?", section: 4 },
        { summary: "You have a real hold on the first stage. The end of the chain is the gap that matters most.", followUp: "What would back up if oxygen ran out?" },
      ]);
    case "sheet": return SHEET;
    case "notes": return NOTES_MD;
    case "primer": return PRIMER;
    // Says back which unit it was offered, and only gives a date if the sheet does.
    case "brief": {
      const sheet = String(input.instructions);
      const unit = (input.units as string[]).findIndex((u) => u.includes("Energetics")) + 1;
      return JSON.stringify({
        title: "Enzyme lab report", kind: "assignment", due: /due/i.test(sheet) ? String(input.today) : null, time: "23:59", unit: unit || null,
        summary: "You test how pH changes how fast an enzyme works, then explain the curve you get.", deliverable: "A two-page lab report with a graph.",
        steps: ["Choose five pH values to test", "Run each one three times", "Graph rate against pH", "Explain the shape of the curve"],
        ideas: [{ name: "How pH changes enzyme activity", why: "It's what your graph shows." }, { name: "Controls and fair tests", why: "The method section has to say what you kept the same." }],
        watch: ["Cite at least three sources"],
      }, null, 2);
    }
    case "transcribe": return PRIMER;
    case "tutor": return "What do you already know about where the **electrons** end up? [§4]";
    case "map": return "flowchart TD\n  A[Glucose] --> B[Pyruvate]\n  B --> C[ATP]";
    case "podcast": return lines([{ host: "A", line: "Today: how cells get energy." }, { host: "B", line: "So it's just breathing?" }]);
    default: throw new Error(`The fake AI has no reply for ${task}`);
  }
}

export async function fakeAi(page: Page): Promise<FakeAi> {
  const ai: FakeAi = { calls: [], fail: new Map(), delay: new Map(), connected: true, shortPlans: 0 };
  const models = [{ id: "test", label: "Test model" }];
  await page.route("**/api/ai/status", (r) => r.fulfill({ json: { ok: true, connected: { codex: ai.connected, grok: false }, models: { codex: models, grok: models } } }));
  await page.route("**/api/ai/run", async (route: Route) => {
    const { task, input } = route.request().postDataJSON() as { task: string; input: Input };
    ai.calls.push({ task, input });
    const wait = ai.delay.get(task);
    if (wait) await new Promise((r) => setTimeout(r, wait));
    const failure = ai.fail.get(task);
    // The page may have gone, or stopped waiting, meanwhile.
    if (failure) return route.fulfill({ status: 502, json: { ok: false, error: failure } }).catch(() => {});
    const whole = reply(task, input);
    const text = task === "outline" && ai.shortPlans-- > 0 ? whole.split("\n")[0] : whole;
    const src = task === "primer" ? [{ src: [{ url: "https://example.edu/respiration", title: "Respiration, Example University" }] }] : [];
    // In pieces, as the real stream arrives.
    const parts = text.match(/[\s\S]{1,120}/g) ?? [];
    await route.fulfill({ contentType: "application/x-ndjson", body: `${lines([...parts.map((t) => ({ t })), ...src, { done: true }])}\n` }).catch(() => {});
  });
  return ai;
}
