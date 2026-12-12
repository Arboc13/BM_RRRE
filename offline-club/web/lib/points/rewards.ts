/**
 * Points ("bănuți"): earned only from what you do offline, never for opening the app.
 * Awarded in the database (supabase/migrations/20261212000014_points.sql); these values and
 * labels must match it. Model: lib/demo2/hamster.ts (OC29).
 */
export const REWARDS = {
  verified_activity: {
    points: 30,
    label: "Activitate verificată cu codul de 4 cifre",
    note: "maximum 3 pe zi",
  },
  first_meeting: {
    points: 10,
    label: "Ai cunoscut pe cineva nou",
    note: "pentru fiecare om nou cu care ai fost la o activitate verificată",
  },
  impression_received: {
    points: 10,
    label: "Impresie pozitivă primită",
    note: undefined,
  },
  offline_week: {
    points: 20,
    label: "O săptămână cu cel puțin o ieșire",
    note: "o dată pe săptămână",
  },
  screen_time_drop: {
    points: 15,
    label: "Mai puțin timp pe telefon decât săptămâna trecută",
    note: "privat, din datele telefonului",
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
  /** Activity id, the other person's id, "<activity>:<from user>" or an ISO week ("2026-W50"). */
  ref: string;
  activity_id: string | null;
  created_at: string;
}
