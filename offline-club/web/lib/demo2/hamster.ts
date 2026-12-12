/**
 * The hamster: grows only from what you do offline. Nothing is earned for time spent in the app,
 * and items are cosmetic only (no real money).
 */
export type Slot = 'fur' | 'hat' | 'eyes' | 'ears' | 'neck' | 'badge';

export interface HamsterItem {
  id: string;
  name: string;
  slot: Slot;
  price: number;
  /** Shown instead of a price when the item is earned, not bought. */
  unlockHint?: string;
}

export const FUR_COLORS: Record<string, string> = {
  'fur-golden': '#e8a85c',
  'fur-chocolate': '#9a6240',
  'fur-snow': '#f4efe8',
  'fur-grey': '#a8a29e',
};

export const ITEMS: HamsterItem[] = [
  { id: 'fur-golden', name: 'Blană aurie', slot: 'fur', price: 0 },
  { id: 'fur-chocolate', name: 'Blană ciocolatie', slot: 'fur', price: 40 },
  { id: 'fur-snow', name: 'Blană albă', slot: 'fur', price: 40 },
  { id: 'fur-grey', name: 'Blană gri', slot: 'fur', price: 40 },
  { id: 'hat-beanie', name: 'Căciulă', slot: 'hat', price: 60 },
  { id: 'hat-sun', name: 'Pălărie de soare', slot: 'hat', price: 80 },
  { id: 'hat-flowers', name: 'Coroniță de flori', slot: 'hat', price: 70 },
  { id: 'eyes-round', name: 'Ochelari rotunzi', slot: 'eyes', price: 50 },
  { id: 'eyes-sun', name: 'Ochelari de soare', slot: 'eyes', price: 70 },
  { id: 'ears-headphones', name: 'Căști (le scoate la karaoke)', slot: 'ears', price: 90 },
  { id: 'neck-scarf', name: 'Eșarfă', slot: 'neck', price: 40 },
  { id: 'neck-bow', name: 'Papion', slot: 'neck', price: 50 },
  { id: 'badge-runner', name: 'Medalie de alergător', slot: 'badge', price: 0, unlockHint: 'După 3 alergări verificate' },
];

export const itemById = (id: string) => ITEMS.find((i) => i.id === id);

/** Coins per offline action. There is deliberately no reward for opening the app. */
export const REWARDS = {
  verifiedActivity: { coins: 30, label: 'Activitate verificată cu codul de 4 cifre' },
  firstMeeting: { coins: 10, label: 'Ai cunoscut pe cineva nou' },
  impressionReceived: { coins: 10, label: 'Impresie pozitivă primită' },
  offlineWeek: { coins: 20, label: 'O săptămână cu cel puțin o ieșire (streak)' },
  screenTimeDrop: { coins: 15, label: 'Screen time mai mic decât săptămâna trecută (privat)' },
} as const;

export type RewardKey = keyof typeof REWARDS;

export interface Wallet {
  coins: number;
  owned: string[];
  equipped: Partial<Record<Slot, string>>;
  streakWeeks: number;
  verifiedRuns: number;
}

export const START_WALLET: Wallet = {
  coins: 120,
  owned: ['fur-golden'],
  equipped: { fur: 'fur-golden' },
  streakWeeks: 3,
  verifiedRuns: 2,
};

export function award(w: Wallet, key: RewardKey): Wallet {
  return { ...w, coins: w.coins + REWARDS[key].coins };
}

export function isUnlocked(w: Wallet, item: HamsterItem): boolean {
  if (item.id === 'badge-runner') return w.verifiedRuns >= 3;
  return true;
}

export function canBuy(w: Wallet, item: HamsterItem): boolean {
  return !w.owned.includes(item.id) && !item.unlockHint && w.coins >= item.price;
}

export function buy(w: Wallet, item: HamsterItem): Wallet {
  if (!canBuy(w, item)) return w;
  return { ...w, coins: w.coins - item.price, owned: [...w.owned, item.id], equipped: { ...w.equipped, [item.slot]: item.id } };
}

/** Equip an owned (or unlocked) item; equipping the worn one takes it off (fur can't be removed). */
export function toggleEquip(w: Wallet, item: HamsterItem): Wallet {
  const available = w.owned.includes(item.id) || (item.unlockHint !== undefined && isUnlocked(w, item));
  if (!available) return w;
  const worn = w.equipped[item.slot] === item.id;
  if (worn && item.slot === 'fur') return w;
  const equipped = { ...w.equipped };
  if (worn) delete equipped[item.slot];
  else equipped[item.slot] = item.id;
  return { ...w, equipped };
}

/** A stable look for other people's hamsters, from their id. */
export function lookFor(id: string): Partial<Record<Slot, string>> {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const furs = Object.keys(FUR_COLORS);
  const extras: [Slot, string][] = [['hat', 'hat-beanie'], ['eyes', 'eyes-round'], ['neck', 'neck-scarf'], ['ears', 'ears-headphones'], ['hat', 'hat-flowers'], ['neck', 'neck-bow']];
  const [slot, item] = extras[h % extras.length];
  return { fur: furs[(h >>> 3) % furs.length], [slot]: item };
}
