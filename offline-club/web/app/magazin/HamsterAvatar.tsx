import { DEFAULT_FUR, spritesFor, type Look } from "@/lib/shop";

/*
 * The OutThere hamster dressed in a look (OC50): the fur sprite plus one sprite per worn slot,
 * stacked in a square box. Sprites and their placement are in lib/shop/art.ts; the images are cut
 * from the team's skin sheet (public/brand/hamster).
 */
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
  const sprites = spritesFor({ fur: DEFAULT_FUR, ...look });
  return (
    <span
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={`relative inline-block shrink-0 align-middle ${className}`}
      style={{ width: size, height: size }}
    >
      {sprites.map((s) => {
        const h = s.w * s.aspect;
        return (
          <span
            key={s.src}
            className="pointer-events-none absolute bg-contain bg-center bg-no-repeat"
            style={{
              left: `${s.x - s.w / 2}%`,
              top: `${s.y - h / 2}%`,
              width: `${s.w}%`,
              height: `${h}%`,
              backgroundImage: `url(${s.src})`,
              transform: s.r ? `rotate(${s.r}deg)` : undefined,
            }}
          />
        );
      })}
    </span>
  );
}
