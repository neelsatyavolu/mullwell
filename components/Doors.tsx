import Link from "next/link";
import { Icon, type IconName } from "./Icon";

// The three things Mullwell is for.

const DOORS: { goal: string; icon: IconName; title: string; about: string }[] = [
  { goal: "learn", icon: "idea", title: "Learn something new", about: "A short lesson on any topic, then a round that locks it in." },
  { goal: "cram", icon: "bolt", title: "Cram for a test", about: "A plan for the hours you have, starting with what would cost you most." },
  { goal: "review", icon: "notes", title: "Review my notes", about: "Say what you remember, find the gaps, fix them." },
];

export function Doors({ courseId }: { courseId?: string }) {
  return (
    <div className="doors">
      {DOORS.map((d) => (
        <Link key={d.goal} href={`/new?goal=${d.goal}${courseId ? `&class=${courseId}` : ""}`} className="card card-link door">
          <span className="door-icon"><Icon name={d.icon} size={26} /></span>
          <span className="door-title">{d.title}</span>
          <span className="muted small">{d.about}</span>
        </Link>
      ))}
    </div>
  );
}
