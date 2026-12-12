import type { CSSProperties } from "react";
import { layersFor, type Box, type Look } from "@/lib/shop";

/*
 * The OutThere hamster dressed in a look (OC50, OC61): the fur, the clothes cut to its silhouette,
 * then hats, glasses and the rest, stacked in a square box. Placement is in lib/shop/art.ts; the
 * images are cut from the team's skin sheet (public/brand/hamster).
 */

/** A box in percent, relative to the avatar or to an enclosing box. */
const place = (b: Box, within?: Box): CSSProperties =>
  within
    ? {
        left: `${((b.left - within.left) / within.width) * 100}%`,
        top: `${((b.top - within.top) / within.height) * 100}%`,
        width: `${(b.width / within.width) * 100}%`,
        height: `${(b.height / within.height) * 100}%`,
      }
    : { left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` };

const IMAGE = "pointer-events-none absolute bg-center bg-no-repeat";

export function HamsterAvatar({
  look,
  size = 120,
  title,
  className = "",
}: {
  look: Look;
  size?: number;
  /** Accessible name; without it the drawing is decorative. */
  title?: string;
  className?: string;
}) {
  return (
    <span
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={`relative inline-block shrink-0 align-middle ${className}`}
      style={{ width: size, height: size }}
    >
      {layersFor(look).map((l, i) => {
        const image = (within?: Box): CSSProperties => ({
          ...place(l, within),
          backgroundImage: `url(${l.src})`,
          backgroundSize: "100% 100%",
          transform: l.rotate ? `rotate(${l.rotate}deg)` : undefined,
        });
        if (!l.mask) return <span key={`${i}-${l.src}`} className={IMAGE} style={image()} />;
        // Clothes: drawn inside the fur's box and cut to its silhouette.
        const mask = `url(${l.mask.src})`;
        return (
          <span
            key={`${i}-${l.src}`}
            className="pointer-events-none absolute"
            style={{
              ...place(l.mask),
              maskImage: mask,
              WebkitMaskImage: mask,
              maskSize: "100% 100%",
              WebkitMaskSize: "100% 100%",
              maskRepeat: "no-repeat",
              WebkitMaskRepeat: "no-repeat",
            }}
          >
            <span className={IMAGE} style={image(l.mask)} />
          </span>
        );
      })}
    </span>
  );
}
