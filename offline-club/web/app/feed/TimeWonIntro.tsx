"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { loadTimeWon, splitMinutes } from "@/lib/challenge";
import { useDialogFocus } from "@/app/_ui/useDialogFocus";
import { useReducedMotion } from "@/app/_ui/useReducedMotion";
import { formatMinutes } from "@/lib/habits";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ClockIcon, CloseIcon, SproutIcon } from "@/app/_ui/icons";
import { Card } from "@/app/_ui/ui";
import { useCountUp } from "@/app/profile/parts";

/** Shown once per browser session per user (docs/flux.md, "La deschidere"). */
const SESSION_PREFIX = "oc-time-won-intro";
const COUNT_MS = 1500;
const SHOW_MS = 2500;

function readSeen(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) === "1";
  } catch {
    return false; // Storage blocked: show it, it is short.
  }
}

function markSeen(key: string) {
  try {
    window.sessionStorage.setItem(key, "1");
  } catch {
    // Ignore: worst case it shows again.
  }
}

/**
 * Short full-screen intro with the time won offline (verified activities), counting up.
 * Click, Escape or the button skip it. With reduced motion there is no overlay: a static line instead.
 */
export default function TimeWonIntro() {
  const [minutes, setMinutes] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    let alive = true;
    const supabase = getSupabaseBrowserClient();
    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        const uid = data.session?.user.id;
        if (!alive || !uid) return;
        const key = `${SESSION_PREFIX}:${uid}`;
        if (readSeen(key)) return;
        const m = await loadTimeWon(supabase);
        if (!alive || readSeen(key)) return;
        markSeen(key);
        setMinutes(m);
        setOpen(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const close = useCallback(() => setOpen(false), []);

  if (minutes === null || !open) return null;
  if (reducedMotion) return <StaticLine minutes={minutes} onClose={close} />;
  return <Overlay minutes={minutes} onClose={close} />;
}

function message(minutes: number): string {
  return minutes > 0
    ? `Ai câștigat ${formatMinutes(minutes)} offline, în activități cu oameni reali în loc de telefon.`
    : "Încă n-ai strâns timp offline. Prima activitate de azi poate fi începutul.";
}

function Overlay({ minutes, onClose }: { minutes: number; onClose: () => void }) {
  const titleId = useId();
  const ref = useDialogFocus(true, onClose);
  const shown = useCountUp(minutes, COUNT_MS);

  useEffect(() => {
    const timer = window.setTimeout(onClose, SHOW_MS);
    return () => window.clearTimeout(timer);
  }, [onClose]);

  const { hours, minutes: mins } = splitMinutes(shown);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onClick={onClose}
      className="oc-fade-up fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-6 bg-stone-50/95 p-6 text-center outline-none backdrop-blur-md"
    >
      <p id={titleId} className="sr-only">
        {message(minutes)}
      </p>
      <p aria-hidden className="text-sm font-semibold uppercase tracking-wide text-stone-500">
        Timp câștigat offline
      </p>
      {minutes > 0 ? (
        <p aria-hidden className="oc-pop flex items-end justify-center gap-4 font-bold tabular-nums tracking-tight text-stone-900">
          <span className="flex flex-col items-center">
            <span className="text-7xl sm:text-9xl">{hours}</span>
            <span className="text-base font-medium text-stone-500">{hours === 1 ? "oră" : "ore"}</span>
          </span>
          <span className="flex flex-col items-center">
            <span className="text-7xl sm:text-9xl">{String(mins).padStart(2, "0")}</span>
            <span className="text-base font-medium text-stone-500">minute</span>
          </span>
        </p>
      ) : (
        <p aria-hidden className="oc-pop max-w-md text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
          <span className="oc-bob mb-3 block text-6xl text-green-700">
            <SproutIcon />
          </span>
          Prima ta oră offline te așteaptă azi.
        </p>
      )}
      <p aria-hidden className="max-w-md text-stone-600">
        {minutes > 0 ? "În activități cu oameni reali, în loc de telefon." : "Alege o activitate și începe să aduni timp offline."}
      </p>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="rounded-full px-4 py-2 text-sm font-medium text-stone-500 underline-offset-2 hover:text-stone-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
      >
        Sari peste
      </button>
    </div>
  );
}

function StaticLine({ minutes, onClose }: { minutes: number; onClose: () => void }) {
  return (
    <Card className="mb-6 flex items-center justify-between gap-4">
      <p className="text-stone-700" role="status">
        <span aria-hidden className="mr-2">
          {minutes > 0 ? <ClockIcon /> : <SproutIcon />}
        </span>
        {message(minutes)}
      </p>
      <button
        type="button"
        onClick={onClose}
        aria-label="Ascunde"
        className="shrink-0 rounded-full px-3 py-1 text-sm text-stone-500 hover:bg-white hover:text-stone-800"
      >
        <CloseIcon />
      </button>
    </Card>
  );
}
