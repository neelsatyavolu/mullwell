"use client";
import { useState } from "react";
import { Icon } from "../Icon";
import { updateAssignment } from "@/lib/client/store";
import { newId } from "@/lib/study/ids";
import type { Assignment } from "@/lib/study/types";

/** What to do, in order, to tick off. */
export function Steps({ assignment: a }: { assignment: Assignment }) {
  const [adding, setAdding] = useState("");
  return (
    <div className="card stack">
      {a.steps.length > 0 && (
        <ul className="steps">
          {a.steps.map((s) => (
            <li key={s.id}>
              <label className={s.done ? "is-done" : undefined}>
                <input type="checkbox" checked={Boolean(s.done)} onChange={(e) => {
                  const done = e.target.checked ? (true as const) : undefined;
                  updateAssignment(a.id, (x) => ({ ...x, steps: x.steps.map((y) => (y.id === s.id ? { ...y, done } : y)) }));
                }} />
                <span>{s.text}</span>
              </label>
              <button type="button" className="icon-btn" style={{ marginTop: 6 }} aria-label={`Remove step: ${s.text}`} onClick={() => updateAssignment(a.id, (x) => ({ ...x, steps: x.steps.filter((y) => y.id !== s.id) }))}><Icon name="close" size={18} /></button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="row"
        style={{ flexWrap: "nowrap" }}
        onSubmit={(e) => {
          e.preventDefault();
          const text = adding.trim();
          if (!text) return;
          updateAssignment(a.id, (x) => ({ ...x, steps: [...x.steps, { id: newId("p"), text, mine: true }] }));
          setAdding("");
        }}
      >
        <input className="input" aria-label="Add a step" placeholder="Add a step" maxLength={240} value={adding} onChange={(e) => setAdding(e.target.value)} />
        <button className="btn" disabled={!adding.trim()}>Add</button>
      </form>
    </div>
  );
}
