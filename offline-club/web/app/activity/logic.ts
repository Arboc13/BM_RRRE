/**
 * Pure helpers for the activity pages: countdowns, the meeting-code window, seat bar math and
 * splitting "my activities" into upcoming and past. No React, no Supabase.
 */
import type { ActivityCard, ActivityStatus } from "@/lib/activities";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** The code exchange opens 30 min before the start and closes 24 h after it. */
export const CODE_OPENS_BEFORE_MS = 30 * MINUTE;
export const CODE_CLOSES_AFTER_MS = 24 * HOUR;

function ms(iso: string): number {
  return new Date(iso).getTime();
}

/** When the activity ends (start + duration). */
export function activityEnd(card: Pick<ActivityCard, "starts_at" | "duration_minutes">): Date {
  return new Date(ms(card.starts_at) + card.duration_minutes * MINUTE);
}

/**
 * "2 z 3 h", "3 h 05 min", "12 min", "sub un minut". Negative or zero durations give "acum".
 */
export function formatCountdown(diffMs: number): string {
  if (diffMs <= 0) return "acum";
  const totalMin = Math.floor(diffMs / MINUTE);
  if (totalMin < 1) return "sub un minut";
  const days = Math.floor(totalMin / (24 * 60));
  const hours = Math.floor((totalMin % (24 * 60)) / 60);
  const minutes = totalMin % 60;
  if (days > 0) return hours > 0 ? `${days} z ${hours} h` : `${days} z`;
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, "0")} min`;
  return `${minutes} min`;
}

export type CodeWindow =
  | { state: "before"; opensAt: Date }
  | { state: "open"; closesAt: Date }
  | { state: "closed" };

/** Where we are relative to the meeting-code window. */
export function codeWindow(card: Pick<ActivityCard, "starts_at">, now: Date): CodeWindow {
  const start = ms(card.starts_at);
  const opens = start - CODE_OPENS_BEFORE_MS;
  const closes = start + CODE_CLOSES_AFTER_MS;
  const t = now.getTime();
  if (t < opens) return { state: "before", opensAt: new Date(opens) };
  if (t < closes) return { state: "open", closesAt: new Date(closes) };
  return { state: "closed" };
}

/** Whether the viewer should see the code exchange right now. */
export function canExchangeCodes(
  card: Pick<ActivityCard, "starts_at" | "status" | "i_joined">,
  now: Date,
): boolean {
  return (
    card.i_joined &&
    (card.status === "confirmed" || card.status === "verified") &&
    codeWindow(card, now).state === "open"
  );
}

/** Only digits, at most 4 ("12 34" -> "1234"). */
export function normalizeCode(input: string): string {
  return input.replace(/\D/g, "").slice(0, 4);
}

export function isCompleteCode(code: string): boolean {
  return /^\d{4}$/.test(code);
}

export interface SeatBar {
  /** Width of the filled part, 0–100. */
  joinedPct: number;
  /** Position of the minimum marker, 0–100. */
  minPct: number;
  minReached: boolean;
  full: boolean;
}

/** Seat bar geometry; safe for bad inputs (max 0, joined over max). */
export function seatBar(joined: number, min: number, max: number): SeatBar {
  const cap = Math.max(1, max);
  const clampPct = (n: number) => Math.min(100, Math.max(0, (n / cap) * 100));
  return {
    joinedPct: clampPct(joined),
    minPct: clampPct(min),
    minReached: joined >= min,
    full: joined >= max,
  };
}

/** Upcoming = not finished yet (a cancelled one stays until its start), soonest first. Past = newest first. */
export function splitMyActivities(cards: ActivityCard[], now: Date): { upcoming: ActivityCard[]; past: ActivityCard[] } {
  const upcoming: ActivityCard[] = [];
  const past: ActivityCard[] = [];
  for (const c of cards) {
    const finished = activityEnd(c).getTime() <= now.getTime();
    const cancelledStarted = c.status === "cancelled" && ms(c.starts_at) <= now.getTime();
    if (finished || cancelledStarted) past.push(c);
    else upcoming.push(c);
  }
  upcoming.sort((a, b) => ms(a.starts_at) - ms(b.starts_at));
  past.sort((a, b) => ms(b.starts_at) - ms(a.starts_at));
  return { upcoming, past };
}

/** The phase that drives the main countdown line on a card or the detail page. */
export type Phase =
  | { kind: "gathering"; deadline: Date }
  | { kind: "waiting"; startsAt: Date }
  | { kind: "now"; endsAt: Date }
  | { kind: "ended" }
  | { kind: "cancelled" };

export function activityPhase(
  card: Pick<ActivityCard, "status" | "starts_at" | "duration_minutes" | "cancel_deadline">,
  now: Date,
): Phase {
  if (card.status === "cancelled") return { kind: "cancelled" };
  const t = now.getTime();
  const start = ms(card.starts_at);
  const end = activityEnd(card).getTime();
  if (t >= end) return { kind: "ended" };
  if (t >= start) return { kind: "now", endsAt: new Date(end) };
  if (card.status === "open" && t < ms(card.cancel_deadline)) return { kind: "gathering", deadline: new Date(ms(card.cancel_deadline)) };
  return { kind: "waiting", startsAt: new Date(start) };
}

/** One Romanian sentence for the phase ("Începe în 2 h 10 min"). */
export function phaseLine(phase: Phase, now: Date): string {
  switch (phase.kind) {
    case "gathering":
      return `Se confirmă sau se anulează în ${formatCountdown(phase.deadline.getTime() - now.getTime())}`;
    case "waiting":
      return `Începe în ${formatCountdown(phase.startsAt.getTime() - now.getTime())}`;
    case "now":
      return `Are loc acum, se termină în ${formatCountdown(phase.endsAt.getTime() - now.getTime())}`;
    case "ended":
      return "S-a încheiat";
    case "cancelled":
      return "Anulată";
  }
}

/** Tailwind classes per status badge. */
export const STATUS_STYLES: Record<ActivityStatus, string> = {
  open: "bg-amber-100 text-amber-900",
  confirmed: "bg-green-100 text-green-800",
  verified: "bg-emerald-600 text-white",
  cancelled: "bg-stone-200 text-stone-600",
};

/** Google Maps link for a place; null without coordinates. */
export function mapsUrl(lat: number | null, lng: number | null): string | null {
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

/** Duration "1 h 30 min" / "45 min" / "2 h". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Message for "Trimite unui prieten unde sunt". */
export function shareMessage(card: Pick<ActivityCard, "title" | "place_name" | "place_address">, when: string, maps: string | null): string {
  const where = card.place_name ? ` la ${card.place_name}${card.place_address ? ` (${card.place_address})` : ""}` : "";
  const link = maps ? ` ${maps}` : "";
  return `Sunt la „${card.title}”${where}, ${when}. Îți trimit ca să știi unde sunt. (Offline Club)${link}`;
}
