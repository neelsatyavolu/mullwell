// Dates as the browser's date inputs use them, in local time.

/** YYYY-MM-DD, `days` from today. */
export function dayPlus(days: number, now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "Now", "Today 6:30 PM", "Tomorrow 8:00 AM" or "Thu 9:00 AM". */
export function whenLabel(at: number, now: number): string {
  if (at <= now + 60_000) return "Now";
  const day = (t: number) => new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate()).getTime();
  const days = Math.round((day(at) - day(now)) / 86_400_000);
  const time = new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const name = days === 0 ? "Today" : days === 1 ? "Tomorrow" : new Date(at).toLocaleDateString(undefined, { weekday: "short" });
  return `${name} ${time}`;
}

/** Time left as "3 days", "14 h 20 min" or "25 min". */
export function timeLeft(ms: number): string {
  const min = Math.max(0, Math.floor(ms / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  return `${Math.floor(h / 24)} days`;
}
