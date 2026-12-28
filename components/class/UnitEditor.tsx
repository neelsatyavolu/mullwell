"use client";
import { useState } from "react";
import { Icon } from "../Icon";
import { newId } from "@/lib/study/ids";
import type { Unit } from "@/lib/study/types";

// Naming, ordering, adding and removing a class's units.

const MAX_UNITS = 60;
const MAX_NAME = 160;

/** One unit per line, so a syllabus list can be pasted whole. */
export const unitsFrom = (text: string): Unit[] =>
  text.split("\n").map((l) => l.replace(/^\s*[-*•]\s*/, "").trim().slice(0, MAX_NAME)).filter(Boolean).map((name) => ({ id: newId("u"), name }));

export function UnitEditor({ units, onChange }: { units: Unit[]; onChange: (units: Unit[]) => void }) {
  const [adding, setAdding] = useState("");
  const add = () => {
    onChange([...units, ...unitsFrom(adding)].slice(0, MAX_UNITS));
    setAdding("");
  };
  const move = (i: number, by: number) => {
    const next = units.filter((_, x) => x !== i);
    onChange([...next.slice(0, i + by), units[i], ...next.slice(i + by)]);
  };
  return (
    <div className="stack" style={{ gap: 8 }}>
      {units.map((u, i) => (
        <div key={u.id} className="unit-edit">
          <input className="input" aria-label={`Unit ${i + 1} name`} defaultValue={u.name} maxLength={MAX_NAME}
            onBlur={(e) => {
              const name = e.target.value.trim();
              if (!name) e.target.value = u.name;
              else if (name !== u.name) onChange(units.map((x) => (x.id === u.id ? { ...x, name } : x)));
            }} />
          <button type="button" className="icon-btn" aria-label={`Move ${u.name} up`} disabled={i === 0} onClick={() => move(i, -1)}><span style={{ display: "grid", transform: "rotate(-90deg)" }}><Icon name="arrowRight" size={18} /></span></button>
          <button type="button" className="icon-btn" aria-label={`Move ${u.name} down`} disabled={i === units.length - 1} onClick={() => move(i, 1)}><span style={{ display: "grid", transform: "rotate(90deg)" }}><Icon name="arrowRight" size={18} /></span></button>
          <button type="button" className="icon-btn" aria-label={`Remove ${u.name}`} onClick={() => onChange(units.filter((x) => x.id !== u.id))}><Icon name="close" size={18} /></button>
        </div>
      ))}
      {units.length < MAX_UNITS && (
        <div className="stack" style={{ gap: 8 }}>
          <textarea className="textarea" rows={adding.includes("\n") ? 5 : 1} style={{ minHeight: 0 }} aria-label="Add units" placeholder="Unit 1: Forces" value={adding} onChange={(e) => setAdding(e.target.value)} />
          <div className="row"><button type="button" className="btn btn-sm" disabled={!adding.trim()} onClick={add}><Icon name="plus" size={17} />Add {unitsFrom(adding).length > 1 ? `${unitsFrom(adding).length} units` : "unit"}</button><span className="small muted">Paste a list to add several, one per line.</span></div>
        </div>
      )}
    </div>
  );
}
