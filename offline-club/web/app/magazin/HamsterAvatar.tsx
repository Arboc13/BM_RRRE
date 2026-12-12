import type { ReactNode } from "react";
import { DEFAULT_FUR, FUR_COLORS, type ItemId, type FurId, type Look } from "@/lib/shop";

/*
 * The OutThere hamster as a layered SVG (OC50): fur colour plus one accessory per slot.
 * Same palette as the brand drawing (fur orange, brown outline, cream belly). 120 x 120.
 * Every item id in lib/shop/catalog.ts has a drawing here; TypeScript checks the list is complete.
 */

const LINE = "#7a3e12"; // --color-outline
const INK = "#1e3d30"; // --color-ink
const CREAM = "#fff3dc";
const PINK = "#f6a5a0";

type AccessoryId = Exclude<ItemId, FurId>;

function Medal({ ribbon, children }: { ribbon: string; children: ReactNode }) {
  return (
    <g>
      <path d="M53 80 L58 92 L62 92 L67 80 Z" fill={ribbon} stroke={LINE} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="60" cy="96" r="8" fill="#fde68a" stroke={LINE} strokeWidth="2" />
      {children}
    </g>
  );
}

const ACCESSORIES: Record<AccessoryId, ReactNode> = {
  "hat-beanie": (
    <g stroke={LINE} strokeWidth="2.5" strokeLinejoin="round">
      <path d="M29 40 Q30 11 60 11 Q90 11 91 40 Z" fill="#e4572e" />
      <rect x="26" y="33" width="68" height="11" rx="5.5" fill="#ffb8a3" />
      <circle cx="60" cy="9" r="6" fill="#fde68a" />
    </g>
  ),
  "hat-sun": (
    <g stroke={LINE} strokeWidth="2.5" strokeLinejoin="round">
      <ellipse cx="60" cy="35" rx="47" ry="8.5" fill="#f5c451" />
      <path d="M37 35 Q38 11 60 11 Q82 11 83 35 Z" fill="#fde68a" />
      <path d="M38.5 27 Q60 31 81.5 27 L82.5 33 Q60 37 37.5 33 Z" fill="#3e7d5a" strokeWidth="1.5" />
    </g>
  ),
  "hat-flowers": (
    <g stroke={LINE} strokeWidth="1.5">
      {[
        [30, 33, "#ffb8a3"],
        [41, 27, "#fde68a"],
        [53, 24, "#c4b5fd"],
        [67, 24, "#ffb8a3"],
        [79, 27, "#fde68a"],
        [90, 33, "#c4b5fd"],
      ].map(([x, y, color]) => (
        <g key={`${x}`}>
          <circle cx={x as number} cy={y as number} r="6" fill={color as string} />
          <circle cx={x as number} cy={y as number} r="2.2" fill="#fda245" strokeWidth="1" />
        </g>
      ))}
      <path d="M33 30 Q60 18 87 30" fill="none" stroke="#3e7d5a" strokeWidth="1.5" opacity="0.6" />
    </g>
  ),
  "eyes-round": (
    <g stroke={INK} strokeWidth="2.2" fill="none">
      <circle cx="46" cy="53" r="8.5" fill="#ffffff" fillOpacity="0.25" />
      <circle cx="74" cy="53" r="8.5" fill="#ffffff" fillOpacity="0.25" />
      <path d="M54.5 53 Q60 50 65.5 53" />
      <path d="M37.5 52 L31 49" />
      <path d="M82.5 52 L89 49" />
    </g>
  ),
  "eyes-sun": (
    <g>
      <rect x="34" y="47" width="24" height="13" rx="6.5" fill={INK} stroke={LINE} strokeWidth="1.5" />
      <rect x="62" y="47" width="24" height="13" rx="6.5" fill={INK} stroke={LINE} strokeWidth="1.5" />
      <path d="M58 52 Q60 50.5 62 52" stroke={INK} strokeWidth="2" fill="none" />
      <path d="M38 50.5 L44 50.5 M66 50.5 L72 50.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
    </g>
  ),
  "ears-headphones": (
    <g stroke={LINE} strokeWidth="2">
      <path d="M20 50 Q22 8 60 8 Q98 8 100 50" fill="none" stroke={INK} strokeWidth="5.5" strokeLinecap="round" />
      <rect x="12" y="40" width="15" height="22" rx="7" fill="#3e7d5a" />
      <rect x="93" y="40" width="15" height="22" rx="7" fill="#3e7d5a" />
      <rect x="16" y="45" width="7" height="12" rx="3.5" fill="#bfe8d2" strokeWidth="1" />
      <rect x="97" y="45" width="7" height="12" rx="3.5" fill="#bfe8d2" strokeWidth="1" />
    </g>
  ),
  "neck-scarf": (
    <g stroke={LINE} strokeWidth="2" strokeLinejoin="round">
      <path d="M71 78 L82 100 L72 102 L65 80 Z" fill="#2e6447" />
      <path d="M24 70 Q60 88 96 70 L97 79 Q60 97 23 79 Z" fill="#3e7d5a" />
      <path d="M34 78 L36 86 M48 82 L49 90 M62 83 L62 91 M76 81 L75 89 M88 76 L86 84" stroke="#bfe8d2" strokeWidth="2.5" />
    </g>
  ),
  "neck-bow": (
    <g stroke={LINE} strokeWidth="2" strokeLinejoin="round">
      <path d="M60 77 L45 69 Q42 77 45 85 Z" fill="#e4572e" />
      <path d="M60 77 L75 69 Q78 77 75 85 Z" fill="#e4572e" />
      <circle cx="60" cy="77" r="4" fill="#c2410c" />
    </g>
  ),
  "badge-first": (
    <Medal ribbon="#e4572e">
      <text x="60" y="99.5" textAnchor="middle" fontSize="10" fontWeight="800" fill={LINE} fontFamily="system-ui, sans-serif">
        1
      </text>
    </Medal>
  ),
  "badge-friends": (
    <Medal ribbon="#3e7d5a">
      <path d="M60 100.5 L55.2 95.8 A2.9 2.9 0 0 1 60 92.6 A2.9 2.9 0 0 1 64.8 95.8 Z" fill="#e4572e" stroke={LINE} strokeWidth="1" />
    </Medal>
  ),
  "badge-weeks": (
    <Medal ribbon="#7c3aed">
      <text x="60" y="99.5" textAnchor="middle" fontSize="10" fontWeight="800" fill={LINE} fontFamily="system-ui, sans-serif">
        4
      </text>
    </Medal>
  ),
};

/** Layers drawn after the body, back to front. */
const LAYER_ORDER = ["badge", "neck", "eyes", "ears", "hat"] as const;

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
  const fur = FUR_COLORS[(look.fur ?? DEFAULT_FUR) as FurId] ?? FUR_COLORS[DEFAULT_FUR];
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {/* ears, feet and body */}
      <g stroke={LINE} strokeWidth="2.5" strokeLinejoin="round">
        <circle cx="33" cy="36" r="11" fill={fur} />
        <circle cx="87" cy="36" r="11" fill={fur} />
        <ellipse cx="44" cy="105" rx="10" ry="6" fill={fur} />
        <ellipse cx="76" cy="105" rx="10" ry="6" fill={fur} />
        <path d="M60 27 C88 27 103 47 103 70 C103 93 85 107 60 107 C35 107 17 93 17 70 C17 47 32 27 60 27 Z" fill={fur} />
      </g>
      <circle cx="33" cy="36" r="5.5" fill={PINK} />
      <circle cx="87" cy="36" r="5.5" fill={PINK} />
      <path d="M56 30 Q60 36 64 30" stroke={LINE} strokeWidth="1.6" fill="none" opacity="0.45" />
      {/* belly and muzzle */}
      <path d="M60 58 C77 58 87 72 87 86 C87 98 75 105 60 105 C45 105 33 98 33 86 C33 72 43 58 60 58 Z" fill={CREAM} />
      <ellipse cx="60" cy="63" rx="13.5" ry="9.5" fill={CREAM} />
      {/* paws */}
      <g stroke={LINE} strokeWidth="2" fill={fur}>
        <ellipse cx="45" cy="86" rx="6.5" ry="4.5" transform="rotate(-25 45 86)" />
        <ellipse cx="75" cy="86" rx="6.5" ry="4.5" transform="rotate(25 75 86)" />
      </g>
      {/* face */}
      <circle cx="46" cy="53" r="5" fill="#1f1a17" />
      <circle cx="74" cy="53" r="5" fill="#1f1a17" />
      <circle cx="47.8" cy="51.2" r="1.8" fill="#ffffff" />
      <circle cx="75.8" cy="51.2" r="1.8" fill="#ffffff" />
      <ellipse cx="36" cy="63" rx="5.5" ry="3.2" fill={PINK} opacity="0.75" />
      <ellipse cx="84" cy="63" rx="5.5" ry="3.2" fill={PINK} opacity="0.75" />
      <ellipse cx="60" cy="59" rx="3.4" ry="2.4" fill={LINE} />
      <path d="M54 63.5 Q60 72 66 63.5 Z" fill={LINE} stroke={LINE} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M56.6 67 Q60 70.2 63.4 67 Q60 65.6 56.6 67 Z" fill="#ef7d7d" />

      {LAYER_ORDER.map((slot) => {
        const id = look[slot];
        return id && id in ACCESSORIES ? <g key={slot}>{ACCESSORIES[id as AccessoryId]}</g> : null;
      })}
    </svg>
  );
}
