import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Markdown } from "@/components/Markdown";
import { dollarMath, dropCitations, splitMath } from "./markup";

const html = (text: string, inline = false) => renderToStaticMarkup(createElement(Markdown, { text, inline }));

describe("dollarMath", () => {
  it("rewrites inline and display maths, and leaves code and line breaks alone", () => {
    expect(dollarMath(String.raw`So \( p=mv \) here`)).toBe("So $p=mv$ here");
    expect(dollarMath("Run `\\(x\\)` now")).toBe("Run `\\(x\\)` now");
    expect(dollarMath("plain $x$ and (y) [z]")).toBe("plain $x$ and (y) [z]");
    expect(dollarMath(String.raw`$$\begin{matrix}a\\[2pt]b\end{matrix}$$`)).toBe(String.raw`$$\begin{matrix}a\\[2pt]b\end{matrix}$$`);
  });
  it("shows as formulas, in text, in a list and inside a button", () => {
    const shown = html("Momentum is\n\\[\n\\vec p=m\\vec v.\n\\]\nIts unit is \\(\\mathrm{N\\cdot s}\\).");
    expect(shown.match(/class="katex"/g)).toHaveLength(2);
    expect(shown).toContain("katex-display");
    expect(shown).not.toMatch(/katex-error|\\\[|\\\(/);
    const list = html("- Area: \\[J=F\\Delta t\\]\n- Slope");
    expect(list.match(/<li>/g)).toHaveLength(2);
    expect(list).toMatch(/<li>[\s\S]*katex-display[\s\S]*<li>/);
    expect(html("What is \\(p\\)?", true)).toContain('class="katex"');
  });
});

it("drops web search's links but keeps the student's own", () => {
  const cite = "[openstax.org](https://openstax.org/a?utm_source=openai#page=87)";
  expect(dropCitations(`It is zero. (${cite}, ${cite})\n\nNext`)).toBe("It is zero.\n\nNext");
  expect(dropCitations("See ([this](https://x.org/a))")).toBe("See ([this](https://x.org/a))");
});

describe("Markdown", () => {
  it("keeps every part of a formula inside a question", () => {
    expect(html("$\\sqrt{x}$", true)).toContain("<svg");
    expect(html("**bold** and\n\n# head", true)).not.toContain("<h1");
  });
  it("keeps prices out of formulas in notes and replies", () => {
    const shown = html("Costs $5 and $10. Find \\(x\\).");
    expect(shown).toContain("Costs $5 and $10.");
    expect(shown.match(/class="katex"/g)).toHaveLength(1);
    expect(html("`$a` costs $5")).toContain("<code>$a</code> costs $5");
  });
});

describe("splitMath", () => {
  const maths = (text: string) => splitMath(text).filter((p) => p.math).map((p) => p.text);
  it("finds formulas however they're written", () => {
    expect(maths(String.raw`Mass times velocity: \(p=mv\). Unit $kg$, or $$\frac{a}{b}$$.`)).toEqual(["$p=mv$", "$kg$", String.raw`$$\frac{a}{b}$$`]);
  });
  it("leaves money, blanks and markup as they are", () => {
    for (const t of ["It rose from $5 to $10.", "US$3 and $4 each", "Energy _____.", "2 * 3 * 4", "a\n\nb"]) {
      expect(splitMath(t)).toEqual([{ text: t, math: false }]);
    }
  });
});
