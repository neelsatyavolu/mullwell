// The frog in the well. It reacts to what just happened; it never carries
// information on its own, so it's hidden from screen readers.

export type FrogMood = "calm" | "think" | "happy" | "oops" | "sleepy";

const MOUTH: Record<FrogMood, string> = {
  calm: "M30 46 Q48 57 66 46",
  think: "M38 50 L58 48",
  happy: "M29 43 Q48 68 67 43 Z",
  oops: "M42 51 Q48 45 54 51 Q48 57 42 51 Z",
  sleepy: "M38 49 Q48 54 58 49",
};
/** Where the pupils sit, from the middle of each eye. */
const LOOK: Record<FrogMood, [number, number]> = { calm: [0, 1], think: [2.5, -3], happy: [0, -1], oops: [0, 2.5], sleepy: [0, 1] };

export function Frog({ mood = "calm", size = 96, still = false }: { mood?: FrogMood; size?: number; still?: boolean }) {
  const [dx, dy] = LOOK[mood];
  const filled = mood === "happy" || mood === "oops";
  const motion = still ? "" : mood === "happy" ? " frog-happy" : mood === "oops" ? " frog-oops" : " frog-bob";
  return (
    // Keyed by mood so a hop or a dip plays each time it changes.
    <svg key={mood} className={`frog${motion}`} width={size} height={(size * 70) / 96} viewBox="0 0 96 70" aria-hidden focusable="false">
      <path d="M8 44C8 26 24 17 48 17s40 9 40 27c0 17-17 25-40 25S8 61 8 44Z" fill="var(--frog)" />
      <path d="M20 57c7 7 17 10 28 10s21-3 28-10c-4 9-15 12-28 12s-24-3-28-12Z" fill="var(--frog-deep)" opacity=".45" />
      {[27, 69].map((x) => (
        <g key={x}>
          <circle cx={x} cy="17" r="15" fill="var(--frog)" />
          <circle cx={x} cy="17" r="10" fill="#fff" />
          <circle cx={x + dx} cy={17 + dy} r="5.4" fill="#0b2b3b" />
          <circle cx={x + dx + 1.8} cy={15 + dy} r="1.6" fill="#fff" />
          {mood === "sleepy" ? (
            <path d={`M${x - 11} 18a11 11 0 0 1 22 0Z`} fill="var(--frog-deep)" />
          ) : (
            !still && <circle className="frog-lids" cx={x} cy="17" r="10.6" fill="var(--frog-deep)" style={{ transformOrigin: `${x}px 7px` }} />
          )}
        </g>
      ))}
      <circle cx="18" cy="43" r="4.5" fill="#ff9d88" opacity=".7" />
      <circle cx="78" cy="43" r="4.5" fill="#ff9d88" opacity=".7" />
      <path d={MOUTH[mood]} fill={filled ? "#0b2b3b" : "none"} stroke="#0b2b3b" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
