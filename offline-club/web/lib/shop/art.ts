/**
 * Where every hamster sprite sits (public/brand/hamster/*.webp, cut from the team's skin sheet).
 * Units are percent of a square avatar box; x and y are the sprite's centre, w and h its size, r its
 * tilt in degrees (the waving pose leans a little to the left). aspect = height / width of the file.
 * All seven furs share the same pose, so one placement per item fits every fur.
 *
 * Clothes follow the dressed hamsters at the bottom of the sheet: they cover the body from the
 * shoulders (y 49) to just above the feet (y 87), are cut to the fur's outline (<fur>-mask.webp) and
 * the paw on the hip is drawn again on top of them (<fur>-paw.webp). Hats come down to just above
 * the eyes, like in the sheet.
 */
import { DEFAULT_FUR, type FurId, type ItemId, type Look, type Slot } from "./catalog";

export interface Sprite {
  src: string;
  aspect: number;
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
  /** Cut to the fur's silhouette (clothes). */
  clip?: boolean;
  /** Drawn behind the hamster (the bee's wings), whatever the item's slot. */
  behind?: boolean;
  /** Drawn over the clothes (a robe, a cape's clasp), whatever the item's slot. */
  front?: boolean;
}

const src = (file: string) => `/brand/hamster/${file}.webp`;

const sprite = (file: string, aspect: number, x: number, y: number, w: number, r = 0): Sprite => ({
  src: src(file),
  aspect,
  x,
  y,
  w,
  h: w * aspect,
  r,
});

/** Furs fill the lower 80% of the box (from 18 to 98), leaving room above the head for hats. */
const BASE_TOP = 18;
const BASE_HEIGHT = 80;
const fur = (file: string, aspect: number) =>
  sprite(file, aspect, 50, BASE_TOP + BASE_HEIGHT / 2, BASE_HEIGHT / aspect);

/**
 * Clothes: from the shoulders to just above the feet and as wide as the body, so most drawings
 * are stretched sideways by 15-30%; the head and the outline hide the edges.
 */
// Tops are redrawn onto the hamster's body (stretched row by row from the armpits down to its
// outline, the middle with the buttons kept straight) and cut to its silhouette, so the fur's
// outline frames them; the head and both paws stay in front.
const wear = (file: string, aspect: number, x: number, y: number, w: number): Sprite => tucked(sprite(file, aspect, x, y, w));

const HEAD_TILT = -10;

/** Worn on the body under the head, like clothes (cut to the fur's silhouette). */
const tucked = (s: Sprite): Sprite => ({ ...s, clip: true });
/** Seen behind the hamster. */
const behind = (s: Sprite): Sprite => ({ ...s, behind: true });
/** Seen over the clothes. */
const over = (s: Sprite): Sprite => ({ ...s, front: true });

export const ART: Record<ItemId, Sprite[]> = {
  "fur-golden": [fur("fur-golden", 1.161)],
  "fur-chocolate": [fur("fur-chocolate", 1.198)],
  "fur-snow": [fur("fur-snow", 1.176)],
  "fur-grey": [fur("fur-grey", 1.19)],
  "fur-honey": [fur("fur-honey", 1.183)],
  "fur-lilac": [fur("fur-lilac", 1.206)],
  "fur-panda": [fur("fur-panda", 1.187)],

  "body-hoodie": [wear("body-hoodie", 0.626, 46.9, 66.1, 66.8)],
  "body-paw-tee": [wear("body-paw-tee", 0.616, 46.7, 66.1, 67.9)],
  "body-raincoat": [wear("body-raincoat", 0.629, 46.8, 66.1, 66.5)],
  "body-snow-sweater": [wear("body-snow-sweater", 0.614, 47.7, 66.1, 68.1)],
  "body-jersey": [wear("body-jersey", 0.609, 46.7, 66.1, 68.6)],
  "body-overalls": [wear("body-overalls", 0.647, 49, 71.5, 60.3)],
  "body-hawaii": [wear("body-hawaii", 0.611, 46.3, 66.1, 68.4)],
  "body-bathrobe": [wear("body-bathrobe", 0.666, 46.6, 67, 66.1)],
  "body-nordic": [wear("body-nordic", 0.614, 47.8, 66.1, 68.1)],
  "body-shirt": [wear("body-shirt", 0.62, 47, 66.1, 67.4)],
  "body-sailor": [wear("body-sailor", 0.615, 46.5, 66.1, 68)],
  "body-dress": [wear("body-dress", 0.626, 46.4, 69.5, 65.5)],
  "body-tuxedo": [wear("body-tuxedo", 0.612, 46.5, 66.1, 68.3)],
  "body-elf": [wear("body-elf", 0.61, 46.6, 66.1, 68.5)],
  "body-chef": [wear("body-chef", 0.628, 46.9, 66.1, 66.6)],
  "body-bee": [
    wear("body-bee", 0.537, 46.8, 69, 67.1),
    sprite("body-bee-antennae", 0.481, 47, 21, 46, HEAD_TILT),
    behind(sprite("body-bee-wings", 0.438, 48.5, 60, 72)),
  ],

  "hat-beanie": [sprite("hat-beanie", 0.831, 47, 20.2, 40, HEAD_TILT)],
  "hat-party": [sprite("hat-party", 1.252, 49, 17, 18, HEAD_TILT)],
  "hat-flowers": [sprite("hat-flowers", 0.573, 47, 27, 44, HEAD_TILT)],
  "hat-helmet": [sprite("hat-helmet", 0.636, 47, 26, 44, HEAD_TILT)],
  "hat-chef": [sprite("hat-chef", 0.943, 47, 21.3, 29, -8)],
  "hat-crown": [sprite("hat-crown", 0.861, 48, 19.5, 24, HEAD_TILT)],
  "hat-top": [sprite("hat-top", 0.742, 48, 22.5, 36, HEAD_TILT)],
  "hat-witch": [sprite("hat-witch", 0.757, 47, 20, 44, -8)],
  "hat-halo": [sprite("hat-halo", 0.544, 48, 14, 30, HEAD_TILT)],
  "hat-horns": [sprite("hat-horns", 0.635, 47, 24, 44, HEAD_TILT)],
  "hat-antlers": [sprite("hat-antlers", 0.588, 47, 21, 50, HEAD_TILT)],

  "eyes-sun": [sprite("eyes-sun", 0.429, 51.6, 40.5, 30, HEAD_TILT)],
  "eyes-stars": [sprite("eyes-stars", 0.503, 51.6, 40.2, 30, HEAD_TILT)],
  "eyes-hearts": [sprite("eyes-hearts", 0.431, 51.6, 40.5, 32, HEAD_TILT)],
  "eyes-monocle": [sprite("eyes-monocle", 1.4, 59.6, 42.5, 11)],

  "ears-headphones": [sprite("ears-headphones", 0.85, 45, 20, 42, HEAD_TILT)],

  "neck-scarf": [tucked(sprite("neck-scarf", 1.103, 49, 70, 32))],
  "neck-bandana": [tucked(sprite("neck-bandana", 0.7, 51, 65, 32, -5))],
  "neck-bow": [sprite("neck-bow", 0.541, 52, 61.8, 17, -5)],
  "neck-tie": [sprite("neck-tie", 1.811, 52, 66.5, 10, -3)],

  "back-hero-cape": [
    sprite("back-hero-cape", 0.778, 49, 66, 76),
    over(sprite("back-hero-cape-clasp", 0.983, 52, 61, 9, -5)),
  ],
  "back-purple-cape": [
    sprite("back-purple-cape", 1.091, 49, 56, 76),
    over(sprite("back-purple-cape-clasp", 0.774, 52, 61.5, 14, -5)),
  ],
  // A robe worn over the clothes, its sleeve up the waving arm.
  "back-wizard": [over(tucked(sprite("back-wizard", 0.917, 50, 60.5, 71)))],
  "back-explorer": [sprite("back-explorer", 1.088, 20, 60, 32, -12)],
  "back-hiking": [sprite("back-hiking", 1.034, 20, 60, 32, -12)],

  "hand-candy-cane": [sprite("hand-candy-cane", 1.786, 80, 41, 10, 15)],
  "hand-lollipop": [sprite("hand-lollipop", 1.385, 80, 39.5, 13)],
  "hand-snow-globe": [sprite("hand-snow-globe", 1.255, 80, 33, 18)],
  "hand-pumpkin": [sprite("hand-pumpkin", 1.02, 80, 35, 20)],

  "feet-bunny": [sprite("feet-bunny-left", 1.225, 33, 89, 19), sprite("feet-bunny-right", 1.225, 66, 89, 19)],
};

/** The two helper images of a fur: its silhouette (to cut clothes) and the paw drawn over them. */
export const furFiles = (id: FurId) => ({ mask: src(`${id}-mask`), paw: src(`${id}-paw`) });

/** Back to front: capes and backpacks behind the hamster, hats on top. */
export const LAYER_ORDER: readonly Slot[] = ["back", "fur", "body", "feet", "neck", "hand", "eyes", "ears", "hat"];

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** One image to draw, in percent of the avatar box. */
export interface Layer extends Box {
  src: string;
  rotate: number;
  /** Clothes: drawn inside this box, cut to this image's alpha (the fur's silhouette). */
  mask?: Box & { src: string };
}

const boxOf = (s: Sprite): Box => ({ left: s.x - s.w / 2, top: s.y - s.h / 2, width: s.w, height: s.h });

/** Everything to draw for a look, back to front. */
export function layersFor(look: Look): Layer[] {
  const furId = (look.fur ?? DEFAULT_FUR) as FurId;
  const furBox = boxOf(ART[furId][0]);
  const { mask, paw } = furFiles(furId);
  const toLayer = (s: Sprite): Layer => ({
    src: s.src,
    rotate: s.r,
    ...boxOf(s),
    ...(s.clip ? { mask: { src: mask, ...furBox } } : {}),
  });
  const spritesOf = (slot: Slot) => {
    const id = slot === "fur" ? furId : look[slot];
    return id ? ART[id] : [];
  };
  const all = LAYER_ORDER.flatMap(spritesOf);
  return LAYER_ORDER.flatMap((slot) => {
    const own = spritesOf(slot).filter((s) => !s.behind && !s.front);
    // Wings and the like go right behind the hamster (in front of capes).
    if (slot === "fur") return [...all.filter((s) => s.behind), ...own].map(toLayer);
    if (slot !== "body") return own.map(toLayer);
    const worn = [...own, ...all.filter((s) => s.front)];
    const layers = worn.map(toLayer);
    // The paw on the hip stays in front of the clothes, like in the sheet.
    if (worn.some((s) => s.clip)) layers.push({ src: paw, rotate: 0, ...furBox });
    return layers;
  });
}
