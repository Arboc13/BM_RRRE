/**
 * The hamster shop catalog as the site knows it. Prices, names and who owns what come from the
 * database (supabase/migrations/20261212000015_hamster_shop.sql); here are only the ids the
 * avatar can draw (app/magazin/HamsterAvatar.tsx), slot labels, fur colours and unlock hints.
 */
export const SLOTS = ["fur", "hat", "eyes", "ears", "neck", "badge"] as const;
export type Slot = (typeof SLOTS)[number];

export const SLOT_LABELS: Record<Slot, string> = {
  fur: "Blană",
  hat: "Pe cap",
  eyes: "Ochelari",
  ears: "Căști",
  neck: "La gât",
  badge: "Insigne",
};

export const ITEM_IDS = [
  "fur-golden",
  "fur-chocolate",
  "fur-snow",
  "fur-grey",
  "hat-beanie",
  "hat-sun",
  "hat-flowers",
  "eyes-round",
  "eyes-sun",
  "ears-headphones",
  "neck-scarf",
  "neck-bow",
  "badge-first",
  "badge-friends",
  "badge-weeks",
] as const;
export type ItemId = (typeof ITEM_IDS)[number];
export type FurId = Extract<ItemId, `fur-${string}`>;

export const isItemId = (v: string): v is ItemId => (ITEM_IDS as readonly string[]).includes(v);

/** Golden is the OutThere hamster's own colour (--color-fur). */
export const FUR_COLORS: Record<FurId, string> = {
  "fur-golden": "#fda245",
  "fur-chocolate": "#a0673f",
  "fur-snow": "#f7f1e6",
  "fur-grey": "#b4aca4",
};

export const DEFAULT_FUR: FurId = "fur-golden";

export type Unlock = "first_outing" | "met_5" | "weeks_4";

/** Badges are earned offline and never sold. */
export const UNLOCK_HINTS: Record<Unlock, string> = {
  first_outing: "După prima activitate verificată",
  met_5: "După ce cunoști 5 oameni noi",
  weeks_4: "După 4 săptămâni cu cel puțin o ieșire",
};

/** A row of the hamster_shop view: the catalog as the signed-in user sees it. */
export interface ShopItem {
  id: string;
  slot: Slot;
  name: string;
  price: number;
  unlock: Unlock | null;
  sort: number;
  owned: boolean;
  worn: boolean;
}

/** What a hamster wears: one item id per slot. */
export type Look = Partial<Record<Slot, ItemId>>;
