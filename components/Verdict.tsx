"use client";
import { MathText } from "@/components/MathText";
import { Icon, type IconName } from "./Icon";
import type { Item, Verdict } from "@/lib/study/types";

// How an answer went, and the passage that settles it.

export const VERDICT_TEXT: Record<Verdict, string> = { right: "Right", partly: "Partly right", wrong: "Not quite" };
const VERDICT_ICON: Record<Verdict, IconName> = { right: "check", partly: "partly", wrong: "close" };

export function VerdictStrip({ verdict, children }: { verdict: Verdict; children?: React.ReactNode }) {
  return (
    <div className={`verdict verdict-${verdict} fade-in`} role="status">
      <span className="verdict-icon"><Icon name={VERDICT_ICON[verdict]} size={18} /></span>
      <div className="stack" style={{ gap: 4, minWidth: 0 }}>
        <strong>{VERDICT_TEXT[verdict]}</strong>
        {children}
      </div>
    </div>
  );
}

export function SourceQuote({ item, label, onCite }: { item: Item; label: string; onCite?: (section: number) => void }) {
  return (
    <blockquote className="quote">
      <span className="quote-label">
        {onCite ? (
          <button type="button" className="cite" onClick={() => onCite(item.section)}>§{item.section}</button>
        ) : (
          <span className="cite">§{item.section}</span>
        )}{" "}
        {label}
      </span>
      “<MathText text={item.quote} />”
    </blockquote>
  );
}
