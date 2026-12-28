import { strToU8, zipSync } from "fflate";

// Small real files to import.

const docx = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const pptx = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

export const wordFile = (name: string, paragraphs: string[]) => ({
  name, mimeType: docx,
  buffer: Buffer.from(zipSync({ "word/document.xml": strToU8(`<w:document xmlns:w="w"><w:body>${paragraphs.map((p) => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`).join("")}</w:body></w:document>`) })),
});
export const slidesFile = (name: string, slides: string[]) => ({
  name, mimeType: pptx,
  buffer: Buffer.from(zipSync(Object.fromEntries(slides.map((s, i) => [`ppt/slides/slide${i + 1}.xml`, strToU8(`<p:sld xmlns:a="a"><a:p><a:r><a:t>${s}</a:t></a:r></a:p></p:sld>`)])))),
});
export const photo = (name: string) => ({ name, mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });

/** A PDF whose pages say `text`; with none, blank pages stand in for a scan. */
export function pdfFile(name: string, pages: number, text = "", /** Which pages, from 0, hold only a picture. */ pictures: number[] = []) {
  const page = (n: number) => `${3 + n * 2} 0 obj\n<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]/Contents ${4 + n * 2} 0 R/Resources<</Font<</F1<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>\nendobj\n`;
  const typed = text ? `BT /F1 12 Tf 20 300 Td (${text}) Tj ET` : "0.5 g 20 20 100 100 re f";
  const content = (n: number) => {
    const stream = pictures.includes(n) ? "100 0 0 100 20 20 cm BI /W 1 /H 1 /CS /G /BPC 8 ID \x7f EI" : typed;
    return `${4 + n * 2} 0 obj\n<</Length ${stream.length}>>\nstream\n${stream}\nendstream\nendobj\n`;
  };
  const all = Array.from({ length: pages }, (_, n) => n);
  const objects = ["1 0 obj\n<</Type/Catalog/Pages 2 0 R>>\nendobj\n", `2 0 obj\n<</Type/Pages/Count ${pages}/Kids[${all.map((n) => `${3 + n * 2} 0 R`).join(" ")}]>>\nendobj\n`, ...all.flatMap((n) => [page(n), content(n)])];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((o) => { const at = body.length; body += o; return at; });
  const start = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`;
  return { name, mimeType: "application/pdf", buffer: Buffer.from(body) };
}
