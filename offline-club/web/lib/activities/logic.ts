import type { ActivityCard } from "./types";

/** Seats left (never negative). */
export function seatsLeft(card: Pick<ActivityCard, "max_participants" | "joined_count">): number {
  return Math.max(0, card.max_participants - card.joined_count);
}

/** People still needed to reach the minimum (0 when reached). */
export function missingForMinimum(card: Pick<ActivityCard, "min_participants" | "joined_count">): number {
  return Math.max(0, card.min_participants - card.joined_count);
}

/** Whether the viewer can join now. */
export function canJoin(card: ActivityCard, now: Date = new Date()): boolean {
  return (
    !card.i_joined &&
    (card.status === "open" || card.status === "confirmed") &&
    seatsLeft(card) > 0 &&
    new Date(card.starts_at).getTime() > now.getTime()
  );
}

/** Whether leaving now counts as a late withdrawal (under 3 h before the start). */
export function isLateWithdrawal(card: Pick<ActivityCard, "cancel_deadline">, now: Date = new Date()): boolean {
  return now.getTime() >= new Date(card.cancel_deadline).getTime();
}

/** "joi, 18:30" in Romanian, local time. */
export function formatStart(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
  const sameDay = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay) return `azi, ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `mâine, ${time}`;
  return `${d.toLocaleDateString("ro-RO", { weekday: "long" })}, ${time}`;
}
