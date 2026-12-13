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
import { PeopleIcon } from "../_ui/icons";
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

/** A small flame for the streak of days in a row (no emoji, OC46). */
function Flame({ className = "h-[1em] w-[1em]", lit = true }: { className?: string; lit?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`inline-block shrink-0 ${className}`}>
      <path
        d="M12 2.5c.6 3.2 4.5 5.4 4.5 10a4.5 4.5 0 0 1-9 0c0-2 .9-3.4 2-4.5.2 1.6 1 2.6 2 3 0-3.2-1-5.9.5-8.5Z"
        fill={lit ? "var(--color-fur)" : "#e7e5e4"}
        stroke={lit ? "var(--color-outline)" : "#a8a29e"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M12 13.5c1.4 1 2 2.1 2 3.2a2 2 0 0 1-4 0c0-1.2.8-2.2 2-3.2Z" fill={lit ? "var(--color-butter)" : "#fafaf9"} />
    </svg>
  );
}

/** Days in a row with an outing (and the record), and how often you met up with people (OC75). */
function StreakAndMeetups({ summary }: { summary: PointsSummary }) {
  const { streakDays: days, bestStreakDays: best, outingToday, meetups, peopleMet } = summary;
  const hint =
    days === 0
      ? "Mergi la o activitate și confirmă cu codul ca să pornești un streak."
      : outingToday
        ? "Ai ieșit și azi, streak-ul e în siguranță."
        : "Ieși și azi ca să nu pierzi streak-ul.";

  return (
    <div className="mt-3 grid grid-cols-2 gap-2" aria-label="Streak și întâlniri">
      <div className={`rounded-2xl p-3 ${days > 0 ? "bg-butter/60" : "bg-stone-100"}`}>
        <p className="flex items-center gap-1.5">
          <Flame className="h-6 w-6" lit={days > 0} />
          <span className="text-2xl font-bold tabular-nums">{days}</span>
          <span className="text-xs font-medium text-stone-600">{days === 1 ? "zi la rând" : "zile la rând"}</span>
        </p>
        <p className="mt-1 text-xs text-stone-600">{hint}</p>
        {best > days && (
          <p className="mt-0.5 text-xs text-stone-500">Recordul tău: {best === 1 ? "o zi" : `${best} zile`}</p>
        )}
      </div>
      <div className="rounded-2xl bg-mint/50 p-3">
        <p className="flex items-center gap-1.5">
          <PeopleIcon className="h-5 w-5 text-ink" aria-hidden />
          <span className="text-2xl font-bold tabular-nums">{meetups}</span>
          <span className="text-xs font-medium text-stone-600">{meetups === 1 ? "întâlnire" : "întâlniri"}</span>
        </p>
        <p className="mt-1 text-xs text-stone-600">
          +{REWARDS.met_up.points} pentru fiecare om cu care te vezi
          {peopleMet > 0 && `, ${peopleMet === 1 ? "un om nou" : `${peopleMet} oameni noi`} până acum`}.
        </p>
      </div>
    </div>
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

      <StreakAndMeetups summary={summary} />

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
              <span className="shrink-0 font-mono tabular-nums text-green-800">
                +{REWARDS[r].points}
                {"upTo" in REWARDS[r] && `–${REWARDS[r].upTo}`}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}
