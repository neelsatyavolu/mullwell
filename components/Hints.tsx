"use client";
import { MathText } from "@/components/MathText";
import { useImperativeHandle, useRef, useState } from "react";
import { Icon } from "./Icon";
import { nextHint } from "@/lib/client/grading";
import { maxHints } from "@/lib/study/hints";
import type { Item } from "@/lib/study/types";

// The hint ladder under a question: each press gives a slightly stronger
// nudge. Using one is fine, but the question then comes back soon.

export type HintsHandle = { ask: () => void };

type Props = { item: Item; /** What the student has answered so far. */ attempt: string; hints: string[]; onHint: (hint: string) => void; disabled: boolean; ref?: React.Ref<HintsHandle> };

export function Hints({ item, attempt, hints, onHint, disabled, ref }: Props) {
  const [busy, setBusy] = useState(false);
  // Set at once so a double press can't ask twice.
  const asking = useRef(false);
  const left = maxHints(item) - hints.length;

  async function ask() {
    if (asking.current || disabled || left <= 0) return;
    asking.current = true;
    setBusy(true);
    const hint = await nextHint(item, attempt, hints);
    asking.current = false;
    setBusy(false);
    onHint(hint);
  }
  useImperativeHandle(ref, () => ({ ask: () => void ask() }));

  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="stack" style={{ gap: 8 }} aria-live="polite">
        {hints.map((h, i) => (
          <div key={i} className="hint fade-in"><span className="hint-icon"><Icon name="idea" /></span><p><MathText text={h} /></p></div>
        ))}
      </div>
      {!disabled && (
        <div className="row">
          {left > 0 && (
            <button type="button" className="btn btn-ghost btn-sm" style={{ paddingLeft: 8 }} disabled={busy} onClick={() => void ask()}>
              <Icon name="idea" size={18} /> {busy ? "Thinking of a hint…" : hints.length ? "Another hint" : "Give me a hint"}
            </button>
          )}
          {hints.length > 0 && <span className="small muted">With a hint, this one comes back sooner.</span>}
        </div>
      )}
    </div>
  );
}
