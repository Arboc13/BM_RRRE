/**
 * Where every hamster sprite sits (public/brand/hamster/*.webp, cut from the team's skin sheet).
 * Units are percent of a square avatar box; x and y are the sprite's centre, w its width, r its
 * tilt in degrees (the waving pose leans a little to the left). aspect = height / width of the file.
 * All seven furs share the same pose, so one placement per item fits every fur.
 */
import type { ItemId, Look, Slot } from "./catalog";

export interface Sprite {
  src: string;
  aspect: number;
  x: number;
  y: number;
  w: number;
  r: number;
}

const sprite = (file: string, aspect: number, x: number, y: number, w: number, r = 0): Sprite => ({
  src: `/brand/hamster/${file}.webp`,
  aspect,
  x,
  y,
  w,
  r,
});

/** Furs fill the lower 80% of the box (from 18 to 98), leaving room above the head for hats. */
const BASE_TOP = 18;
const BASE_HEIGHT = 80;
const fur = (file: string, aspect: number) =>
  sprite(file, aspect, 50, BASE_TOP + BASE_HEIGHT / 2, BASE_HEIGHT / aspect);

/** Clothes share the torso; only their proportions differ. */
const body = (file: string, aspect: number, w = 48, y = 74.5) => sprite(file, aspect, 49, y, w);

const HEAD_TILT = -10;

export const ART: Record<ItemId, Sprite[]> = {
  "fur-golden": [fur("fur-golden", 1.155)],
  "fur-chocolate": [fur("fur-chocolate", 1.197)],
  "fur-snow": [fur("fur-snow", 1.178)],
  "fur-grey": [fur("fur-grey", 1.19)],
  "fur-honey": [fur("fur-honey", 1.184)],
  "fur-lilac": [fur("fur-lilac", 1.203)],
  "fur-panda": [fur("fur-panda", 1.191)],

  "body-hoodie": [body("body-hoodie", 0.861)],
  "body-paw-tee": [body("body-paw-tee", 0.806)],
  "body-raincoat": [body("body-raincoat", 0.899)],
  "body-snow-sweater": [body("body-snow-sweater", 0.745)],
  "body-jersey": [body("body-jersey", 0.797)],
  "body-overalls": [body("body-overalls", 1.193, 36, 75.5)],
  "body-hawaii": [body("body-hawaii", 0.892)],
  "body-bathrobe": [body("body-bathrobe", 0.958, 46, 75)],
  "body-nordic": [body("body-nordic", 0.745)],
  "body-shirt": [body("body-shirt", 0.787)],
  "body-sailor": [body("body-sailor", 0.807)],
  "body-dress": [body("body-dress", 0.887, 48, 75)],
  "body-tuxedo": [body("body-tuxedo", 0.817)],
  "body-elf": [body("body-elf", 0.818)],
  "body-chef": [body("body-chef", 0.841)],
  "body-bee": [
    body("body-bee", 0.64, 46, 77),
    sprite("body-bee-antennae", 0.564, 47, 21, 46, HEAD_TILT),
  ],

  "hat-beanie": [sprite("hat-beanie", 0.836, 47, 26, 40, HEAD_TILT)],
  "hat-party": [sprite("hat-party", 1.25, 49, 17, 18, HEAD_TILT)],
  "hat-flowers": [sprite("hat-flowers", 0.573, 47, 27, 44, HEAD_TILT)],
  "hat-helmet": [sprite("hat-helmet", 0.916, 47, 23, 44, HEAD_TILT)],
  "hat-chef": [sprite("hat-chef", 0.938, 47, 16.5, 32, -8)],
  "hat-crown": [sprite("hat-crown", 0.871, 48, 19.5, 24, HEAD_TILT)],
  "hat-top": [sprite("hat-top", 0.745, 48, 16, 36, HEAD_TILT)],
  "hat-witch": [sprite("hat-witch", 0.762, 47, 14, 44, -8)],
  "hat-halo": [sprite("hat-halo", 0.541, 48, 14, 30, HEAD_TILT)],
  "hat-horns": [sprite("hat-horns", 0.649, 47, 24, 44, HEAD_TILT)],
  "hat-antlers": [sprite("hat-antlers", 0.592, 47, 21, 50, HEAD_TILT)],

  "eyes-sun": [sprite("eyes-sun", 0.429, 51.6, 40.5, 30, HEAD_TILT)],
  "eyes-stars": [sprite("eyes-stars", 0.513, 51.6, 40.5, 32, HEAD_TILT)],
  "eyes-hearts": [sprite("eyes-hearts", 0.43, 51.6, 40.5, 32, HEAD_TILT)],
  "eyes-monocle": [sprite("eyes-monocle", 1.436, 59.6, 42.5, 11)],

  "ears-headphones": [sprite("ears-headphones", 0.849, 45, 20, 42, HEAD_TILT)],

  "neck-scarf": [sprite("neck-scarf", 1.111, 48, 67, 30)],
  "neck-bandana": [sprite("neck-bandana", 0.716, 50, 57, 30, -5)],
  "neck-bow": [sprite("neck-bow", 0.536, 51, 53, 17, -5)],
  "neck-tie": [sprite("neck-tie", 1.822, 51, 61, 10, -3)],

  "back-hero-cape": [sprite("back-hero-cape", 0.783, 48, 68, 86)],
  "back-purple-cape": [sprite("back-purple-cape", 1.102, 48, 57, 82)],
  "back-wizard": [sprite("back-wizard", 1.258, 48, 56, 76)],
  "back-explorer": [sprite("back-explorer", 1.077, 20, 60, 32, -12)],
  "back-hiking": [sprite("back-hiking", 1.042, 20, 60, 32, -12)],

  "hand-candy-cane": [sprite("hand-candy-cane", 1.857, 80, 41, 10, 15)],
  "hand-lollipop": [sprite("hand-lollipop", 1.393, 80, 39.5, 13)],
  "hand-snow-globe": [sprite("hand-snow-globe", 1.242, 80, 33, 18)],
  "hand-pumpkin": [sprite("hand-pumpkin", 1.022, 80, 35, 20)],

  "feet-bunny": [
    sprite("feet-bunny-left", 1.222, 33, 89, 19),
    sprite("feet-bunny-right", 1.222, 66, 89, 19),
  ],
};

/** Back to front: capes and backpacks behind the hamster, hats on top. */
export const LAYER_ORDER: readonly Slot[] = ["back", "fur", "feet", "body", "neck", "hand", "eyes", "ears", "hat"];

/** Every sprite of a look, in drawing order. */
export function spritesFor(look: Look): Sprite[] {
  return LAYER_ORDER.flatMap((slot) => {
    const id = look[slot];
    return id ? ART[id] : [];
  });
}
