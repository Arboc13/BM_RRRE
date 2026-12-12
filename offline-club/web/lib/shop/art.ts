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
const body = (file: string, aspect: number, w = 58, top = 49, bottom = 87): Sprite => ({
  src: src(file),
  aspect,
  x: 48.5,
  y: (top + bottom) / 2,
  w,
  h: bottom - top,
  r: 0,
  clip: true,
});

const HEAD_TILT = -10;

/** Worn on the body under the head, like clothes (cut to the fur's silhouette). */
const tucked = (s: Sprite): Sprite => ({ ...s, clip: true });

export const ART: Record<ItemId, Sprite[]> = {
  "fur-golden": [fur("fur-golden", 1.155)],
  "fur-chocolate": [fur("fur-chocolate", 1.197)],
  "fur-snow": [fur("fur-snow", 1.178)],
  "fur-grey": [fur("fur-grey", 1.19)],
  "fur-honey": [fur("fur-honey", 1.184)],
  "fur-lilac": [fur("fur-lilac", 1.203)],
  "fur-panda": [fur("fur-panda", 1.191)],

  "body-hoodie": [body("body-hoodie", 0.861, 56)],
  "body-paw-tee": [body("body-paw-tee", 0.806)],
  "body-raincoat": [body("body-raincoat", 0.899, 56)],
  "body-snow-sweater": [body("body-snow-sweater", 0.745, 60)],
  "body-jersey": [body("body-jersey", 0.797)],
  "body-overalls": [body("body-overalls", 1.193, 38, 52, 91)],
  "body-hawaii": [body("body-hawaii", 0.892, 56)],
  "body-bathrobe": [body("body-bathrobe", 0.958, 54, 49, 89)],
  "body-nordic": [body("body-nordic", 0.745, 60)],
  "body-shirt": [body("body-shirt", 0.787)],
  "body-sailor": [body("body-sailor", 0.807)],
  "body-dress": [body("body-dress", 0.887, 56, 49, 90)],
  "body-tuxedo": [body("body-tuxedo", 0.817)],
  "body-elf": [body("body-elf", 0.818)],
  "body-chef": [body("body-chef", 0.841, 56)],
  "body-bee": [body("body-bee", 0.64, 58, 51, 86), sprite("body-bee-antennae", 0.564, 47, 21, 46, HEAD_TILT)],

  "hat-beanie": [sprite("hat-beanie", 0.836, 47, 20.2, 40, HEAD_TILT)],
  "hat-party": [sprite("hat-party", 1.25, 49, 17, 18, HEAD_TILT)],
  "hat-flowers": [sprite("hat-flowers", 0.573, 47, 27, 44, HEAD_TILT)],
  "hat-helmet": [sprite("hat-helmet", 0.701, 47, 26, 44, HEAD_TILT)],
  "hat-chef": [sprite("hat-chef", 0.938, 47, 21.3, 29, -8)],
  "hat-crown": [sprite("hat-crown", 0.871, 48, 19.5, 24, HEAD_TILT)],
  "hat-top": [sprite("hat-top", 0.745, 48, 22.5, 36, HEAD_TILT)],
  "hat-witch": [sprite("hat-witch", 0.762, 47, 20, 44, -8)],
  "hat-halo": [sprite("hat-halo", 0.541, 48, 14, 30, HEAD_TILT)],
  "hat-horns": [sprite("hat-horns", 0.649, 47, 24, 44, HEAD_TILT)],
  "hat-antlers": [sprite("hat-antlers", 0.592, 47, 21, 50, HEAD_TILT)],

  "eyes-sun": [sprite("eyes-sun", 0.429, 51.6, 40.5, 30, HEAD_TILT)],
  "eyes-stars": [sprite("eyes-stars", 0.513, 51.6, 40.5, 32, HEAD_TILT)],
  "eyes-hearts": [sprite("eyes-hearts", 0.43, 51.6, 40.5, 32, HEAD_TILT)],
  "eyes-monocle": [sprite("eyes-monocle", 1.436, 59.6, 42.5, 11)],

  "ears-headphones": [sprite("ears-headphones", 0.849, 45, 20, 42, HEAD_TILT)],

  "neck-scarf": [tucked(sprite("neck-scarf", 1.111, 49, 70, 32))],
  "neck-bandana": [tucked(sprite("neck-bandana", 0.716, 51, 65, 32, -5))],
  "neck-bow": [sprite("neck-bow", 0.536, 52, 61.8, 17, -5)],
  "neck-tie": [sprite("neck-tie", 1.822, 52, 66.5, 10, -3)],

  "back-hero-cape": [sprite("back-hero-cape", 0.783, 48, 68, 86)],
  "back-purple-cape": [sprite("back-purple-cape", 1.102, 48, 56, 82)],
  "back-wizard": [sprite("back-wizard", 1.258, 48, 56, 72)],
  "back-explorer": [sprite("back-explorer", 1.077, 20, 60, 32, -12)],
  "back-hiking": [sprite("back-hiking", 1.042, 20, 60, 32, -12)],

  "hand-candy-cane": [sprite("hand-candy-cane", 1.857, 80, 41, 10, 15)],
  "hand-lollipop": [sprite("hand-lollipop", 1.393, 80, 39.5, 13)],
  "hand-snow-globe": [sprite("hand-snow-globe", 1.242, 80, 33, 18)],
  "hand-pumpkin": [sprite("hand-pumpkin", 1.022, 80, 35, 20)],

  "feet-bunny": [sprite("feet-bunny-left", 1.222, 33, 89, 19), sprite("feet-bunny-right", 1.222, 66, 89, 19)],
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
  return LAYER_ORDER.flatMap((slot) => {
    const id = slot === "fur" ? furId : look[slot];
    if (!id) return [];
    const layers: Layer[] = ART[id].map((s) => ({
      src: s.src,
      rotate: s.r,
      ...boxOf(s),
      ...(s.clip ? { mask: { src: mask, ...furBox } } : {}),
    }));
    // The paw on the hip stays in front of the clothes, like in the sheet.
    if (slot === "body") layers.push({ src: paw, rotate: 0, ...furBox });
    return layers;
  });
}
