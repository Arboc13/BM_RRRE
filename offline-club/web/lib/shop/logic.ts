/** Pure helpers for the shop page and the hamster on profiles. The database decides; this only shows. */
import { DEFAULT_FUR, SLOTS, SLOT_LABELS, UNLOCK_HINTS, isItemId, type Look, type ShopItem, type Slot } from "./catalog";

const isSlot = (v: string): v is Slot => (SLOTS as readonly string[]).includes(v);

/** The look from the shop rows that are worn. */
export function lookFromItems(items: readonly ShopItem[]): Look {
  return lookFromOutfits(items.filter((i) => i.worn).map((i) => ({ slot: i.slot, item_id: i.id })));
}

/** The look from hamster_outfits rows; golden fur when none is set. Rows it cannot draw are skipped. */
export function lookFromOutfits(rows: readonly { slot: string; item_id: string }[]): Look {
  const look: Look = { fur: DEFAULT_FUR };
  for (const r of rows) {
    if (isSlot(r.slot) && isItemId(r.item_id) && r.item_id.startsWith(`${r.slot}-`)) look[r.slot] = r.item_id;
  }
  return look;
}

/** The look with one item tried on. */
export function previewLook(look: Look, item: Pick<ShopItem, "id" | "slot">): Look {
  return isItemId(item.id) ? { ...look, [item.slot]: item.id } : look;
}

export type ItemAction =
  | { kind: "worn"; canTakeOff: boolean }
  | { kind: "wear" }
  | { kind: "buy"; affordable: boolean; missing: number }
  | { kind: "locked"; hint: string };

/** What the item's button does for someone with this balance. */
export function itemAction(item: ShopItem, balance: number): ItemAction {
  if (item.owned && item.worn) return { kind: "worn", canTakeOff: item.slot !== "fur" };
  if (item.owned) return { kind: "wear" };
  if (item.unlock) return { kind: "locked", hint: UNLOCK_HINTS[item.unlock] };
  const missing = Math.max(0, item.price - balance);
  return { kind: "buy", affordable: missing === 0, missing };
}

/** After a purchase the item is owned and worn (as buy_hamster_item does). */
export function applyPurchase(items: readonly ShopItem[], id: string): ShopItem[] {
  const bought = items.find((i) => i.id === id);
  if (!bought) return [...items];
  return applyWear(
    items.map((i) => (i.id === id ? { ...i, owned: true } : i)),
    bought.slot,
    id,
  );
}

/** After set_hamster_item: one item worn per slot; taking off the fur brings back the golden one. */
export function applyWear(items: readonly ShopItem[], slot: Slot, id: string | null): ShopItem[] {
  const wornId = id ?? (slot === "fur" ? DEFAULT_FUR : null);
  return items.map((i) => (i.slot === slot ? { ...i, worn: i.id === wornId } : i));
}

export interface SlotGroup {
  slot: Slot;
  label: string;
  items: ShopItem[];
}

/** Items grouped in slot order, each group sorted; empty slots are left out. */
export function groupBySlot(items: readonly ShopItem[]): SlotGroup[] {
  return SLOTS.map((slot) => ({
    slot,
    label: SLOT_LABELS[slot],
    items: items.filter((i) => i.slot === slot).sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id)),
  })).filter((g) => g.items.length > 0);
}
