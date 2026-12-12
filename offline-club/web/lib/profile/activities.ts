/** Upcoming activities and the "Joi iar?" re-invite card on your own profile. */
import type { ActivityCard, CardParticipant } from "@/lib/activities";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Indexed by Date.getDay() (0 = Sunday). */
const WEEKDAYS = ["Duminică", "Luni", "Marți", "Miercuri", "Joi", "Vineri", "Sâmbătă"];

const startsAt = (a: ActivityCard) => new Date(a.starts_at).getTime();

/** Activities you joined that are still ahead (open or confirmed), soonest first. */
export function upcomingActivities(mine: readonly ActivityCard[], now: Date): ActivityCard[] {
  return mine
    .filter((a) => (a.status === "open" || a.status === "confirmed") && startsAt(a) > now.getTime())
    .sort((a, b) => startsAt(a) - startsAt(b));
}

export interface Reinvite {
  /** "Joi iar?": the weekday of the last verified activity. */
  title: string;
  last: ActivityCard;
  /** The other people who were there. */
  companions: CardParticipant[];
  /** A similar activity with a free seat (same template, else same category), or null. */
  next: ActivityCard | null;
}

/** After a verified activity in the last `maxAgeDays` days, suggests doing it again with the same people. */
export function pickReinvite(
  mine: readonly ActivityCard[],
  candidates: readonly ActivityCard[],
  viewerId: string,
  now: Date,
  maxAgeDays = 14,
): Reinvite | null {
  const since = now.getTime() - maxAgeDays * DAY_MS;
  const last = mine
    .filter((a) => a.status === "verified" && startsAt(a) >= since && startsAt(a) <= now.getTime())
    .filter((a) => a.participants.some((p) => p.id !== viewerId))
    .sort((a, b) => startsAt(b) - startsAt(a))[0];
  if (!last) return null;

  const open = candidates
    .filter(
      (c) =>
        c.id !== last.id &&
        (c.status === "open" || c.status === "confirmed") &&
        startsAt(c) > now.getTime() &&
        !c.i_joined &&
        c.joined_count < c.max_participants,
    )
    .sort((a, b) => startsAt(a) - startsAt(b));
  const next =
    open.find((c) => last.template_key !== null && c.template_key === last.template_key) ??
    open.find((c) => last.category !== null && c.category === last.category) ??
    null;

  return {
    title: `${WEEKDAYS[new Date(last.starts_at).getDay()]} iar?`,
    last,
    companions: last.participants.filter((p) => p.id !== viewerId),
    next,
  };
}
