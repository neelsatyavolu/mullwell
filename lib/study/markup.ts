// Models write maths and web citations in their own habits. This turns both
// into what Mullwell shows.

/** \(x\) and \[x\] become $x$ and $$x$$, which is what the Markdown reader knows. Code is left alone. */
export const dollarMath = (text: string): string => outsideCode(text, convert);

/** The same for the Markdown reader, which would otherwise take "$5 and $10" for a formula. */
export const readableMath = (text: string): string =>
  outsideCode(text, (part) => convert(part).split(FORMULA).map((p, i) => (i % 2 ? p : p.replace(/(?<!\\)\$/g, "\\$"))).join(""));

function outsideCode(text: string, change: (part: string) => string): string {
  return text
    .split(/(```[\s\S]*?(?:```|$)|`[^`\n]*`)/)
    .map((part, i) => (i % 2 ? part : change(part)))
    .join("");
}

function convert(text: string): string {
  return text
    .replace(/(?<!\\)\\\(\s*([\s\S]+?)\s*(?<!\\)\\\)/g, (_, tex: string) => `$${tex}$`)
    .replace(/(?<!\\)\\\[\s*([\s\S]+?)\s*(?<!\\)\\\]([.,;:]?)/g, (_, tex: string, end: string, at: number, whole: string) => {
      // Keep a formula inside the list item it belongs to.
      const line = whole.slice(whole.lastIndexOf("\n", at - 1) + 1, at);
      const pad = " ".repeat(/^\s*(?:(?:[-*+]|\d+[.)])\s+)?/.exec(line)![0].length);
      return ["", "$$", ...`${tex}${end}`.split("\n").map((l) => l.trim()), "$$", ""].join(`\n${pad}`);
    });
}

const LINK = String.raw`\[[^\]\n]+\]\(https?:\/\/[^\s)]*[?&]utm_source=openai[^\s)]*\)`;
const CITED = new RegExp(String.raw`[ \t]*\(${LINK}(?:[,;]?\s*${LINK})*\)`, "g");

/** Drops the links web search leaves mid-sentence. They're kept separately, as the set's sources. */
export const dropCitations = (text: string): string => text.replace(CITED, "");

// A dollar sign opens a formula only if one closes it on the same line, with
// no space inside the pair and no digit after it, so "$5 and $10" stays money.
const FORMULA = /(\$\$[\s\S]+?\$\$|(?<![\\$\w])\$(?![\s$])[^$\n]*?(?<![\s\\])\$(?![\d$]))/;

/** A text in order, with its formulas set apart. */
export function splitMath(text: string): { text: string; math: boolean }[] {
  return dollarMath(text)
    .split(FORMULA)
    .map((part, i) => ({ text: i % 2 ? part.replace(/\s*\n\s*/g, " ").trim() : part, math: i % 2 === 1 }))
    .filter((p) => p.text);
}
