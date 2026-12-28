import { expect, it } from "vitest";
import { noteBlocks } from "./noteblocks";

it("splits notes at their headings, skipping the title, empty parts and code", () => {
  const md = "# Title\nintro\n\n## Big **picture**\nOne. [§1]\n\n### Detail\nTwo.\n\n## Empty\n\n## Code\n```\n## not a heading\n```\n";
  expect(noteBlocks(md)).toEqual([
    { heading: "Big picture", body: "One. [§1]\n\n### Detail\nTwo." },
    { heading: "Code", body: "```\n## not a heading\n```" },
  ]);
  expect(noteBlocks("just text")).toEqual([]);
});
