"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  POINT_REASONS,
  REWARDS,
  describeEvent,
  loadPoints,
  summarizePoints,
  type PointsData,
  type PointsSummary,
} from "@/lib/points";
import { Card, CardTitle } from "../_ui/ui";
import { useCountUp } from "./parts";

/** A bănuț: a small coin in the hamster's colours. Sized by its class (1em by default). */
export function Coin({ className = "h-[1em] w-[1em]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`inline-block shrink-0 ${className}`}>
      <circle cx="12" cy="12" r="10" fill="var(--color-fur)" stroke="var(--color-outline)" strokeWidth="2" />
      <circle cx="12" cy="12" r="6" fill="none" stroke="var(--color-outline)" strokeWidth="1.5" opacity="0.45" />
      <path d="M9 8.5c1.6-1.2 4.4-1.2 6 0" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; data: PointsData; summary: PointsSummary };

const HISTORY_SHORT = 5;
const DATE = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short" });

/** Balance, streak and history of the bănuți on your own profile (OC49). Only you see it. */
export function PointsCard() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    loadPoints(getSupabaseBrowserClient()).then(
      (data) => active && setState({ kind: "ready", data, summary: summarizePoints(data.events, new Date()) }),
      () => active && setState({ kind: "error" }),
    );
    return () => {
      active = false;
    };
  }, []);

  if (state.kind === "ready") return <PointsView data={state.data} summary={state.summary} />;
  return (
    <Card labelledBy="points-title">
      <CardTitle id="points-title">Bănuți</CardTitle>
      <p role="status" className="text-sm text-stone-500">
        {state.kind === "loading" ? "Se încarcă bănuții…" : "Nu am putut încărca bănuții. Încearcă din nou mai târziu."}
      </p>
    </Card>
  );
}

function PointsView({ data, summary }: { data: PointsData; summary: PointsSummary }) {
  const [showAll, setShowAll] = useState(false);
  const shown = useCountUp(summary.balance, 900);
  const { events } = data;
  const visible = showAll ? events : events.slice(0, HISTORY_SHORT);
  const streak = summary.streakWeeks;

  return (
    <Card labelledBy="points-title">
      <CardTitle
        id="points-title"
        aside={
          streak > 0 ? (
            <span className="rounded-full bg-butter px-2.5 py-0.5 text-xs font-semibold text-ink">
              {streak === 1 ? "1 săptămână" : `${streak} săptămâni`} la rând
            </span>
          ) : undefined
        }
      >
        Bănuți
      </CardTitle>
      <p className="flex items-center gap-2">
        <Coin className="h-9 w-9" />
        <span className="text-4xl font-bold tracking-tight tabular-nums" aria-hidden>
          {Math.round(shown)}
        </span>
        <span className="sr-only">{summary.balance}</span>
        <span className="text-sm text-stone-500">bănuți</span>
      </p>
      <p className="mt-1 text-xs text-stone-500">
        Se câștigă doar din ce faci offline, nimic pentru deschiderea aplicației. Istoricul îl vezi doar tu.
      </p>

      {events.length === 0 ? (
        <p className="mt-3 text-sm text-stone-500">Primii bănuți vin după prima activitate verificată cu codul.</p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-stone-100" aria-label="Istoricul bănuților">
          {visible.map((e) => {
            const d = describeEvent(e, data);
            const meta = [d.detail, DATE.format(new Date(e.created_at))].filter(Boolean).join(" · ");
            return (
              <li key={e.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium">{d.title}</span>
                  <span className="block truncate text-xs text-stone-500">{meta}</span>
                </span>
                <span className={`shrink-0 font-mono tabular-nums ${e.amount < 0 ? "text-stone-500" : "text-green-800"}`}>
                  {e.amount < 0 ? `−${Math.abs(e.amount)}` : `+${e.amount}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {events.length > HISTORY_SHORT && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="mt-1 text-xs font-medium text-emerald-700 underline"
        >
          {showAll ? "Arată mai puțin" : `Tot istoricul (${events.length})`}
        </button>
      )}

      <Link
        href="/magazin"
        className="mt-3 flex items-center justify-center gap-2 rounded-full border-2 border-ink px-4 py-2 text-sm font-bold text-ink transition hover:bg-stone-100"
      >
        <Coin /> Magazinul hamsterului
      </Link>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs font-medium text-stone-600">Cum se câștigă</summary>
        <ul className="mt-2 flex flex-col gap-1.5">
          {POINT_REASONS.map((r) => (
            <li key={r} className="flex justify-between gap-2">
              <span>
                {REWARDS[r].label}
                {REWARDS[r].note && <span className="block text-xs text-stone-400">{REWARDS[r].note}</span>}
              </span>
              <span className="font-mono tabular-nums text-green-800">+{REWARDS[r].points}</span>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}
