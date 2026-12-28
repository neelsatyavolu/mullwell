"use client";
import { useState } from "react";
import { createSet, isUsable, MaterialInput, type Material } from "../MaterialInput";
import { ClassPicker, type Place } from "./ClassPicker";
import type { Pace } from "@/lib/study/types";

// Learn something: the topic (or material), how long there is, and what the
// student already knows, which the lesson builds on and corrects.

const PACES: { id: Pace; label: string; about: string }[] = [
  { id: "quick", label: "Quick", about: "2 to 4 steps, just the core. Around 10 minutes." },
  { id: "full", label: "Properly", about: "3 to 7 steps, with more examples. Around 25 minutes." },
];

export function NewLearn({ place: from, onReady }: { place: Place; onReady: (setId: string) => void }) {
  const [material, setMaterial] = useState<Material | null>(null);
  const [pace, setPace] = useState<Pace>("quick");
  const [prior, setPrior] = useState("");
  const [place, setPlace] = useState(from);
  return (
    <form
      className="stack"
      style={{ gap: 24 }}
      onSubmit={(e) => {
        e.preventDefault();
        if (isUsable(material)) onReady(createSet(material, place.courseId || null, { unitId: place.unitId || undefined, goal: "learn", pace, prior }));
      }}
    >
      <h1 className="display">What do you want to learn?</h1>
      <div className="card stack" style={{ gap: 24 }}>
        <MaterialInput sources={["topic", "notes", "lecture"]} level="intro" onChange={setMaterial} />
        <fieldset className="stack" style={{ border: "none", padding: 0, margin: 0, gap: 8 }}>
          <legend className="heading" style={{ fontSize: 16, padding: 0, marginBottom: 8 }}>How long have you got?</legend>
          <div className="pair">
            {PACES.map((p) => (
              <label key={p.id} className="choice">
                <input type="radio" name="pace" checked={pace === p.id} onChange={() => setPace(p.id)} />
                <span><strong>{p.label}</strong><span className="choice-why">{p.about}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">
          <span>What do you already know about it? (optional)</span>
          <textarea className="textarea" rows={2} style={{ minHeight: 76 }} maxLength={2000} value={prior} onChange={(e) => setPrior(e.target.value)} placeholder="Anything at all, even if you're not sure it's right. The lesson starts from here." />
        </label>
        <ClassPicker value={place} onChange={setPlace} />
        <div><button className="btn btn-primary btn-lg" disabled={!isUsable(material)}>Teach me</button></div>
      </div>
    </form>
  );
}
