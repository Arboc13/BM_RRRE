/**
 * Points ("bănuți"): earned only from what you do offline, never for opening the app.
 * Awarded in the database (supabase/migrations/20261212000014_points.sql, amounts lowered and
 * met_up + streak_day added in 20261212000027_meetups_streak.sql, OC75); these values and labels
 * must match the latest of them. Model: lib/demo2/hamster.ts (OC29).
 */
export const REWARDS = {
  verified_activity: {
    points: 20,
    label: "Activitate verificată cu codul de 4 cifre",
    note: "maximum 3 pe zi",
  },
  first_meeting: {
    points: 5,
    label: "Ai cunoscut pe cineva nou",
    note: "pentru fiecare om nou cu care ai fost la o activitate verificată",
  },
  impression_received: {
    points: 5,
    label: "Impresie pozitivă primită",
    note: undefined,
  },
  offline_week: {
    points: 10,
    label: "O săptămână cu cel puțin o ieșire",
    note: "o dată pe săptămână",
  },
  screen_time_drop: {
    points: 10,
    label: "Mai puțin timp pe telefon decât săptămâna trecută",
    note: "privat, din datele telefonului",
  },
  // OC75
  met_up: {
    points: 2,
    label: "Te-ai văzut cu cineva la o activitate verificată",
    note: "pentru fiecare om de acolo, și prietenii vechi; maximum 5 oameni pe activitate",
  },
  streak_day: {
    points: 2,
    /** The most one day of the streak pays: +2 on day 1, +4 on day 2, ..., +10 from day 5 on. */
    upTo: 10,
    label: "Zile la rând cu o ieșire",
    note: "+2 în prima zi, +4 în a doua, până la +10 pe zi",
  },
  // OC79, 20261212000028_challenge_points.sql
  challenge_won: {
    points: 5,
    label: "Provocarea „fără telefon” reușită",
    note: "o dată pe zi",
  },
} as const;

export type PointReason = keyof typeof REWARDS;

export const POINT_REASONS = Object.keys(REWARDS) as PointReason[];

export const isPointReason = (v: string): v is PointReason => v in REWARDS;

/** A row of public.point_events (only your own are readable). */
export interface PointEvent {
  id: string;
  /** A PointReason; kept as string so rows added by later migrations still load. */
  reason: string;
  amount: number;
  /**
   * Activity id, the other person's id, "<activity>:<user>" (impressions, met_up), an ISO week
   * ("2026-W50") or a day ("2026-12-13", streak_day).
   */
  ref: string;
  activity_id: string | null;
  created_at: string;
}
