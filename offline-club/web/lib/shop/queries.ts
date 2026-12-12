import type { SupabaseClient } from "@supabase/supabase-js";
import { SLOTS, isItemId, type Look, type ShopItem, type Slot } from "./catalog";
import { lookFromOutfits } from "./logic";

/** Error from buying or wearing, with a message that can be shown as is (Romanian, from the database). */
export class ShopError extends Error {}

function shopError(error: { message?: string; code?: string }): ShopError {
  return new ShopError(error.code === "P0001" && error.message ? error.message : "Nu am reușit. Încearcă din nou.");
}

export interface ShopData {
  items: ShopItem[];
  balance: number;
}

/** The catalog with what you own and wear, and your balance. */
export async function loadShop(supabase: SupabaseClient): Promise<ShopData> {
  // Same as on the profile: the screen-time weeks are checked before the balance is read.
  await supabase.rpc("refresh_my_points");
  const [shop, points] = await Promise.all([
    supabase.from("hamster_shop").select("id, slot, name, price, unlock, sort, owned, worn").order("sort"),
    supabase.from("point_events").select("amount"),
  ]);
  if (shop.error) throw shop.error;
  if (points.error) throw points.error;
  const items = ((shop.data ?? []) as ShopItem[]).filter(
    (i) => isItemId(i.id) && (SLOTS as readonly string[]).includes(i.slot),
  );
  const balance = ((points.data ?? []) as { amount: number }[]).reduce((s, r) => s + r.amount, 0);
  return { items, balance };
}

/** Buys an item and puts it on. Returns the new balance. */
export async function buyItem(supabase: SupabaseClient, id: string): Promise<number> {
  const { data, error } = await supabase.rpc("buy_hamster_item", { p_item: id });
  if (error) throw shopError(error);
  return data as number;
}

/** Puts an owned item on, or takes the slot off with null. */
export async function setItem(supabase: SupabaseClient, slot: Slot, id: string | null): Promise<void> {
  const { error } = await supabase.rpc("set_hamster_item", { p_slot: slot, p_item: id });
  if (error) throw shopError(error);
}

/** What someone's hamster wears (yours or another person's; hidden if one of you blocked the other). */
export async function loadLook(supabase: SupabaseClient, userId: string): Promise<Look> {
  const { data, error } = await supabase.from("hamster_outfits").select("slot, item_id").eq("user_id", userId);
  if (error) throw error;
  return lookFromOutfits((data ?? []) as { slot: string; item_id: string }[]);
}
