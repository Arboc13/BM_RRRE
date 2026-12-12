import Image from "next/image";

/** A background photo from Unsplash (free licence; we credit the photographer anyway). Files live in public/photos. */
export type Photo = { src: string; credit: string; position?: string };

export const PHOTOS = {
  hero: { src: "/photos/hero.webp", credit: "Luke Porter", position: "60% 45%" },
  auth: { src: "/photos/auth.webp", credit: "Matheus Ferrero", position: "70% 50%" },
  together: { src: "/photos/together.webp", credit: "Nicole Herrero", position: "50% 35%" },
  nature: { src: "/photos/nature.webp", credit: "Caspian Dahlström" },
  park: { src: "/photos/park.webp", credit: "Robert Bye", position: "50% 60%" },
} satisfies Record<string, Photo>;

/** Which photo sits behind the top of each signed-in page (keyed by PageShell's `active`). */
export const PAGE_PHOTOS: Record<string, Photo> = {
  "/feed": PHOTOS.together,
  "/activity": PHOTOS.together,
  "/panou": PHOTOS.nature,
  "/conectare": PHOTOS.nature,
  "/profile": PHOTOS.park,
  "/onboarding": PHOTOS.park,
};

const TINTS = {
  /** Forest tint, strongest on the left, for white text on top. */
  dark: "bg-[linear-gradient(100deg,rgb(14_30_23/0.88),rgb(14_30_23/0.62)_38%,rgb(14_30_23/0.18)_72%,rgb(14_30_23/0.05)),linear-gradient(to_bottom,rgb(14_30_23/0.55),transparent_22%,transparent_65%,rgb(14_30_23/0.7))]",
  /** Cream wash that fades into the page, for dark text on top. */
  cream: "bg-[linear-gradient(to_bottom,rgb(252_246_230/0.35),rgb(252_246_230/0.7)_45%,rgb(252_246_230/0.97)_85%,#fcf6e6)]",
};

/**
 * Full-bleed photo behind its (relative) parent: settles in on load and drifts slower than the page on scroll.
 * Put it first in the parent; later siblings need `relative` to sit on top.
 */
export function PhotoBackdrop({
  photo,
  tint = "dark",
  className = "inset-0",
  priority = false,
}: {
  photo: Photo;
  tint?: keyof typeof TINTS;
  className?: string;
  priority?: boolean;
}) {
  return (
    <div className={`pointer-events-none absolute overflow-hidden ${className}`}>
      <div aria-hidden className="oc-settle absolute inset-0">
        <Image
          src={photo.src}
          alt=""
          fill
          priority={priority}
          sizes="100vw"
          className="oc-parallax object-cover"
          style={{ objectPosition: photo.position }}
        />
        <div className={`absolute inset-0 ${TINTS[tint]}`} />
      </div>
      <p className={`absolute bottom-2 right-3 text-[11px] ${tint === "dark" ? "text-white/60" : "text-stone-400"}`}>
        Foto: {photo.credit} / Unsplash
      </p>
    </div>
  );
}
