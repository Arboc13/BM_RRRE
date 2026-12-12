"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatStart, type Suggestion } from "@/lib/activities";
import {
  countdown,
  dayLabel,
  finishChallenge,
  loadBonusSuggestions,
  loadLatestChallenge,
  type Challenge,
} from "@/lib/challenge";
import { formatMinutes } from "@/lib/habits";
import { localDay } from "@/lib/usage";
import { useNow } from "@/app/activity/useNow";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { PhoneOffIcon } from "@/app/_ui/icons";
import { Card, CardTitle } from "@/app/_ui/ui";
import BonusBadge from "./BonusBadge";

/** Bonus activities still ahead (the feed already shows today's in the list). */
async function upcomingBonus(supabase: SupabaseClient, c: Challenge | null): Promise<Suggestion[]> {
  return c?.status === "succeeded" && c.bonus_day > localDay(new Date()) ? loadBonusSuggestions(supabase, c.bonus_day) : [];
}

/**
 * Entry point to the "no phone" challenge on the feed: the running countdown, the bonus won
 * (with tomorrow's bonus activities), or an invitation. When a running challenge has ended it
 * settles it here too (once), and calls `onBonus` on success so the feed can reload.
 */
export default function ChallengeBanner({ onBonus }: { onBonus?: () => void }) {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [upcoming, setUpcoming] = useState<Suggestion[]>([]);
  const [ready, setReady] = useState(false);
  const settledFor = useRef<string | null>(null);
  const running = challenge?.status === "accepted";
  const now = useNow(30_000, running);
  const ended = running && challenge ? countdown(new Date(challenge.window_end), now).done : false;

  useEffect(() => {
    let alive = true;
    const supabase = getSupabaseBrowserClient();
    loadLatestChallenge(supabase)
      .then(async (c) => {
        const list = await upcomingBonus(supabase, c);
        if (!alive) return;
        setChallenge(c);
        setUpcoming(list);
        setReady(true);
      })
      .catch(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  // The window is over: check the phone data once (a pending result stays "accepted").
  useEffect(() => {
    if (!ended || !challenge || settledFor.current === challenge.id) return;
    let alive = true;
    settledFor.current = challenge.id;
    const supabase = getSupabaseBrowserClient();
    finishChallenge(supabase, challenge.id)
      .then(async (c) => {
        const list = await upcomingBonus(supabase, c);
        if (!alive) return;
        setUpcoming(list);
        setChallenge(c);
        if (c.status === "succeeded") onBonus?.();
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [ended, challenge, onBonus]);

  if (!ready) return null;

  if (running && challenge) {
    const left = countdown(new Date(challenge.window_end), now);
    return (
      <Card className="border-green-200/80" labelledBy="feed-challenge">
        <CardTitle id="feed-challenge">{left.done ? "Așteptăm datele de pe telefon" : "Provocare în desfășurare"}</CardTitle>
        <p className="text-sm text-stone-700">
          {left.done
            ? "Intervalul s-a terminat. Rezultatul apare după ce telefonul trimite datele."
            : `Fără telefon încă ${formatMinutes(Math.ceil(left.totalSeconds / 60))}.`}
        </p>
        <Link href="/provocare" className="mt-3 inline-block text-sm font-semibold text-green-800 underline-offset-2 hover:underline">
          Deschide provocarea →
        </Link>
      </Card>
    );
  }

  if (challenge?.status === "succeeded" && upcoming.length > 0) {
    const when = dayLabel(challenge.bonus_day, now);
    return (
      <Card labelledBy="feed-challenge">
        <CardTitle id="feed-challenge" aside={<BonusBadge />}>
          Bonus {when}
        </CardTitle>
        <p className="mb-3 text-sm text-stone-700">Ai reușit provocarea fără telefon: {when} ai 7 activități în loc de 5.</p>
        <ul className="flex flex-col gap-2">
          {upcoming.map((s) => (
            <li key={s.card.id}>
              <Link
                href={`/activity/${s.card.id}`}
                className="oc-lift flex flex-col gap-0.5 rounded-xl border border-stone-200/80 bg-white/60 px-3 py-2 hover:bg-white"
              >
                <span className="text-xs tabular-nums text-stone-500">{formatStart(s.card.starts_at)}</span>
                <span className="line-clamp-1 text-sm font-medium text-stone-900">{s.card.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <Link
      href="/provocare"
      className="oc-lift group flex items-center gap-3 rounded-2xl border border-white/70 bg-white/80 p-4 shadow-sm shadow-stone-900/5 backdrop-blur hover:bg-white"
    >
      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-xl">
        <PhoneOffIcon />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-stone-900">Provocarea „fără telefon”</span>
        <span className="block text-xs text-stone-600">Lasă telefonul deoparte și primești mâine 2 activități în plus.</span>
      </span>
      <span aria-hidden className="text-stone-400 transition group-hover:translate-x-0.5">
        →
      </span>
    </Link>
  );
}
