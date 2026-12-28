import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Mullwell: a tutor that fills the well";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const icon = await readFile(join(process.cwd(), "app/icon.svg"), "base64");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#e3f3f5", color: "#0b2b3b", padding: 80, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 28, width: 640 }}>
          <div style={{ fontSize: 40, fontWeight: 700 }}>Mullwell</div>
          <div style={{ fontSize: 84, lineHeight: 1.02, fontWeight: 700, letterSpacing: "-0.03em" }}>Learn it. Cram it. Keep it.</div>
          <div style={{ fontSize: 32, lineHeight: 1.35, color: "#3d5e6c" }}>A tutor that asks before it tells, and shows you what you really know.</div>
        </div>
        <img src={`data:image/svg+xml;base64,${icon}`} width={320} height={320} alt="" />
      </div>
    ),
    size,
  );
}
