import { Frog, type FrogMood } from "./Frog";
import { levelPercent } from "@/lib/study/well";

// A well filled to how much the student would likely still know tomorrow
// (lib/study/well.ts). The number is always given in words next to it or in
// the label, never by the water alone.

type Props = {
  /** 0 to 1. */
  level: number;
  mood?: FrogMood;
  size?: "sm" | "lg";
  className?: string;
  children?: React.ReactNode;
};

/** One full wave, twice, so it can slide by half its width and loop. */
const WAVE = "M0 12V6q25-8 50 0t50 0 50 0 50 0V12Z";

export function Well({ level, mood = "calm", size = "lg", className = "", children }: Props) {
  const small = size === "sm";
  // Never so full that the frog leaves the frame, nor so empty that there's no water to float on.
  const top = small ? 0.7 : 0.72;
  const floor = small ? 0.12 : 0.14;
  const shown = floor + Math.min(1, Math.max(0, level)) * (top - floor);
  return (
    <div className={`well ${small ? "well-sm" : ""} ${className}`} role="img" aria-label={`Well ${levelPercent(level)} percent full`} style={{ "--level": shown } as React.CSSProperties}>
      {!small && <div className="well-ticks" />}
      <div className="well-water">
        <svg className="well-wave" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden><path d={WAVE} fill="currentColor" /></svg>
        <div className="well-frog"><Frog mood={mood} size={small ? 32 : 112} still={small} /></div>
        <div className="well-body" />
      </div>
      {children}
    </div>
  );
}
