import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, Gabarito } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import "./styles/study.css";
import "./styles/well.css";
import "./styles/class.css";
import { DialogHost } from "@/components/Dialog";
import { TopBar } from "@/components/TopBar";

const ui = Gabarito({ subsets: ["latin"], variable: "--font-ui" });
const read = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--font-read", style: ["normal", "italic"] });
const mono = Atkinson_Hyperlegible_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  metadataBase: new URL("https://mullwell.xanom.co"),
  title: "Mullwell",
  description: "A tutor for whatever you are studying: learn a topic, cram for a test or review your notes, with questions checked against your own material. Runs on your ChatGPT or Grok subscription.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e3f3f5" },
    { media: "(prefers-color-scheme: dark)", color: "#07202c" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${ui.variable} ${read.variable} ${mono.variable}`}>
      <body>
        <TopBar />
        {children}
        <DialogHost />
      </body>
    </html>
  );
}
