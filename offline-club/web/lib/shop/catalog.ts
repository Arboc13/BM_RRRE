/**
 * The hamster shop catalog as the site knows it. Prices, names and who owns what come from the
 * database (supabase/migrations/20261212000015_hamster_shop.sql); here are only the ids the
 * avatar can draw (sprites in ./art.ts), slot labels and unlock hints.
 */
export const SLOTS = ["fur", "body", "hat", "eyes", "neck", "back", "hand", "ears", "feet"] as const;
export type Slot = (typeof SLOTS)[number];

export const SLOT_LABELS: Record<Slot, string> = {
  fur: "Blană",
  body: "Haine",
  hat: "Pe cap",
  eyes: "Ochelari",
  neck: "La gât",
  back: "Pe spate",
  hand: "În lăbuță",
  ears: "Căști",
  feet: "În picioare",
};

export const ITEM_IDS = [
  "fur-golden",
  "fur-chocolate",
  "fur-snow",
  "fur-grey",
  "fur-honey",
  "fur-lilac",
  "fur-panda",
  "body-hoodie",
  "body-paw-tee",
  "body-raincoat",
  "body-snow-sweater",
  "body-jersey",
  "body-overalls",
  "body-hawaii",
  "body-bathrobe",
  "body-nordic",
  "body-shirt",
  "body-sailor",
  "body-dress",
  "body-tuxedo",
  "body-elf",
  "body-chef",
  "body-bee",
  "hat-beanie",
  "hat-party",
  "hat-flowers",
  "hat-helmet",
  "hat-chef",
  "hat-crown",
  "hat-top",
  "hat-witch",
  "hat-halo",
  "hat-horns",
  "hat-antlers",
  "eyes-sun",
  "eyes-stars",
  "eyes-hearts",
  "eyes-monocle",
  "ears-headphones",
  "neck-scarf",
  "neck-bandana",
  "neck-bow",
  "neck-tie",
  "back-hero-cape",
  "back-purple-cape",
  "back-wizard",
  "back-explorer",
  "back-hiking",
  "hand-candy-cane",
  "hand-lollipop",
  "hand-snow-globe",
  "hand-pumpkin",
  "feet-bunny",
] as const;
export type ItemId = (typeof ITEM_IDS)[number];
export type FurId = Extract<ItemId, `fur-${string}`>;

export const isItemId = (v: string): v is ItemId => (ITEM_IDS as readonly string[]).includes(v);

/** The orange OutThere hamster, free for everyone. */
export const DEFAULT_FUR: FurId = "fur-golden";

export type Unlock = "first_outing" | "met_5" | "weeks_4";

/** Some items are earned offline and never sold. */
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
