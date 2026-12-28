"use client";
import { MathText } from "@/components/MathText";
import { useState } from "react";
import { Drill } from "../Drill";
import { Well } from "../Well";
import { whenLabel } from "@/lib/client/dates";
import { levelOf } from "@/lib/client/derived";
import { useLibrary } from "@/lib/client/store";
import { cramTimeline } from "@/lib/study/cram";
import { drillProgress, stillShaky, type Drill as DrillState } from "@/lib/study/drill";
import type { ExamItem } from "@/lib/study/exam";
import { levelPercent } from "@/lib/study/well";

// One cram session: a timed drill, then what's locked in, what's still shaky
// and when to come back.

type Props = { items: ExamItem[]; minutes: number; setIds: string[]; testAt: number; onCite: (setId: string, section: number) => void; onAgain: (items: ExamItem[]) => void; onClose: () => void };

export function CramSession({ items, minutes, setIds, testAt, onCite, onAgain, onClose }: Props) {
  const { library } = useLibrary();
  const [startedAt] = useState(() => Date.now());
  const [before] = useState(() => levelOf(library, setIds));
  const [end, setEnd] = useState<{ drill: DrillState; at: number } | null>(null);
  if (!end) return <Drill items={items} target={2} mode="cram" endsAt={Math.min(testAt, startedAt + minutes * 60_000)} onCite={onCite} onFinish={(drill) => (setEnd({ drill, at: Date.now() }), window.scrollTo({ top: 0 }))} />;

  const { done, total } = drillProgress(end.drill);
  const shaky = stillShaky(end.drill).flatMap((id) => items.find((i) => i.id === id) ?? []);
  const level = levelOf(library, setIds);
  const later = cramTimeline(end.at, testAt).find((b) => b.at > end.at);
  return (
    <div className="card stack fade-in">
      <div className="finish">
        <Well level={level} mood={done * 2 >= total ? "happy" : "calm"} className="finish-well" />
        <div className="finish-copy">
          <h2 className="step-title num">{done} of {total} locked in</h2>
          <p className="num" style={{ fontWeight: 600 }}>{levelPercent(before) === levelPercent(level) ? `Your well is ${levelPercent(level)}% full.` : `Your well went from ${levelPercent(before)}% to ${levelPercent(level)}%.`}</p>
          <p className="muted">{later ? `Take a real break. Coming back ${whenLabel(later.at, end.at).replace(/^T/, "t")} will do more than carrying on now.` : "That's as much as fits. Read the last look, then go and do it."}</p>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={onClose}>Back to my plan</button>
            {shaky.length > 0 && <button type="button" className="btn" onClick={() => onAgain(shaky)}>Keep at the shaky ones</button>}
          </div>
        </div>
      </div>
      {shaky.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <h3 className="heading">Still shaky</h3>
          {shaky.slice(0, 6).map((i) => (
            <div key={i.id} className="inset">
              <p style={{ fontWeight: 600 }}><MathText text={i.prompt} /></p>
              <p className="muted"><MathText text={i.answer} /></p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
