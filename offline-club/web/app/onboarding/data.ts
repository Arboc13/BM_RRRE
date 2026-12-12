/**
 * Supabase reads/writes for onboarding. Uses the browser client: RLS allows
 * select/insert/update of your own profiles row and insert/delete of your own
 * user_hobbies rows (see supabase/migrations/20261212000003_rls.sql), and
 * select/insert/update of your own onboarding_answers row (20261212000008), so no
 * service-role route is needed. Protected columns are never sent.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { isHabitCategory, MAX_ACTIVITY_HOURS, parseTimeWindows, type MaxActivityHour } from "./questionnaire";
import {
  isProfileComplete,
  toAnswersRow,
  toProfileRow,
  type Gender,
  type OnboardingInput,
  type SocialStyle,
} from "./validate";

export interface Hobby {
  id: string;
  slug: string;
  name_ro: string;
}

interface OwnProfile {
  display_name: string;
  birth_date: string | null;
  gender: Gender | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  social_style: SocialStyle;
  same_gender_only: boolean;
  share_habits: boolean;
  max_activity_hour: number | null;
}

interface OwnAnswers {
  categories: string[] | null;
  time_windows: unknown;
  want_less: string[] | null;
}

export interface OnboardingData {
  hobbies: Hobby[];
  /** Form values prefilled from the saved profile (or defaults). */
  initial: OnboardingInput;
  complete: boolean;
}

export async function loadOnboarding(
  supabase: SupabaseClient,
  userId: string,
  fallbackName: string,
): Promise<OnboardingData> {
  const [hobbiesRes, profileRes, mineRes, answersRes] = await Promise.all([
    supabase.from("hobbies").select("id, slug, name_ro").order("name_ro"),
    supabase
      .from("profiles")
      .select(
        "display_name, birth_date, gender, city, lat, lng, social_style, same_gender_only, share_habits, max_activity_hour",
      )
      .eq("id", userId)
      .maybeSingle<OwnProfile>(),
    supabase.from("user_hobbies").select("hobby_id").eq("user_id", userId),
    supabase
      .from("onboarding_answers")
      .select("categories, time_windows, want_less")
      .eq("user_id", userId)
      .maybeSingle<OwnAnswers>(),
  ]);
  if (hobbiesRes.error) throw hobbiesRes.error;
  if (profileRes.error) throw profileRes.error;
  if (mineRes.error) throw mineRes.error;
  if (answersRes.error) throw answersRes.error;

  const p = profileRes.data;
  const hobbyIds = (mineRes.data ?? []).map((r: { hobby_id: string }) => r.hobby_id);
  const profileComplete = isProfileComplete(p, hobbyIds.length);
  const a = answersRes.data;
  const categories = (a?.categories ?? []).filter(isHabitCategory);
  // Profiles from before the questionnaire existed go through the form once more.
  const complete = profileComplete && categories.length > 0;
  const maxHour = MAX_ACTIVITY_HOURS.find((h) => h === p?.max_activity_hour) ?? 22;

  return {
    hobbies: (hobbiesRes.data ?? []) as Hobby[],
    complete,
    initial: {
      displayName: p?.display_name ?? fallbackName,
      birthDate: p?.birth_date ?? "",
      gender: p?.gender ?? "",
      city: p?.city ?? "",
      lat: p?.lat ?? null,
      lng: p?.lng ?? null,
      socialStyle: p?.social_style ?? "middle",
      hobbyIds,
      sameGenderOnly: p?.same_gender_only ?? false,
      shareHabits: p?.share_habits ?? false,
      // Consent is not stored; a complete profile means it was already given.
      gdprConsent: profileComplete,
      maxActivityHour: maxHour as MaxActivityHour,
      categories,
      timeWindows: parseTimeWindows(a?.time_windows).filter((w) => categories.includes(w.category)),
      wantLess: (a?.want_less ?? []).filter(isHabitCategory).filter((c) => categories.includes(c)),
    },
  };
}

/** Upserts the own profile row and questionnaire answers, then makes user_hobbies match the selection. */
export async function saveOnboarding(supabase: SupabaseClient, userId: string, input: OnboardingInput): Promise<void> {
  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(toProfileRow(userId, input), { onConflict: "id" });
  if (profileError) throw profileError;

  const { error: answersError } = await supabase
    .from("onboarding_answers")
    .upsert(toAnswersRow(userId, input, new Date().toISOString()), { onConflict: "user_id" });
  if (answersError) throw answersError;

  // Add first, then remove the rest, so a failure never leaves the user with zero hobbies.
  const rows = input.hobbyIds.map((hobby_id) => ({ user_id: userId, hobby_id }));
  const { error: insertError } = await supabase
    .from("user_hobbies")
    .upsert(rows, { onConflict: "user_id,hobby_id", ignoreDuplicates: true });
  if (insertError) throw insertError;

  const { error: deleteError } = await supabase
    .from("user_hobbies")
    .delete()
    .eq("user_id", userId)
    .not("hobby_id", "in", `(${input.hobbyIds.join(",")})`);
  if (deleteError) throw deleteError;
}
