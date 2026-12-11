/**
 * Supabase reads/writes for onboarding. Uses the browser client: RLS allows
 * select/insert/update of your own profiles row and insert/delete of your own
 * user_hobbies rows (see supabase/migrations/20261212000003_rls.sql), so no
 * service-role route is needed. Protected columns are never sent.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { isProfileComplete, toProfileRow, type OnboardingInput, type SocialStyle } from "./validate";

export interface Hobby {
  id: string;
  slug: string;
  name_ro: string;
}

interface OwnProfile {
  display_name: string;
  birth_date: string | null;
  gender: "M" | "F" | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  social_style: SocialStyle;
  same_gender_only: boolean;
  share_habits: boolean;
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
  const [hobbiesRes, profileRes, mineRes] = await Promise.all([
    supabase.from("hobbies").select("id, slug, name_ro").order("name_ro"),
    supabase
      .from("profiles")
      .select("display_name, birth_date, gender, city, lat, lng, social_style, same_gender_only, share_habits")
      .eq("id", userId)
      .maybeSingle<OwnProfile>(),
    supabase.from("user_hobbies").select("hobby_id").eq("user_id", userId),
  ]);
  if (hobbiesRes.error) throw hobbiesRes.error;
  if (profileRes.error) throw profileRes.error;
  if (mineRes.error) throw mineRes.error;

  const p = profileRes.data;
  const hobbyIds = (mineRes.data ?? []).map((r: { hobby_id: string }) => r.hobby_id);
  const complete = isProfileComplete(p, hobbyIds.length);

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
      gdprConsent: complete,
    },
  };
}

/** Upserts the own profile row, then makes user_hobbies match the selection. */
export async function saveOnboarding(supabase: SupabaseClient, userId: string, input: OnboardingInput): Promise<void> {
  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(toProfileRow(userId, input), { onConflict: "id" });
  if (profileError) throw profileError;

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
