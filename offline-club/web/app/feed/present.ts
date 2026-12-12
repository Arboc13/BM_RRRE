import {
  STATUS_LABELS,
  TRUST_LABELS,
  missingForMinimum,
  seatsLeft,
  type ActivityCard,
  type ActivityStatus,
  type CardParticipant,
  type SuggestionReason,
  type TrustLevel,
} from "@/lib/activities";
import { HABIT_CATEGORY_LABELS, formatMinutes } from "@/lib/habits";

/* Pure presentation logic for the feed (no React), covered by present.test.ts. */

const pad = (n: number) => String(n).padStart(2, "0");

/** "jocuri", "social media" (lower case, for the middle of a sentence). */
export function habitLabel(reason: SuggestionReason): string | null {
  const label = reason.habit ? HABIT_CATEGORY_LABELS[reason.habit] : undefined;
  return label ? label.toLowerCase() : null;
}

/** "18:00–20:00", or null when the reason has no window. */
export function habitWindow(reason: SuggestionReason): string | null {
  if (reason.from_hour == null || reason.to_hour == null) return null;
  return `${pad(reason.from_hour)}:00–${pad(reason.to_hour % 24)}:00`;
}

/** "În loc de 1 h 20 min de jocuri pe telefon", or null without a habit. */
export function insteadOfText(reason: SuggestionReason): string | null {
  const habit = habitLabel(reason);
  if (!habit) return null;
  const minutes = reason.habit_minutes && reason.habit_minutes > 0 ? `${formatMinutes(reason.habit_minutes)} de ` : "";
  return `În loc de ${minutes}${habit} pe telefon`;
}

/** "3 din 6 locuri ocupate". */
export function seatsText(card: Pick<ActivityCard, "joined_count" | "max_participants">): string {
  return `${card.joined_count} din ${card.max_participants} locuri ocupate`;
}

/** What is still needed: "Mai lipsesc 2 pentru minim", "Mai lipsește 1 pentru minim", or a full/OK line. */
export function missingText(card: Pick<ActivityCard, "joined_count" | "max_participants" | "min_participants">): string {
  const missing = missingForMinimum(card);
  if (missing === 1) return "Mai lipsește 1 pentru minim";
  if (missing > 1) return `Mai lipsesc ${missing} pentru minim`;
  if (seatsLeft(card) === 0) return "Toate locurile sunt ocupate";
  const left = seatsLeft(card);
  return left === 1 ? "Minim atins · mai e 1 loc liber" : `Minim atins · mai sunt ${left} locuri libere`;
}

/** "1,2 km" / "800 m". */
export function formatKm(km: number): string {
  if (km < 1) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m`;
  return `${(Math.round(km * 10) / 10).toString().replace(".", ",")} km`;
}

/** Bullet lines for "De ce ți-o propunem". Always at least one line. */
export function whyLines(reason: SuggestionReason, card: ActivityCard): string[] {
  const lines: string[] = [];
  const habit = habitLabel(reason);
  const window = habitWindow(reason);
  if (habit && window) {
    const avg = reason.habit_minutes ? `, în medie ${formatMinutes(reason.habit_minutes)} pe zi` : "";
    lines.push(`De obicei stai pe ${habit} între ${window.replace("–", " și ")}${avg}. Activitatea e exact atunci.`);
  } else if (habit) {
    lines.push(`Înlocuiește timpul petrecut pe ${habit}.`);
  }
  if (reason.km != null) lines.push(`E la ${formatKm(reason.km)} de tine.`);
  if (card.place_is_partner) lines.push("Locul e partener OutThere.");
  if (missingForMinimum(card) === 1) lines.push("Mai lipsește un singur om ca să se confirme.");
  if (reason.note) lines.push(reason.note);
  if (lines.length === 0) lines.push("Se potrivește cu programul și interesele tale.");
  return lines;
}

/** Card after the viewer joins, before the server answers. */
export function optimisticJoin(card: ActivityCard): ActivityCard {
  const joined = card.joined_count + 1;
  const status: ActivityStatus = card.status === "open" && joined >= card.min_participants ? "confirmed" : card.status;
  return { ...card, i_joined: true, joined_count: joined, status };
}

/** Participants grouped by trust level, highest level first. Only labels, never scores. */
export function trustGroups(participants: CardParticipant[]): { level: TrustLevel; label: string; count: number }[] {
  const order: TrustLevel[] = ["core", "trusted", "verified", "new"];
  return order
    .map((level) => ({ level, label: TRUST_LABELS[level], count: participants.filter((p) => p.trust_level === level).length }))
    .filter((g) => g.count > 0);
}

export const STATUS_BADGE: Record<ActivityStatus, string> = {
  open: "bg-amber-100 text-amber-900",
  confirmed: "bg-green-100 text-green-800",
  verified: "bg-sky-100 text-sky-800",
  cancelled: "bg-stone-200 text-stone-600",
};

export function statusLabel(status: ActivityStatus): string {
  return STATUS_LABELS[status];
}

/** "Activitatea 2 din 5: Seară de board games" for the screen-reader live region. */
export function slideAnnouncement(index: number, count: number, title: string): string {
  return `Activitatea ${index + 1} din ${count}: ${title}`;
}

/** Clamps a slide index into [0, count - 1] (0 when empty). */
export function clampIndex(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, index));
}
