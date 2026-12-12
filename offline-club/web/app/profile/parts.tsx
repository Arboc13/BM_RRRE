"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ClockIcon, MedalIcon, PeopleIcon, SparkleIcon, SproutIcon, TrophyIcon } from "@/app/_ui/icons";
import Link from "next/link";
import { TRUST_LEVEL_LABELS, type Badge, type TrustLevel } from "@/lib/trust";
import type { TagCount } from "@/lib/profile";
import { Card } from "../_ui/ui";

/* Small pieces shared by your own profile and other people's profiles. */

const AVATAR_COLORS = [
  "bg-amber-200 text-amber-900",
  "bg-sky-200 text-sky-900",
  "bg-rose-200 text-rose-900",
  "bg-violet-200 text-violet-900",
  "bg-teal-200 text-teal-900",
  "bg-lime-200 text-lime-900",
];

export function Avatar({ id, name, size = "md" }: { id: string; name: string; size?: "sm" | "md" | "xl" }) {
  const color = AVATAR_COLORS[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % AVATAR_COLORS.length];
  const dims = size === "xl" ? "h-16 w-16 text-2xl" : size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-4 ring-white ${color} ${dims}`}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

const LEVEL_STYLES: Record<TrustLevel, string> = {
  new: "bg-stone-100 text-stone-700",
  verified: "bg-sky-50 text-sky-800",
  trusted: "bg-green-50 text-green-800",
  core: "bg-amber-50 text-amber-800",
};

/** Only the level, never the number. */
export function LevelChip({ level }: { level: TrustLevel }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${LEVEL_STYLES[level]}`}>
      {TRUST_LEVEL_LABELS[level]}
    </span>
  );
}

const BADGE_ICONS: Record<string, ReactNode> = {
  first_activity: <SproutIcon />,
  activities_5: <MedalIcon />,
  activities_10: <TrophyIcon />,
  first_friend: <PeopleIcon />,
  hours_5: <ClockIcon />,
};

export function BadgeGrid({ badges, empty }: { badges: Badge[]; empty: string }) {
  if (badges.length === 0) return <p className="text-sm text-stone-500">{empty}</p>;
  return (
    <ul className="grid grid-cols-3 gap-2">
      {badges.map((b, i) => (
        <li
          key={b.key}
          className="oc-pop oc-lift flex flex-col items-center gap-1 rounded-xl bg-amber-50 p-3 text-center"
          style={{ animationDelay: `${i * 70}ms` }}
        >
          <span className="text-2xl" aria-hidden>
            {BADGE_ICONS[b.key] ?? <SparkleIcon />}
          </span>
          <span className="text-xs leading-tight text-stone-700">{b.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Impression tags; with counts only on your own profile. */
export function TagList({ tags, showCounts, empty }: { tags: TagCount[]; showCounts: boolean; empty: string }) {
  if (tags.length === 0) return <p className="text-sm text-stone-500">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {tags.map((t) => (
        <li key={t.key} className="rounded-full bg-emerald-50 px-3 py-1 text-sm text-emerald-900">
          {t.label}
          {showCounts && <span className="ml-1 font-semibold tabular-nums">×{t.count}</span>}
        </li>
      ))}
    </ul>
  );
}

export function Chips({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-stone-500">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((h) => (
        <li key={h} className="rounded-full border border-stone-200 bg-white px-3 py-1 text-sm text-stone-700">
          {h}
        </li>
      ))}
    </ul>
  );
}

export function Loading() {
  return (
    <p role="status" className="py-16 text-center text-sm text-stone-500">
      Se încarcă profilul…
    </p>
  );
}

export function ProblemCard({ title }: { title: string }) {
  return (
    <Card className="mx-auto mt-8 max-w-lg text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <Link href="/feed" className="mt-3 inline-block font-medium text-emerald-700 underline">
        Înapoi la sugestiile de azi
      </Link>
    </Card>
  );
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    const frame = requestAnimationFrame(update);
    media.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", update);
    };
  }, []);
  return reduced;
}

/** Counts up from 0 to `target` (ease-out). Jumps straight there with reduced motion. */
export function useCountUp(target: number, durationMs = 1200): number {
  const [value, setValue] = useState(0);
  const shown = useRef(0);
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const begin = shown.current;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = reduced ? 1 : Math.min(1, (now - start) / durationMs);
      const next = begin + (target - begin) * (1 - (1 - t) ** 3);
      shown.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, durationMs]);
  return value;
}

const WHEN = new Intl.DateTimeFormat("ro-RO", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

/** "joi, 17 decembrie, 18:30". */
export function formatWhen(iso: string): string {
  return WHEN.format(new Date(iso));
}
