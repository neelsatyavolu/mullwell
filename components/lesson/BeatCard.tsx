"use client";
import { Icon, type IconName } from "../Icon";
import { Markdown } from "../Markdown";
import { useMermaid } from "../useMermaid";
import type { Beat, BeatKind, TryQuiz } from "@/lib/study/beats";

// One beat of a lesson step, styled by what kind of beat it is. "Take a
// guess" and "Your turn" beats are answered right on the card.

const LOOK: Record<BeatKind, { icon: IconName; label: string; tone: "accent" | "warn" | "try" }> = {
  idea: { icon: "idea", label: "Big idea", tone: "accent" },
  how: { icon: "how", label: "How it works", tone: "accent" },
  example: { icon: "example", label: "Example", tone: "accent" },
  picture: { icon: "picture", label: "Picture it", tone: "accent" },
  diagram: { icon: "diagram", label: "Diagram", tone: "accent" },
  watch: { icon: "watch", label: "Watch out", tone: "warn" },
  recap: { icon: "recap", label: "Recap", tone: "accent" },
  wrong: { icon: "wrong", label: "What went wrong", tone: "warn" },
  try: { icon: "hint", label: "Your turn", tone: "try" },
  text: { icon: "text", label: "", tone: "accent" },
};

function Diagram({ code }: { code: string }) {
  const { svg, failed } = useMermaid(code);
  if (failed) return <p className="muted small">This diagram couldn&apos;t be drawn.</p>;
  if (!svg) return <div className="skeleton" style={{ height: 140 }} />;
  return <div className="mermaid-wrap beat-figure" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** The first pick counts, then every option shows why it's right or wrong. */
function Quiz({ quiz, pick, onPick }: { quiz: TryQuiz; pick: number | null; onPick: (index: number) => void }) {
  const picked = pick === null ? null : quiz.options[pick];
  return (
    <div className="stack">
      <h3 className="question"><Markdown text={quiz.prompt} inline /></h3>
      <div className="choices" role="group" aria-label="Choices">
        {quiz.options.map((o, i) => {
          const state = pick === null ? "" : o.right ? " is-right" : i === pick ? " is-wrong" : "";
          return (
            <button key={i} type="button" className={`choice${state}`} aria-pressed={pick === i} disabled={pick !== null} onClick={() => onPick(i)}>
              <span style={{ flex: 1 }}>
                <Markdown text={o.text} inline />
                {pick !== null && (i === pick || o.right) && o.why && <span className="choice-why"><Markdown text={o.why} inline /></span>}
              </span>
              {state && <span style={{ color: o.right ? "var(--good)" : "var(--bad)", display: "grid" }}><Icon name={o.right ? "check" : "close"} /></span>}
            </button>
          );
        })}
      </div>
      <p className="small muted" role="status">
        {!picked ? "Just for you. This one isn't graded." : picked.right ? "That's it." : <>Not that one. It&apos;s <strong><Markdown text={quiz.options.find((o) => o.right)?.text ?? ""} inline /></strong>. Guessing first still helps it stick.</>}
      </p>
    </div>
  );
}

type Props = { beat: Beat; onCite: (section: number) => void; pick: number | null; onPick: (index: number) => void };

export function BeatCard({ beat, onCite, pick, onPick }: Props) {
  const look = LOOK[beat.kind];
  const label = beat.label || look.label || "Lesson";
  return (
    <div className={`beat beat-${beat.kind} beat-tone-${look.tone}`}>
      <div className="beat-head">
        <span className="beat-icon"><Icon name={look.icon} /></span>
        <span className="beat-label">{label}</span>
      </div>
      {beat.quiz ? (
        <Quiz quiz={beat.quiz} pick={pick} onPick={onPick} />
      ) : beat.kind === "diagram" && beat.mermaid ? (
        <Diagram code={beat.mermaid} />
      ) : (
        <div className="beat-body"><Markdown text={beat.body} onCite={onCite} /></div>
      )}
    </div>
  );
}
