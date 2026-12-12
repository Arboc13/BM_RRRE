/** Time won offline: verified activities, and the phone time they took the place of. */
import { averageGrid, type ScreenTimeRow } from "@/lib/habits";

export interface TimedActivity {
  status: string;
  starts_at: string;
  duration_minutes: number;
}

const HOUR_MS = 60 * 60 * 1000;

/** Minutes spent at verified activities. */
export function verifiedMinutes(activities: readonly TimedActivity[]): number {
  return activities.reduce((sum, a) => (a.status === "verified" ? sum + Math.max(0, a.duration_minutes) : sum), 0);
}

/** Average minutes on the phone per weekday (0 = Monday) and hour, all habit categories together. */
export function hourlyTotals(rows: readonly ScreenTimeRow[], today: string): number[][] {
  const total = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  for (const byDay of averageGrid([...rows], today).values()) {
    for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) total[d][h] += byDay[d][h];
  }
  return total;
}

/**
 * Phone minutes the verified activities replaced: for every hour an activity covers (local
 * time), the usual minutes on the phone in that weekday and hour, pro rata.
 */
export function phoneMinutesReplaced(activities: readonly TimedActivity[], grid: readonly number[][]): number {
  let total = 0;
  for (const a of activities) {
    if (a.status !== "verified") continue;
    const start = new Date(a.starts_at).getTime();
    if (Number.isNaN(start)) continue;
    const end = start + Math.max(0, a.duration_minutes) * 60_000;
    let t = start;
    while (t < end) {
      const at = new Date(t);
      const nextHour = new Date(at.getFullYear(), at.getMonth(), at.getDate(), at.getHours() + 1).getTime();
      const until = Math.min(end, nextHour);
      const weekday = (at.getDay() + 6) % 7;
      total += (grid[weekday]?.[at.getHours()] ?? 0) * ((until - t) / HOUR_MS);
      t = until;
    }
  }
  return Math.round(total);
}
