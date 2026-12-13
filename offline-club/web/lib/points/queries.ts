import type { SupabaseClient } from "@supabase/supabase-js";
import { metUpPerson, streakLengths, type PointsContext } from "./logic";
import type { PointEvent } from "./rewards";

export interface PointsData extends PointsContext {
  /** Newest first. */
  events: PointEvent[];
}

/**
 * The signed-in user's points. Asks the database to check the finished weeks of phone data
 * first (refresh_my_points); every other reward is already written by triggers as it happens.
 */
export async function loadPoints(supabase: SupabaseClient): Promise<PointsData> {
  // A failed refresh only delays the screen-time reward; the history still loads.
  await supabase.rpc("refresh_my_points");

  const { data, error } = await supabase
    .from("point_events")
    .select("id, reason, amount, ref, activity_id, created_at")
    .order("created_at", { ascending: false })
    .order("id");
  if (error) throw error;
  const events = (data ?? []) as PointEvent[];

  const activityIds = [...new Set(events.flatMap((e) => (e.activity_id ? [e.activity_id] : [])))];
  const personIds = [
    ...new Set(
      events.flatMap((e) => {
        if (e.reason === "first_meeting") return [e.ref];
        const person = e.reason === "met_up" ? metUpPerson(e.ref) : undefined;
        return person ? [person] : [];
      }),
    ),
  ];
  const itemIds = [...new Set(events.filter((e) => e.reason === "shop_purchase").map((e) => e.ref))];
  const [activities, people, shopItems] = await Promise.all([
    activityIds.length
      ? supabase.from("activities").select("id, title").in("id", activityIds)
      : Promise.resolve({ data: [] }),
    personIds.length
      ? supabase.from("public_profiles").select("id, display_name").in("id", personIds)
      : Promise.resolve({ data: [] }),
    itemIds.length
      ? supabase.from("hamster_items").select("id, name").in("id", itemIds)
      : Promise.resolve({ data: [] }),
  ]);

  const titles: Record<string, string> = {};
  for (const a of (activities.data ?? []) as { id: string; title: string }[]) titles[a.id] = a.title;
  const names: Record<string, string> = {};
  for (const p of (people.data ?? []) as { id: string; display_name: string }[]) names[p.id] = p.display_name;

  const items: Record<string, string> = {};
  for (const i of (shopItems.data ?? []) as { id: string; name: string }[]) items[i.id] = i.name;

  const streaks = streakLengths(events.filter((e) => e.reason === "streak_day").map((e) => e.ref));

  return { events, titles, names, items, streaks };
}
