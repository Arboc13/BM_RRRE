import Image from "next/image";
import type { ActivityCard } from "@/lib/activities";
import { eventPhoto } from "./eventPhotos";

type PhotoCard = Pick<ActivityCard, "template_key" | "category">;

/**
 * The activity's photo behind its header: fills the (relative, dark) parent, darker at the bottom for white text,
 * wipes in when the header mounts (so again on every card change) and zooms a little on hover of a `group` parent.
 */
export function EventPhotoBackdrop({ card, muted = false, priority = false }: { card: PhotoCard; muted?: boolean; priority?: boolean }) {
  const p = eventPhoto(card);
  return (
    <>
      <div aria-hidden className="oc-photo-in absolute inset-0 overflow-hidden">
        <Image
          src={p.src}
          alt=""
          fill
          priority={priority}
          sizes="(min-width: 1024px) 66vw, 100vw"
          className={`object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${muted ? "grayscale" : ""}`}
          style={{ objectPosition: p.position }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-green-950/90 via-green-950/40 to-green-950/10" />
      </div>
      <p className="absolute bottom-2 right-3 text-[10px] text-white/60">Foto: {p.credit} / Unsplash</p>
    </>
  );
}

/** Small rounded photo of the activity, for lists. Zooms a little on hover of a `group` parent. */
export function EventThumb({ card, className = "h-12 w-12" }: { card: PhotoCard; className?: string }) {
  const p = eventPhoto(card);
  return (
    <span aria-hidden className={`relative block shrink-0 overflow-hidden rounded-xl bg-green-950 ${className}`}>
      <Image
        src={p.src}
        alt=""
        fill
        sizes="96px"
        className="object-cover transition-transform duration-500 ease-out group-hover:scale-110"
        style={{ objectPosition: p.position }}
      />
    </span>
  );
}
