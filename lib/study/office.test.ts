import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { officeText } from "./office";

const p = (text: string, props = "") => `<w:p w:rsidR="00A"><w:pPr>${props}</w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const docx = (body: string) => zipSync({ "[Content_Types].xml": strToU8("<Types/>"), "word/document.xml": strToU8(`<?xml version="1.0"?><w:document xmlns:w="x"><w:body>${body}</w:body></w:document>`) });

describe("officeText", () => {
  it("keeps a Word file's headings, lists and tables", () => {
    const row = (...c: string[]) => `<w:tr>${c.map((x) => `<w:tc><w:tcPr/>${p(x)}</w:tc>`).join("")}</w:tr>`;
    const file = docx([
      p("Lab report", '<w:pStyle w:val="Title"/>'),
      p("What to do", '<w:pStyle w:val="Heading2"/>'),
      p("Use Tris &amp; NaCl, &lt;5&#176;C", "<w:numPr><w:ilvl/></w:numPr>"),
      `<w:tbl>${row("Part", "Points")}${row("Graph", "10")}</w:tbl>`,
      "<w:p/>",
      p("Due Friday"),
    ].join(""));
    expect(officeText(file)).toBe("# Lab report\n\n## What to do\n\n- Use Tris & NaCl, <5°C\n\nPart | Points\n\nGraph | 10\n\nDue Friday");
  });

  it("joins runs split mid-word, and turns tabs and breaks into space", () => {
    expect(officeText(docx("<w:p><w:r><w:t>Photo</w:t></w:r><w:r><w:t>synthesis</w:t><w:tab/><w:t>now</w:t><w:br/><w:t>then</w:t></w:r></w:p>"))).toBe("Photosynthesis now\nthen");
  });

  it("reads slides in number order, skipping empty ones", () => {
    const slide = (t: string) => strToU8(`<p:sld xmlns:a="y"><p:txBody><a:p><a:r><a:t>${t}</a:t></a:r></a:p></p:txBody></p:sld>`);
    const file = zipSync({ "ppt/slides/slide10.xml": slide("Last"), "ppt/slides/slide2.xml": slide("Second"), "ppt/slides/slide3.xml": slide("") });
    expect(officeText(file)).toBe("## Slide 2\n\nSecond\n\n## Slide 10\n\nLast");
  });

  it("refuses other files", () => {
    expect(() => officeText(zipSync({ "a.txt": strToU8("hi") }))).toThrow();
    expect(() => officeText(strToU8("not a zip"))).toThrow();
  });
});
