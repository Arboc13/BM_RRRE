"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatStart, loadMyActivities, missingForMinimum, type ActivityCard } from "@/lib/activities";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { EventThumb } from "../_ui/EventPhoto";
import { Card, CardTitle } from "../_ui/ui";
import { alertError, primaryButton } from "../_ui/styles";
import { StatusBadge } from "./_components/StatusBadge";
import { SeatBar } from "./_components/SeatBar";
import { loadMyParticipations, refreshStatuses, type MyParticipation } from "./data";
import { activityPhase, formatDuration, phaseLine, splitMyActivities } from "./logic";
import { useNow } from "./useNow";

interface Loaded {
  cards: ActivityCard[];
  mine: Map<string, MyParticipation>;
}

export function MyActivities() {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = useNow();

  useEffect(() => {
    let active = true;
    (async () => {
      const supabase = getSupabaseBrowserClient();
      await refreshStatuses(supabase);
      const { data: auth } = await supabase.auth.getSession();
      const cards = await loadMyActivities(supabase);
      const userId = auth.session?.user.id;
      const mine = userId
        ? await loadMyParticipations(supabase, userId, cards.map((c) => c.id)).catch(() => new Map())
        : new Map();
      return { cards, mine };
    })()
      .then((loaded) => active && setData(loaded))
      .catch(() => active && setError("Nu am putut încărca activitățile. Reîncarcă pagina."));
    return () => {
      active = false;
    };
  }, []);

  if (error) return <p className={alertError} role="alert">{error}</p>;
  if (!data) return <ListSkeleton />;

  const { upcoming, past } = splitMyActivities(data.cards, now);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card labelledBy="upcoming-title">
        <CardTitle id="upcoming-title" aside={<span className="text-sm text-stone-500 tabular-nums">{upcoming.length}</span>}>
          Urmează
        </CardTitle>
        {upcoming.length === 0 ? (
          <div className="flex flex-col items-start gap-4 py-4">
            <p className="text-stone-600">Nu ești înscris la nimic deocamdată. Avem propuneri noi în fiecare zi.</p>
            <Link href="/feed" className={`${primaryButton} w-auto`}>
              Vezi propunerile de azi
            </Link>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {upcoming.map((c, i) => (
              <li key={c.id} className="oc-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
                <UpcomingItem card={c} now={now} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card labelledBy="past-title">
        <CardTitle id="past-title" aside={<span className="text-sm text-stone-500 tabular-nums">{past.length}</span>}>
          Au trecut
        </CardTitle>
        {past.length === 0 ? (
          <p className="py-4 text-stone-600">Încă nicio activitate încheiată. Prima e cea mai grea.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-stone-100">
            {past.map((c) => (
              <li key={c.id}>
                <PastItem card={c} mine={data.mine.get(c.id)} now={now} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function UpcomingItem({ card, now }: { card: ActivityCard; now: Date }) {
  const phase = activityPhase(card, now);
  const missing = missingForMinimum(card);
  return (
    <Link
      href={`/activity/${card.id}`}
      className="group oc-lift flex flex-col gap-3 rounded-2xl border border-stone-200/70 bg-white/90 p-4 transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-3">
          <EventThumb card={card} className={`h-16 w-16 ${card.status === "cancelled" ? "grayscale" : ""}`} />
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{card.title}</p>
            <p className="text-sm text-stone-600">
              {formatStart(card.starts_at, now)} · {formatDuration(card.duration_minutes)}
              {card.place_name && ` · ${card.place_name}`}
            </p>
          </div>
        </div>
        <StatusBadge status={card.status} />
      </div>
      {card.status === "cancelled" ? (
        <p className="text-sm text-stone-600">Nu s-au adunat destui oameni. Nu pierzi nimic.</p>
      ) : (
        <>
          <SeatBar joined={card.joined_count} min={card.min_participants} max={card.max_participants} compact />
          <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className={`font-medium ${phase.kind === "now" ? "text-green-700" : "text-stone-800"}`}>
              {phaseLine(phase, now)}
            </span>
            {card.status === "open" && missing > 0 && (
              <span className="text-amber-800">{missing === 1 ? "mai lipsește 1 om" : `mai lipsesc ${missing} oameni`}</span>
            )}
          </p>
        </>
      )}
    </Link>
  );
}

function PastItem({ card, mine, now }: { card: ActivityCard; mine: MyParticipation | undefined; now: Date }) {
  return (
    <Link
      href={`/activity/${card.id}`}
      className="group flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition hover:bg-white/80 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-green-700"
    >
      <EventThumb card={card} className="h-10 w-10 grayscale-[40%]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{card.title}</span>
        <span className="block text-sm text-stone-500">
          {formatStart(card.starts_at, now)}
          {mine?.no_show && <span className="ml-2 text-rose-700">absență neanunțată</span>}
          {mine?.confirmed_at && <span className="ml-2 text-green-700">ai confirmat cu codul</span>}
        </span>
      </span>
      <StatusBadge status={card.status} />
    </Link>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" aria-busy="true" aria-label="Se încarcă">
      {[0, 1].map((i) => (
        <div key={i} className="h-64 animate-pulse rounded-2xl bg-white/60 motion-reduce:animate-none" />
      ))}
    </div>
  );
}
