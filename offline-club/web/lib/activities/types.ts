import type { HabitCategory } from "../habits";

/** Status of a generated activity (migration 0008). */
export type ActivityStatus = "open" | "confirmed" | "verified" | "cancelled";
export type ActivityFormatDb = "one_on_one" | "group";
export type TrustLevel = "new" | "verified" | "trusted" | "core";

export interface CardParticipant {
  id: string;
  display_name: string;
  trust_level: TrustLevel;
}

/** One row of the `activity_cards` view: everything a card or detail page needs. */
export interface ActivityCard {
  id: string;
  title: string;
  template_key: string | null;
  category: HabitCategory | null;
  format: ActivityFormatDb;
  status: ActivityStatus;
  starts_at: string;
  duration_minutes: number;
  cancel_deadline: string;
  min_participants: number;
  max_participants: number;
  women_only: boolean;
  place_id: string | null;
  place_name: string | null;
  place_kind: string | null;
  place_neighborhood: string | null;
  place_address: string | null;
  place_lat: number | null;
  place_lng: number | null;
  place_is_partner: boolean | null;
  joined_count: number;
  i_joined: boolean;
  participants: CardParticipant[];
}

/** Why an activity is suggested (`activity_suggestions.reason`). All fields optional. */
export interface SuggestionReason {
  /** Habit the activity replaces, e.g. "games". */
  habit?: HabitCategory;
  /** Average minutes per day on that habit in the window. */
  habit_minutes?: number;
  /** Habit window, e.g. 18 and 20. */
  from_hour?: number;
  to_hour?: number;
  /** Distance to the place in km. */
  km?: number;
  /** Free text, already in Romanian. */
  note?: string;
}

/** A daily suggestion with its activity card. */
export interface Suggestion {
  rank: number;
  reason: SuggestionReason;
  card: ActivityCard;
}

export const TRUST_LABELS: Record<TrustLevel, string> = {
  new: "Nou",
  verified: "Verificat",
  trusted: "De încredere",
  core: "Membru de bază",
};

export const STATUS_LABELS: Record<ActivityStatus, string> = {
  open: "Se adună oameni",
  confirmed: "Confirmată",
  verified: "A avut loc",
  cancelled: "Anulată",
};
