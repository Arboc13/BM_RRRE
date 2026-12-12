import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ART,
  DEFAULT_FUR,
  ITEM_IDS,
  SLOTS,
  applyPurchase,
  applyWear,
  groupBySlot,
  isItemId,
  itemAction,
  lookFromItems,
  lookFromOutfits,
  furFiles,
  layersFor,
  previewLook,
  type FurId,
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
  item({ id: "hat-top", slot: "hat", price: 80, sort: 21 }),
  item({ id: "neck-bow", slot: "neck", price: 50, owned: true, sort: 51 }),
  item({ id: "back-explorer", slot: "back", price: 0, unlock: "first_outing", sort: 60 }),
];

describe("catalog", () => {
  it("has a drawing for every item the migrations sell, and nothing else", () => {
    const migration = (name: string) => readFileSync(new URL(`../../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
    const sql = migration("20261212000015_hamster_shop");
    const values = sql.slice(sql.indexOf("insert into public.hamster_items"), sql.indexOf("alter table public.hamster_items"));
    // 0024 takes four items out again
    const removal = migration("20261212000024_remove_hamster_items");
    const gone = removal.slice(removal.indexOf("delete from public.hamster_items"));
    const removed = [...gone.matchAll(/'([a-z0-9-]+)'/g)].map((m) => m[1]);
    expect(removed).toHaveLength(4);
    const ids = [...values.matchAll(/\('([a-z0-9-]+)',\s+'([a-z]+)'/g)].map((m) => m[1]);
    expect(removed.every((id) => ids.includes(id))).toBe(true);
    expect(ids.filter((id) => !removed.includes(id)).sort()).toEqual([...ITEM_IDS].sort());
    for (const [, id, slot] of values.matchAll(/\('([a-z0-9-]+)',\s+'([a-z]+)'/g)) {
      expect(id.startsWith(`${slot}-`), id).toBe(true);
    }
  });

  it("knows its own ids", () => {
    expect(isItemId("hat-top")).toBe(true);
    expect(isItemId("hat-sun")).toBe(false);
    expect(DEFAULT_FUR).toBe("fur-golden");
  });
});

describe("art", () => {
  const dir = new URL("../../public/brand/hamster/", import.meta.url);
  /** Width and height of a WebP with alpha (VP8X header). */
  const size = (file: string) => {
    const b = readFileSync(new URL(file, dir));
    expect(b.toString("ascii", 12, 16), file).toBe("VP8X");
    return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
  };

  it("every item has sprites whose files exist, with the right proportions", () => {
    for (const id of ITEM_IDS) {
      expect(ART[id].length, id).toBeGreaterThan(0);
      for (const s of ART[id]) {
        const { w, h } = size(s.src.replace("/brand/hamster/", ""));
        expect(Math.abs(h / w - s.aspect), s.src).toBeLessThan(0.002);
      }
    }
  });

  const furs = ITEM_IDS.filter((id): id is FurId => id.startsWith("fur-"));
  const file = (src: string) => src.replace("/brand/hamster/", "");

  it("every fur has a silhouette and a paw the size of the fur", () => {
    for (const id of furs) {
      const fur = size(`${id}.webp`);
      for (const src of Object.values(furFiles(id))) expect(size(file(src)), src).toEqual(fur);
    }
  });

  it("ships no image that nothing uses", () => {
    const used = new Set([
      ...ITEM_IDS.flatMap((id) => ART[id].map((s) => file(s.src))),
      ...furs.flatMap((id) => Object.values(furFiles(id)).map(file)),
    ]);
    expect(readdirSync(dir).filter((f) => !used.has(f))).toEqual([]);
  });

  it("draws capes behind the hamster, clothes on it with the paw in front, hats on top", () => {
    const layers = layersFor({ fur: "fur-panda", hat: "hat-crown", back: "back-hero-cape", body: "body-hoodie", hand: "hand-lollipop" });
    expect(layers.map((l) => file(l.src))).toEqual([
      "back-hero-cape.webp",
      "fur-panda.webp",
      "body-hoodie.webp",
      "back-hero-cape-clasp.webp",
      "fur-panda-paw.webp",
      "hand-lollipop.webp",
      "hat-crown.webp",
    ]);
    const fur = layers[1];
    expect(layers[2].mask).toEqual({ src: "/brand/hamster/fur-panda-mask.webp", left: fur.left, top: fur.top, width: fur.width, height: fur.height });
    expect(layers.filter((l) => l.mask)).toHaveLength(1);
  });

  it("uses the golden fur when none is worn, and adds the paw only over clothes", () => {
    expect(layersFor({}).map((l) => file(l.src))).toEqual(["fur-golden.webp"]);
    expect(layersFor({ body: "body-jersey" }).map((l) => file(l.src))).toEqual(["fur-golden.webp", "body-jersey.webp", "fur-golden-paw.webp"]);
  });

  it("draws the bee's wings behind the hamster and the wizard robe over the clothes", () => {
    expect(layersFor({ back: "back-hero-cape", body: "body-bee" }).map((l) => file(l.src))).toEqual([
      "back-hero-cape.webp",
      "body-bee-wings.webp",
      "fur-golden.webp",
      "body-bee.webp",
      "body-bee-antennae.webp",
      "back-hero-cape-clasp.webp",
      "fur-golden-paw.webp",
    ]);
    expect(layersFor({ back: "back-wizard", body: "body-shirt" }).map((l) => file(l.src))).toEqual([
      "fur-golden.webp",
      "body-shirt.webp",
      "back-wizard.webp",
      "fur-golden-paw.webp",
    ]);
    expect(layersFor({ back: "back-wizard" }).map((l) => file(l.src))).toEqual(["fur-golden.webp", "back-wizard.webp", "fur-golden-paw.webp"]);
  });

  it("keeps clothes, hats and the rest inside the avatar box", () => {
    for (const id of ITEM_IDS) {
      for (const s of ART[id]) {
        expect(s.x - s.w / 2, id).toBeGreaterThanOrEqual(-2);
        expect(s.x + s.w / 2, id).toBeLessThanOrEqual(102);
        expect(s.y - s.h / 2, id).toBeGreaterThanOrEqual(-2);
        expect(s.y + s.h / 2, id).toBeLessThanOrEqual(102);
      }
    }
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
    expect(lookFromOutfits([{ slot: "hat", item_id: "hat-sun" }, { slot: "tail", item_id: "hat-top" }])).toEqual({
      fur: "fur-golden",
    });
  });

  it("previews an item on top of the current look", () => {
    expect(previewLook({ fur: "fur-golden", hat: "hat-beanie" }, item({ id: "hat-top", slot: "hat" }))).toEqual({
      fur: "fur-golden",
      hat: "hat-top",
    });
  });
});

describe("itemAction", () => {
  const [golden, snow, beanie, top, bow, backpack] = catalog();

  it("worn items can be taken off, except the fur", () => {
    expect(itemAction(beanie, 0)).toEqual({ kind: "worn", canTakeOff: true });
    expect(itemAction(golden, 0)).toEqual({ kind: "worn", canTakeOff: false });
  });

  it("owned items can be put on", () => {
    expect(itemAction(bow, 0)).toEqual({ kind: "wear" });
  });

  it("says how many bănuți are missing", () => {
    expect(itemAction(top, 100)).toEqual({ kind: "buy", affordable: true, missing: 0 });
    expect(itemAction(snow, 25)).toEqual({ kind: "buy", affordable: false, missing: 15 });
  });

  it("earned items are never for sale", () => {
    expect(itemAction(backpack, 1000)).toEqual({ kind: "locked", hint: "După prima activitate verificată" });
    expect(itemAction({ ...backpack, owned: true }, 0)).toEqual({ kind: "wear" });
  });
});

describe("applyPurchase and applyWear", () => {
  it("a purchase owns and wears the item, and takes off the old one in that slot", () => {
    const next = applyPurchase(catalog(), "hat-top");
    expect(next.find((i) => i.id === "hat-top")).toMatchObject({ owned: true, worn: true });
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
    expect(groups.map((g) => g.slot)).toEqual(["fur", "hat", "neck", "back"]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["fur-golden", "fur-snow"]);
    expect(groups[0].label).toBe("Blană");
    expect(SLOTS).toHaveLength(7);
  });
});
