import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_FUR,
  FUR_COLORS,
  ITEM_IDS,
  SLOTS,
  applyPurchase,
  applyWear,
  groupBySlot,
  isItemId,
  itemAction,
  lookFromItems,
  lookFromOutfits,
  previewLook,
  type ShopItem,
} from ".";

const item = (over: Partial<ShopItem> & Pick<ShopItem, "id" | "slot">): ShopItem => ({
  name: over.id,
  price: 50,
  unlock: null,
  sort: 0,
  owned: false,
  worn: false,
  ...over,
});

const catalog = (): ShopItem[] => [
  item({ id: "fur-golden", slot: "fur", price: 0, owned: true, worn: true, sort: 10 }),
  item({ id: "fur-snow", slot: "fur", price: 40, sort: 12 }),
  item({ id: "hat-beanie", slot: "hat", price: 60, owned: true, worn: true, sort: 20 }),
  item({ id: "hat-sun", slot: "hat", price: 80, sort: 21 }),
  item({ id: "neck-bow", slot: "neck", price: 50, owned: true, sort: 51 }),
  item({ id: "badge-first", slot: "badge", price: 0, unlock: "first_outing", sort: 60 }),
];

describe("catalog", () => {
  it("has a drawing for every item the migration sells, and nothing else", () => {
    const sql = readFileSync(new URL("../../../supabase/migrations/20261212000015_hamster_shop.sql", import.meta.url), "utf8");
    const values = sql.slice(sql.indexOf("insert into public.hamster_items"), sql.indexOf("alter table public.hamster_items"));
    const ids = [...values.matchAll(/\('([a-z0-9-]+)',\s+'([a-z]+)'/g)].map((m) => m[1]);
    expect(ids.sort()).toEqual([...ITEM_IDS].sort());
    for (const [, id, slot] of values.matchAll(/\('([a-z0-9-]+)',\s+'([a-z]+)'/g)) {
      expect(id.startsWith(`${slot}-`), id).toBe(true);
    }
  });

  it("has a colour for every fur", () => {
    for (const id of ITEM_IDS.filter((i) => i.startsWith("fur-"))) expect(FUR_COLORS[id as keyof typeof FUR_COLORS]).toMatch(/^#/);
    expect(DEFAULT_FUR).toBe("fur-golden");
  });

  it("knows its own ids", () => {
    expect(isItemId("hat-sun")).toBe(true);
    expect(isItemId("hat-crown")).toBe(false);
  });
});

describe("looks", () => {
  it("builds the look from what is worn, with golden fur by default", () => {
    expect(lookFromItems(catalog())).toEqual({ fur: "fur-golden", hat: "hat-beanie" });
    expect(lookFromOutfits([])).toEqual({ fur: "fur-golden" });
    expect(lookFromOutfits([{ slot: "neck", item_id: "neck-bow" }, { slot: "fur", item_id: "fur-snow" }])).toEqual({
      fur: "fur-snow",
      neck: "neck-bow",
    });
  });

  it("ignores rows it cannot draw", () => {
    expect(lookFromOutfits([{ slot: "hat", item_id: "hat-crown" }, { slot: "tail", item_id: "hat-sun" }])).toEqual({
      fur: "fur-golden",
    });
  });

  it("previews an item on top of the current look", () => {
    expect(previewLook({ fur: "fur-golden", hat: "hat-beanie" }, item({ id: "hat-sun", slot: "hat" }))).toEqual({
      fur: "fur-golden",
      hat: "hat-sun",
    });
  });
});

describe("itemAction", () => {
  const [golden, snow, beanie, sun, bow, badge] = catalog();

  it("worn items can be taken off, except the fur", () => {
    expect(itemAction(beanie, 0)).toEqual({ kind: "worn", canTakeOff: true });
    expect(itemAction(golden, 0)).toEqual({ kind: "worn", canTakeOff: false });
  });

  it("owned items can be put on", () => {
    expect(itemAction(bow, 0)).toEqual({ kind: "wear" });
  });

  it("says how many bănuți are missing", () => {
    expect(itemAction(sun, 100)).toEqual({ kind: "buy", affordable: true, missing: 0 });
    expect(itemAction(snow, 25)).toEqual({ kind: "buy", affordable: false, missing: 15 });
  });

  it("earned items are never for sale", () => {
    expect(itemAction(badge, 1000)).toEqual({ kind: "locked", hint: "După prima activitate verificată" });
    expect(itemAction({ ...badge, owned: true }, 0)).toEqual({ kind: "wear" });
  });
});

describe("applyPurchase and applyWear", () => {
  it("a purchase owns and wears the item, and takes off the old one in that slot", () => {
    const next = applyPurchase(catalog(), "hat-sun");
    expect(next.find((i) => i.id === "hat-sun")).toMatchObject({ owned: true, worn: true });
    expect(next.find((i) => i.id === "hat-beanie")).toMatchObject({ owned: true, worn: false });
    expect(next.find((i) => i.id === "fur-golden")).toMatchObject({ worn: true });
  });

  it("wearing swaps within the slot; taking off empties it", () => {
    let items = applyWear(catalog(), "neck", "neck-bow");
    expect(items.find((i) => i.id === "neck-bow")?.worn).toBe(true);
    items = applyWear(items, "hat", null);
    expect(items.filter((i) => i.slot === "hat" && i.worn)).toEqual([]);
  });

  it("taking off the fur brings back the golden one", () => {
    let items = applyPurchase(catalog(), "fur-snow");
    expect(items.find((i) => i.id === "fur-golden")?.worn).toBe(false);
    items = applyWear(items, "fur", null);
    expect(items.find((i) => i.id === "fur-golden")?.worn).toBe(true);
    expect(items.find((i) => i.id === "fur-snow")?.worn).toBe(false);
  });
});

describe("groupBySlot", () => {
  it("follows the slot order, sorts items and skips empty slots", () => {
    const groups = groupBySlot([...catalog()].reverse());
    expect(groups.map((g) => g.slot)).toEqual(["fur", "hat", "neck", "badge"]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["fur-golden", "fur-snow"]);
    expect(groups[0].label).toBe("Blană");
    expect(SLOTS).toHaveLength(6);
  });
});
