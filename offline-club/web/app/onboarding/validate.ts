/**
 * Pure onboarding validation. No React, no Supabase: easy to unit-test.
 * Messages are Romanian because they are shown directly in the UI.
 */
import { HABIT_CATEGORY_LABELS, type HabitCategory } from "@/lib/habits";
import {
  DAILY_GOAL_MAX,
  DAILY_GOAL_MIN,
  DAILY_GOAL_STEP,
  isMaxActivityHour,
  isTargetApp,
  type FreeWindow,
  type MaxActivityHour,
  type TargetAppId,
  type TimeWindow,
} from "./questionnaire";

/** "X" = "Prefer să nu spun". */
export type Gender = "M" | "F" | "X";
export type SocialStyle = "introvert" | "middle" | "extrovert";

export interface OnboardingInput {
  /** Shown to other users (saved as display_name too). */
  firstName: string;
  /** Private. */
  lastName: string;
  /** Unique handle; normalized with normalizeUsername before validating and saving. */
  username: string;
  /** Private; normalized with normalizePhone before validating and saving. */
  phone: string;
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
  /** Apps the user wants to use less; categories and wantLess follow them (toggleApp). */
  targetApps: TargetAppId[];
  /** Daily phone-time goal in minutes, multiple of 15, 15..720. */
  dailyGoalMinutes: number | null;
  /** When the user is free for activities. */
  freeWindows: FreeWindow[];
}

export type OnboardingField =
  | "firstName"
  | "lastName"
  | "username"
  | "phone"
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
  | "maxActivityHour"
  | "targetApps"
  | "dailyGoalMinutes"
  | "freeWindows";

export type OnboardingErrors = Partial<Record<OnboardingField, string>>;

export const MIN_AGE = 18;
export const MAX_FIRST_NAME = 40;
export const MAX_LAST_NAME = 60;
export const MAX_CITY = 80;
/** Same rule as the profiles.username check. */
export const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;
/** E.164, same rule as the profiles.phone check. */
export const PHONE_PATTERN = /^\+[1-9][0-9]{7,14}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Best effort E.164: drops spaces, dashes, dots and parentheses; "07xxxxxxxx" (Romanian
 * mobile) becomes "+407xxxxxxxx" and a "00" prefix becomes "+". Validate the result with PHONE_PATTERN.
 */
export function normalizePhone(raw: string): string {
  const s = raw.replace(/[\s\-.()]/g, "");
  if (/^07\d{8}$/.test(s)) return `+4${s}`;
  if (s.startsWith("00")) return `+${s.slice(2)}`;
  return s;
}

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

  const firstName = input.firstName.trim();
  if (!firstName) errors.firstName = "Scrie-ți prenumele.";
  else if (firstName.length > MAX_FIRST_NAME) {
    errors.firstName = `Prenumele poate avea cel mult ${MAX_FIRST_NAME} de caractere.`;
  }

  const lastName = input.lastName.trim();
  if (!lastName) errors.lastName = "Scrie-ți numele de familie.";
  else if (lastName.length > MAX_LAST_NAME) {
    errors.lastName = `Numele de familie poate avea cel mult ${MAX_LAST_NAME} de caractere.`;
  }

  const username = normalizeUsername(input.username);
  if (!username) errors.username = "Alege un nume de utilizator.";
  else if (!USERNAME_PATTERN.test(username)) {
    errors.username = "Numele de utilizator are 3–20 caractere: litere mici, cifre, punct sau _.";
  }

  if (!input.phone.trim()) errors.phone = "Scrie-ți numărul de telefon.";
  else if (!PHONE_PATTERN.test(normalizePhone(input.phone))) {
    errors.phone = "Numărul de telefon nu e valid. Exemplu: 0712 345 678.";
  }

  if (!input.birthDate) errors.birthDate = "Alege data nașterii.";
  else {
    const age = ageOn(input.birthDate, today);
    if (age === null || age > 120) errors.birthDate = "Data nașterii nu e validă.";
    else if (age < MIN_AGE) errors.birthDate = "Trebuie să ai cel puțin 18 ani ca să folosești OutThere.";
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

  if (!isMaxActivityHour(input.maxActivityHour)) {
    errors.maxActivityHour = "Alege până la ce oră poți ieși.";
  }

  if (input.targetApps.length === 0) errors.targetApps = "Alege cel puțin o aplicație.";
  else if (!input.targetApps.every(isTargetApp)) errors.targetApps = "Aplicațiile alese nu sunt valide.";

  const goal = input.dailyGoalMinutes;
  if (goal === null) errors.dailyGoalMinutes = "Alege cât timp pe zi vrei să stai pe telefon.";
  else if (!Number.isInteger(goal) || goal < DAILY_GOAL_MIN || goal > DAILY_GOAL_MAX || goal % DAILY_GOAL_STEP !== 0) {
    errors.dailyGoalMinutes = "Alege un obiectiv între 15 minute și 12 ore, din 15 în 15 minute.";
  }

  const freeError = validateFreeWindows(input.freeWindows);
  if (freeError) errors.freeWindows = freeError;

  if (input.categories.length === 0) errors.categories = "Alege cel puțin o categorie.";
  const windowError = validateWindows(input.categories, input.timeWindows);
  if (windowError) errors.timeWindows = windowError;
  if (input.wantLess.some((c) => !input.categories.includes(c))) {
    errors.wantLess = "Poți alege doar dintre categoriile de mai sus.";
  }

  return errors;
}

/** Whole hours, start before end, end by midnight, at least one day, days 1..7. */
function windowProblem(w: FreeWindow): "hours" | "noDays" | "badDays" | null {
  const hoursOk =
    Number.isInteger(w.fromHour) && Number.isInteger(w.toHour) && w.fromHour >= 0 && w.toHour <= 24 && w.fromHour < w.toHour;
  if (!hoursOk) return "hours";
  if (w.days.length === 0) return "noDays";
  if (!w.days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) return "badDays";
  return null;
}

/** Every chosen category needs one valid window. */
function validateWindows(categories: HabitCategory[], windows: TimeWindow[]): string | undefined {
  for (const category of categories) {
    const label = HABIT_CATEGORY_LABELS[category];
    const w = windows.find((x) => x.category === category);
    if (!w) return `Spune-ne când stai pe ${label}.`;
    const problem = windowProblem(w);
    if (problem === "hours") return `Intervalul pentru ${label} nu e valid: ora de început trebuie să fie înainte de ora de sfârșit.`;
    if (problem === "noDays") return `Alege cel puțin o zi pentru ${label}.`;
    if (problem === "badDays") return `Zilele pentru ${label} nu sunt valide.`;
  }
  return undefined;
}

/** At least one free window, each valid. */
function validateFreeWindows(windows: FreeWindow[]): string | undefined {
  if (windows.length === 0) return "Spune-ne când ești liber.";
  for (const w of windows) {
    const problem = windowProblem(w);
    if (problem === "hours") return "Un interval liber nu e valid: ora de început trebuie să fie înainte de ora de sfârșit.";
    if (problem === "noDays") return "Alege cel puțin o zi pentru fiecare interval liber.";
    if (problem === "badDays") return "Zilele unui interval liber nu sunt valide.";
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
  first_name: string;
  last_name: string;
  username: string;
  phone: string;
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
    // Other users see only the first name; last name, username and phone stay private.
    display_name: input.firstName.trim(),
    first_name: input.firstName.trim(),
    last_name: input.lastName.trim(),
    username: normalizeUsername(input.username),
    phone: normalizePhone(input.phone),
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
  target_apps: TargetAppId[];
  daily_goal_minutes: number | null;
  free_windows: { from_hour: number; to_hour: number; days: number[] }[];
  updated_at: string;
}

const sortedDays = (days: number[]) => [...new Set(days)].sort((a, b) => a - b);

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
        days: sortedDays(w.days),
      })),
    want_less: input.wantLess.filter((c) => input.categories.includes(c)),
    target_apps: [...new Set(input.targetApps)],
    daily_goal_minutes: input.dailyGoalMinutes,
    free_windows: input.freeWindows.map((w) => ({ from_hour: w.fromHour, to_hour: w.toHour, days: sortedDays(w.days) })),
    updated_at: now,
  };
}

/** A profile counts as complete when everything the feed needs, plus first name and username, is filled in. */
export function isProfileComplete(
  profile: {
    birth_date: string | null;
    gender: string | null;
    city: string | null;
    first_name: string | null;
    username: string | null;
  } | null,
  hobbyCount: number,
): boolean {
  return Boolean(
    profile && profile.birth_date && profile.gender && profile.city && profile.first_name && profile.username && hobbyCount > 0,
  );
}
