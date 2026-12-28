// Splits written notes at their "## " headings, so each part can be covered
// and recalled before it's read.

export type NoteBlock = { heading: string; body: string };

export function noteBlocks(markdown: string): NoteBlock[] {
  const blocks: NoteBlock[] = [];
  let fenced = false;
  let current: { heading: string; lines: string[] } | null = null;
  const close = () => {
    const body = current?.lines.join("\n").trim();
    if (current && body) blocks.push({ heading: current.heading, body });
  };
  for (const line of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (heading) {
      close();
      current = { heading: heading[1].replace(/[*_`]/g, ""), lines: [] };
    } else current?.lines.push(line);
  }
  close();
  return blocks;
}
