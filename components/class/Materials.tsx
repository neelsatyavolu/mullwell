"use client";
import { useState } from "react";
import { Attach, NOTHING, type Brought } from "../Attach";
import { Icon } from "../Icon";
import { SetRow } from "../Library";
import { hasEnough, MIN_MATERIAL } from "../MaterialInput";
import { setStats } from "@/lib/client/derived";
import { useLibrary } from "@/lib/client/store";
import type { StudySet } from "@/lib/study/types";

// The material for a unit, an assignment or a test, and the two ways to get
// more: bring your own, or have Mullwell write it.

type Write = { title: string; about: string; label: string; onWrite: () => void };
type FillProps = {
  onBring: (b: Brought) => void;
  bringLabel?: string;
  write?: Write | null;
  /** The most text it can take, when there is some already. */
  limit?: number;
  /** Whether this is the page's one next thing. */
  primary?: boolean;
};

export function Fill({ onBring, bringLabel = "Add it", write, primary, limit }: FillProps) {
  const [brought, setBrought] = useState<Brought>(NOTHING);
  const enough = hasEnough(brought);
  const started = Boolean(brought.text || brought.images.length || brought.busy);
  return (
    <div className={`card${write ? " fill" : " stack"}`}>
      <div>
        <h3 className="heading">Add your own</h3>
        <Attach label="Your material" placeholder="Paste notes, a reading or a study guide here." rows={3} limit={limit} onChange={setBrought} />
        {started && !brought.busy && !brought.tooLong && !enough && <p className="small muted">A bit more, please: at least {MIN_MATERIAL} characters gives Mullwell something to ask about.</p>}
        <button type="button" className={`btn${primary && enough ? " btn-primary" : ""}`} disabled={!enough} onClick={() => onBring(brought)}>{brought.busy ? "Reading your files…" : bringLabel}</button>
      </div>
      {write && (
        <div className="fill-write">
          <h3 className="heading">{write.title}</h3>
          <p className="muted">{write.about}</p>
          <button type="button" className={`btn${primary && !started ? " btn-primary" : ""}`} onClick={write.onWrite}><Icon name="spark" size={18} />{write.label}</button>
        </div>
      )}
    </div>
  );
}

type Props = FillProps & { sets: StudySet[]; heading?: string };

/** The sets here, with the way to add more folded away once there are some. */
export function Materials({ sets, heading = "Material", primary, ...fill }: Props) {
  const { library } = useLibrary();
  const [adding, setAdding] = useState(false);
  const open = adding || !sets.length;
  return (
    <section className="stack">
      <div className="spread">
        <h2 className="label">{heading}</h2>
        {sets.length > 0 && <button type="button" className="btn btn-sm" aria-expanded={adding} onClick={() => setAdding((a) => !a)}>{adding ? "Close" : <><Icon name="plus" size={17} />Add material</>}</button>}
      </div>
      {open && <Fill {...fill} primary={primary && !sets.length} onBring={(b) => (setAdding(false), fill.onBring(b))} />}
      {sets.length > 0 && <div className="grid">{sets.map((s) => <SetRow key={s.id} set={s} stats={setStats(library, s.id)} />)}</div>}
    </section>
  );
}
