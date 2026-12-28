// Splits a lesson explanation into beats: small cards shown one at a time.
// The teach task writes "### <Label>" headings with "---" between beats.
// Older explanations (plain paragraphs) are split into pairs of paragraphs.

export type BeatKind = "idea" | "how" | "example" | "picture" | "diagram" | "watch" | "recap" | "wrong" | "try" | "text";

/** A quick ungraded question inside the explanation. Each option carries its own feedback. */
export type TryQuiz = { prompt: string; options: { text: string; right: boolean; why: string }[] };

export type Beat = { kind: BeatKind; label: string; body: string; mermaid: string | null; quiz?: TryQuiz };

const KINDS: Record<string, BeatKind> = {
  "big idea": "idea",
  "how it works": "how",
  example: "example",
  "picture it": "picture",
  diagram: "diagram",
  "watch out": "watch",
  recap: "recap",
  "what went wrong": "wrong",
  "take a guess": "try",
  "your turn": "try",
};

const OPTION = /^\s*[-*]\s*\[( |x)\]\s*(.+)$/i;

/** Reads "- [x] option || why" lines. Null unless there are 2 to 5 different options and exactly one is right. */
function toQuiz(body: string): TryQuiz | null {
  const lines = body.split("\n");
  const first = lines.findIndex((l) => OPTION.test(l));
  if (first < 1) return null;
  const options = lines.flatMap((l) => {
    const m = OPTION.exec(l);
    if (!m) return [];
    const [text, ...why] = m[2].split("||");
    return text.trim() ? [{ text: text.trim(), right: m[1].toLowerCase() === "x", why: why.join("||").trim() }] : [];
  });
  const prompt = lines.slice(0, first).join("\n").trim();
  const distinct = new Set(options.map((o) => o.text.toLowerCase())).size === options.length;
  if (!prompt || !distinct || options.length < 2 || options.length > 5 || options.filter((o) => o.right).length !== 1) return null;
  return { prompt, options };
}

function toBeat(chunk: string): Beat | null {
  const text = chunk.trim();
  if (!text) return null;
  const heading = /^#{2,4}\s*(.+?)\s*$/m.exec(text.split("\n")[0] ?? "");
  const label = heading ? heading[1].replace(/[*_:]/g, "").trim() : "";
  const body = (heading ? text.split("\n").slice(1).join("\n") : text).trim();
  const kind = KINDS[label.toLowerCase()] ?? "text";
  const mermaid = /```mermaid\s*\n([\s\S]*?)```/.exec(body)?.[1]?.trim() ?? null;
  if (kind === "diagram" && !mermaid) return body ? { kind: "text", label, body, mermaid: null } : null;
  if (!body) return null;
  if (kind === "try") {
    // A question that can't be answered on screen is worse than none, so the beat is left out.
    const quiz = toQuiz(body);
    return quiz ? { kind, label, body: "", mermaid: null, quiz } : null;
  }
  return { kind, label: label || "", body: kind === "diagram" ? "" : body, mermaid: kind === "diagram" ? mermaid : null };
}

/**
 * The beats in `text`. While the text is still streaming, the last chunk may
 * be unfinished; `complete` false leaves it out so a card never changes
 * under the student.
 */
export function parseBeats(text: string, complete: boolean): Beat[] {
  const clean = text.replace(/\r\n?/g, "\n");
  const structured = /^#{2,4}\s/m.test(clean) || /^-{3,}\s*$/m.test(clean);
  const chunks = structured ? clean.split(/^\s*-{3,}\s*$/m) : paragraphPairs(clean);
  const usable = complete ? chunks : chunks.slice(0, -1);
  return usable.map(toBeat).filter((b): b is Beat => b !== null);
}

function paragraphPairs(text: string): string[] {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < paras.length; i += 2) out.push(paras.slice(i, i + 2).join("\n\n"));
  return out;
}
