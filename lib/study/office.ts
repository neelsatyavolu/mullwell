import { strFromU8, unzipSync } from "fflate";

// Text out of Word (.docx) and PowerPoint (.pptx) files, which are zips of
// XML. Headings, list items, table rows and slides keep their shape, so the
// material still splits into sensible sections.

/** An XML part bigger than this isn't a class handout. */
const MAX_PART_BYTES = 40_000_000;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, e: string) => {
    if (e[0] !== "#") return ENTITIES[e] ?? whole;
    const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });

/** Reads the paragraphs of WordprocessingML (w:) or DrawingML (a:), which share element names. */
export function officeXmlText(xml: string): string {
  const out: string[] = [];
  let para = "";
  let prefix = "";
  let cells: string[] | null = null;
  let cell: string[] = [];
  let inText = false;
  for (const [token] of xml.matchAll(/<[^>]+>|[^<]+/g)) {
    if (token[0] !== "<") {
      if (inText) para += decode(token);
      continue;
    }
    const [, close, name, self] = /^<(\/?)(?:\w+:)?([\w]+)[^>]*?(\/?)>$/.exec(token) ?? [];
    if (name === "t") inText = !close && !self;
    else if (name === "tab" && !close) para += " ";
    else if ((name === "br" || name === "cr") && !close) para += "\n";
    else if (name === "pStyle") {
      const level = /val="(?:Heading|heading )(\d)"/.exec(token)?.[1];
      if (level) prefix = `${"#".repeat(Math.min(6, Number(level)))} `;
      else if (/val="Title"/.test(token)) prefix = "# ";
    } else if (name === "numPr" && !close) prefix ||= "- ";
    else if (name === "p" && close) {
      const text = para.trim();
      if (text) (cells ? cell : out).push(cells ? text : prefix + text);
      para = "";
      prefix = "";
    } else if (name === "tr" && !self) {
      if (!close) cells = [];
      else if (cells) {
        out.push(cells.join(" | "));
        cells = null;
      }
    } else if (name === "tc" && close) {
      cells?.push(cell.join(" "));
      cell = [];
    }
  }
  return out.join("\n\n");
}

const numberIn = (path: string) => Number(/(\d+)\.xml$/.exec(path)?.[1] ?? 0);

/** Slide paths in the order they're shown. Moving a slide changes this list, not the file's name. */
function shownOrder(presentation: string, rels: string): string[] {
  const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
  const targets = new Map([...rels.matchAll(/<(?:\w+:)?Relationship\s[^>]*>/g)].map(([tag]) => [attr(tag, "Id"), attr(tag, "Target")]));
  return [...presentation.matchAll(/<(?:\w+:)?sldId\s[^>]*>/g)].flatMap(([tag]) => {
    const target = targets.get(attr(tag, "\\w+:id"));
    return target ? [target.startsWith("/") ? target.slice(1) : `ppt/${target}`] : [];
  });
}

/** The text of a .docx or .pptx file. Throws when it's neither, or damaged. */
export function officeText(file: Uint8Array): string {
  const wanted = /^(word\/document\.xml|ppt\/slides\/slide\d+\.xml|ppt\/presentation\.xml|ppt\/_rels\/presentation\.xml\.rels)$/;
  const parts = unzipSync(file, { filter: (f) => wanted.test(f.name) && f.originalSize <= MAX_PART_BYTES });
  const xml = (path: string) => (parts[path] ? strFromU8(parts[path]) : "");
  const read = (path: string) => officeXmlText(xml(path));
  if (parts["word/document.xml"]) return read("word/document.xml");
  const slides = Object.keys(parts).filter((p) => p.startsWith("ppt/slides/")).sort((a, b) => numberIn(a) - numberIn(b));
  if (!slides.length) throw new Error("Not a Word or PowerPoint file");
  const shown = shownOrder(xml("ppt/presentation.xml"), xml("ppt/_rels/presentation.xml.rels")).filter((p) => parts[p]);
  const order = shown.length ? shown.map((path, i) => ({ n: i + 1, path })) : slides.map((path) => ({ n: numberIn(path), path }));
  return order
    .map(({ n, path }) => ({ n, text: read(path) }))
    .filter((s) => s.text)
    .map((s) => `## Slide ${s.n}\n\n${s.text}`)
    .join("\n\n");
}
