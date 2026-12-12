/**
 * Pure onboarding validation. No React, no Supabase: easy to unit-test.
 * Messages are Romanian because they are shown directly in the UI.
 */
import { HABIT_CATEGORY_LABELS, type HabitCategory } from "@/lib/habits";
import { MAX_ACTIVITY_HOURS, type MaxActivityHour, type TimeWindow } from "./questionnaire";

/** "X" = "Prefer să nu spun". */
export type Gender = "M" | "F" | "X";
export type SocialStyle = "introvert" | "middle" | "extrovert";

export interface OnboardingInput {
  displayName: string;
  /** ISO date "YYYY-MM-DD" from <input type="date">, or "" when empty. */
  birthDate: string;
  gender: Gender | "";
  city: string;
  lat: number | null;
  lng: number | null;
  socialStyle: SocialStyle;
  hobbyIds: string[];
  sameGenderOnly: boolean;
  shareHabits: boolean;
  gdprConsent: boolean;
  /** Latest hour the user can be at an activity (profiles.max_activity_hour). */
  maxActivityHour: MaxActivityHour;
  /** Initial questionnaire (onboarding_answers). */
  categories: HabitCategory[];
  timeWindows: TimeWindow[];
  wantLess: HabitCategory[];
}

export type OnboardingField =
  | "displayName"
  | "birthDate"
  | "gender"
  | "city"
  | "location"
  | "socialStyle"
  | "hobbyIds"
  | "gdprConsent"
  | "categories"
  | "timeWindows"
  | "wantLess"
  | "maxActivityHour";

export type OnboardingErrors = Partial<Record<OnboardingField, string>>;

export const MIN_AGE = 18;
export const MAX_DISPLAY_NAME = 60;
export const MAX_CITY = 80;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Formats a Date as local "YYYY-MM-DD". */
export function toIsoDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * Full years between an ISO birth date and an ISO "today".
 * Returns null for malformed or impossible dates (e.g. 2001-02-30).
 */
export function ageOn(birthDate: string, today: string): number | null {
  const b = ISO_DATE.exec(birthDate);
  const t = ISO_DATE.exec(today);
  if (!b || !t) return null;
  const [by, bm, bd] = [Number(b[1]), Number(b[2]), Number(b[3])];
  const [ty, tm, td] = [Number(t[1]), Number(t[2]), Number(t[3])];
  const check = new Date(Date.UTC(by, bm - 1, bd));
  if (check.getUTCFullYear() !== by || check.getUTCMonth() !== bm - 1 || check.getUTCDate() !== bd) {
    return null;
  }
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age;
}

/** Latest birth date that is still 18+ on `today` (for the date input's max). */
export function maxBirthDate(today: string): string {
  const t = ISO_DATE.exec(today);
  if (!t) return today;
  return `${Number(t[1]) - MIN_AGE}-${t[2]}-${t[3]}`;
}

/** Validates the onboarding form. `today` is ISO "YYYY-MM-DD" (injected for tests). */
export function validateOnboarding(input: OnboardingInput, today: string): OnboardingErrors {
  const errors: OnboardingErrors = {};

  const name = input.displayName.trim();
  if (!name) errors.displayName = "Scrie cum vrei să te vadă ceilalți.";
  else if (name.length > MAX_DISPLAY_NAME) {
    errors.displayName = `Numele poate avea cel mult ${MAX_DISPLAY_NAME} de caractere.`;
  }

  if (!input.birthDate) errors.birthDate = "Alege data nașterii.";
  else {
    const age = ageOn(input.birthDate, today);
    if (age === null || age > 120) errors.birthDate = "Data nașterii nu e validă.";
    else if (age < MIN_AGE) errors.birthDate = "Trebuie să ai cel puțin 18 ani ca să folosești Offline Club.";
  }

  if (input.gender !== "M" && input.gender !== "F" && input.gender !== "X") errors.gender = "Alege o variantă.";

  const city = input.city.trim();
  if (!city) errors.city = "Scrie orașul în care locuiești.";
  else if (city.length > MAX_CITY) errors.city = `Orașul poate avea cel mult ${MAX_CITY} de caractere.`;

  const hasLat = input.lat !== null;
  const hasLng = input.lng !== null;
  if (hasLat !== hasLng) errors.location = "Locația e incompletă. Încearcă din nou.";
  else if (hasLat && hasLng) {
    const lat = input.lat as number;
    const lng = input.lng as number;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      errors.location = "Locația nu e validă. Încearcă din nou.";
    }
  }

  if (!["introvert", "middle", "extrovert"].includes(input.socialStyle)) {
    errors.socialStyle = "Alege stilul social.";
  }

  if (input.hobbyIds.length === 0) errors.hobbyIds = "Alege cel puțin un hobby.";

  if (!input.gdprConsent) {
    errors.gdprConsent = "Ai nevoie de acord ca să continui.";
  }

  if (!MAX_ACTIVITY_HOURS.includes(input.maxActivityHour)) {
    errors.maxActivityHour = "Alege până la ce oră poți ieși.";
  }

  if (input.categories.length === 0) errors.categories = "Alege cel puțin o categorie.";
  const windowError = validateWindows(input.categories, input.timeWindows);
  if (windowError) errors.timeWindows = windowError;
  if (input.wantLess.some((c) => !input.categories.includes(c))) {
    errors.wantLess = "Poți alege doar dintre categoriile de mai sus.";
  }

  return errors;
}

/** Every chosen category needs one window: whole hours, start before end, end by midnight, at least one day. */
function validateWindows(categories: HabitCategory[], windows: TimeWindow[]): string | undefined {
  for (const category of categories) {
    const label = HABIT_CATEGORY_LABELS[category];
    const w = windows.find((x) => x.category === category);
    if (!w) return `Spune-ne când stai pe ${label}.`;
    const hoursOk =
      Number.isInteger(w.fromHour) && Number.isInteger(w.toHour) && w.fromHour >= 0 && w.toHour <= 24 && w.fromHour < w.toHour;
    if (!hoursOk) return `Intervalul pentru ${label} nu e valid: ora de început trebuie să fie înainte de ora de sfârșit.`;
    if (w.days.length === 0) return `Alege cel puțin o zi pentru ${label}.`;
    if (!w.days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) return `Zilele pentru ${label} nu sunt valide.`;
  }
  return undefined;
}

export function hasErrors(errors: OnboardingErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Rounds coordinates to ~1 km so we only keep an approximate location. */
export function approximate(coord: number): number {
  return Math.round(coord * 100) / 100;
}

/** Row written to public.profiles (own row; protected columns are left out). */
export interface ProfileRow {
  id: string;
  display_name: string;
  birth_date: string;
  gender: Gender;
  city: string;
  lat: number | null;
  lng: number | null;
  social_style: SocialStyle;
  same_gender_only: boolean;
  share_habits: boolean;
  max_activity_hour: MaxActivityHour;
}

/** Maps a validated form to the profiles row. Call only when validation passed. */
export function toProfileRow(userId: string, input: OnboardingInput): ProfileRow {
  return {
    id: userId,
    display_name: input.displayName.trim(),
    birth_date: input.birthDate,
    gender: input.gender as Gender,
    city: input.city.trim(),
    lat: input.lat === null ? null : approximate(input.lat),
    lng: input.lng === null ? null : approximate(input.lng),
    social_style: input.socialStyle,
    // "Same gender only" means nothing when the gender is not given.
    same_gender_only: input.gender === "X" ? false : input.sameGenderOnly,
    share_habits: input.shareHabits,
    max_activity_hour: input.maxActivityHour,
  };
}

/** Row upserted into public.onboarding_answers (own row). */
export interface AnswersRow {
  user_id: string;
  categories: HabitCategory[];
  time_windows: { category: HabitCategory; from_hour: number; to_hour: number; days: number[] }[];
  want_less: HabitCategory[];
  updated_at: string;
}

/** Maps a validated questionnaire to the onboarding_answers row; windows of unchosen categories are dropped. */
export function toAnswersRow(userId: string, input: OnboardingInput, now: string): AnswersRow {
  return {
    user_id: userId,
    categories: [...input.categories],
    time_windows: input.timeWindows
      .filter((w) => input.categories.includes(w.category))
      .map((w) => ({
        category: w.category,
        from_hour: w.fromHour,
        to_hour: w.toHour,
        days: [...new Set(w.days)].sort((a, b) => a - b),
      })),
    want_less: input.wantLess.filter((c) => input.categories.includes(c)),
    updated_at: now,
  };
}

/** A profile counts as complete when everything the feed needs is filled in. */
export function isProfileComplete(
  profile: { birth_date: string | null; gender: string | null; city: string | null } | null,
  hobbyCount: number,
): boolean {
  return Boolean(profile && profile.birth_date && profile.gender && profile.city && hobbyCount > 0);
}
