"use client";

// Reads what the student drops in, one file at a time, so any mix works: PDFs
// (text per page, or pictures of the pages when it's a scan), Word and
// PowerPoint files, photos (downscaled for transcription) and plain text.

const MAX_IMAGE_EDGE = 1600;
const MAX_PDF_PAGES = 300;

/** Photos and scanned pages for one thing. Each is read by the student's AI, which takes a while. */
export const MAX_PHOTOS = 12;
/** A PDF with less text than this on average is a scan with, at most, a stamp on it. */
const SCAN_CHARS_PER_PAGE = 25;

/** One file, read: its text, or pictures to transcribe. */
export type Contents = { text: string; images: string[]; /** Picture-only pages there was no room for. */ unread?: number };
export type ReadFile = Contents & { name: string };

export const ACCEPT = "application/pdf,image/*,.docx,.pptx,.txt,.md,.markdown,.tex,.csv";

/** A readable placeholder from a file name ("S_D6Elasticity.pdf" -> "S D6 Elasticity") until the lesson planner names the set. */
export const baseName = (name: string) =>
  name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([0-9])([A-Za-z]{2,})/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "Untitled set";

async function readPdf(file: File): Promise<Contents> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  const { paintImageXObject, paintInlineImageXObject, paintImageMaskXObject } = pdfjs.OPS;
  const PICTURES = new Set([paintImageXObject, paintInlineImageXObject, paintImageMaskXObject]);
  const pages: { n: number; text: string; picture: boolean }[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, MAX_PDF_PAGES); n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    let text = "";
    let lastY: number | null = null;
    for (const item of content.items) {
      if (!("str" in item)) continue;
      const y = item.transform[5];
      text += lastY !== null && Math.abs(y - lastY) > 2 ? `\n${item.str}` : item.str;
      if (item.hasEOL) text += "\n";
      lastY = y;
    }
    const clean = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    const sparse = clean.length < SCAN_CHARS_PER_PAGE;
    pages.push({ n, text: clean, picture: sparse && (await page.getOperatorList()).fnArray.some((op) => PICTURES.has(op)) });
  }
  const textOf = (list: typeof pages) => list.filter((p) => p.text).map((p) => `## Page ${p.n}\n\n${p.text}`).join("\n\n");
  try {
    // A scan from start to finish, or typed pages with scanned ones among them.
    const scan = textOf(pages).length < doc.numPages * SCAN_CHARS_PER_PAGE;
    const pictures = scan ? pages : pages.filter((p) => p.picture);
    if (!scan && pictures.length > MAX_PHOTOS) return { text: textOf(pages), images: [], unread: pictures.length };
    if (pictures.length > MAX_PHOTOS) throw new Error(`${file.name} is a scan with ${doc.numPages} pages. Mullwell can read up to ${MAX_PHOTOS} scanned pages at a time, so save the pages you need as their own PDF.`);
    const images: string[] = [];
    for (const { n } of pictures) {
      const page = await doc.getPage(n);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: MAX_IMAGE_EDGE / Math.max(size.width, size.height) });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvas, viewport }).promise;
      images.push(canvas.toDataURL("image/jpeg", 0.85));
    }
    return { text: textOf(pages.filter((p) => !pictures.includes(p))), images };
  } finally {
    await task.destroy();
  }
}

/** A JPEG data URL no larger than MAX_IMAGE_EDGE on its long side. */
export async function shrinkImage(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

const isImage = (f: File) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name);

async function contentsOf(f: File): Promise<Contents> {
  if (isImage(f)) {
    const image = await shrinkImage(f).catch(() => {
      throw new Error(/hei[cf]/i.test(f.type + f.name) ? `This browser can't open ${f.name}, an iPhone photo format. Save it as a JPEG, or take a screenshot of it.` : `Couldn't open ${f.name}. Try saving it as a JPEG or PNG.`);
    });
    return { text: "", images: [image] };
  }
  if (f.type === "application/pdf" || /\.pdf$/i.test(f.name)) {
    return readPdf(f).catch((err) => {
      if (err?.name === "PasswordException") throw new Error(`${f.name} is locked with a password. Save a copy without one.`);
      if (err?.name === "InvalidPDFException") throw new Error(`${f.name} looks damaged. Try downloading it again.`);
      throw err;
    });
  }
  if (/\.(docx|pptx)$/i.test(f.name)) {
    const { officeText } = await import("@/lib/study/office");
    const bytes = new Uint8Array(await f.arrayBuffer());
    try {
      return { text: officeText(bytes), images: [] };
    } catch {
      throw new Error(`Couldn't open ${f.name}. If it has a password, save a copy without one, or save it as a PDF.`);
    }
  }
  if (/\.(doc|ppt|pages|key|odt|rtf|gdoc|gslides)$/i.test(f.name)) throw new Error(`Mullwell can't read ${f.name} as it is. Save or download it as a PDF or Word file first.`);
  if (f.type.startsWith("text/") || /\.(md|markdown|txt|csv|tex)$/i.test(f.name)) return { text: await f.text(), images: [] };
  throw new Error(`Mullwell can't read ${f.name}. Use a PDF, a Word or PowerPoint file, a photo, or a text file.`);
}

export async function readFile(file: File): Promise<ReadFile> {
  const { text, images, unread } = await contentsOf(file);
  if (!text.trim() && !images.length) throw new Error(`There's no text in ${file.name}. If it's all pictures, save it as a PDF or take photos of the pages.`);
  return { name: file.name, text: text.trim(), images, unread };
}
