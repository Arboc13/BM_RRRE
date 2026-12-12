"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatStart, type Suggestion } from "@/lib/activities";
import {
  countdown,
  dayLabel,
  loadBonusSuggestions,
  loadLatestChallenge,
  localDay,
  type Challenge,
} from "@/lib/challenge";
import { formatMinutes } from "@/lib/habits";
import { useNow } from "@/lib/challenge/useNow";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardTitle } from "@/app/_ui/ui";
import BonusBadge from "./BonusBadge";

/**
 * Entry point to the "no phone" challenge on the feed: the running countdown, the bonus won
 * (with tomorrow's bonus activities), or an invitation.
 */
export default function ChallengeBanner() {
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [upcoming, setUpcoming] = useState<Suggestion[]>([]);
  const [ready, setReady] = useState(false);
  const running = challenge?.status === "accepted";
  const now = useNow(running, 30_000);

  useEffect(() => {
    let alive = true;
    const supabase = getSupabaseBrowserClient();
    loadLatestChallenge(supabase)
      .then(async (c) => {
        // Bonus activities still ahead (the feed already shows today's in the list).
        const list =
          c?.status === "succeeded" && c.bonus_day > localDay() ? await loadBonusSuggestions(supabase, c.bonus_day) : [];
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

  if (!ready) return null;

  if (running && challenge) {
    const left = countdown(new Date(challenge.window_end), now);
    return (
      <Card className="border-green-200/80" labelledBy="feed-challenge">
        <CardTitle id="feed-challenge">Provocare în desfășurare</CardTitle>
        <p className="text-sm text-stone-700">
          {left.done ? "Intervalul s-a terminat. Vezi dacă ai reușit." : `Fără telefon încă ${formatMinutes(Math.ceil(left.totalSeconds / 60))}.`}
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
        📵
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
