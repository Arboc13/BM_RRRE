"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  POINT_REASONS,
  REWARDS,
  claimStreakCelebration,
  daysWord,
  describeEvent,
  isMilestone,
  loadPoints,
  nextMilestone,
  roPlural,
  streakBonus,
  summarizePoints,
  type PointsData,
  type PointsSummary,
  type StreakCelebrationData,
} from "@/lib/points";
import { Card, CardTitle, Confetti } from "../_ui/ui";
import { PeopleIcon, TrophyIcon } from "../_ui/icons";
import { useCountUp } from "./parts";
import { Flame, StreakCelebration, TrailStep } from "./streak";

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

/**
 * The streak of days in a row with an outing (OC75): flame and count, what tomorrow pays, the
 * last 7 days as a paw trail, the next goal and the record. Confetti on the day you reach a goal.
 */
function StreakPanel({ summary }: { summary: PointsSummary }) {
  const { streakDays: days, bestStreakDays: best, outingToday, trail } = summary;
  const next = days + 1;
  const goal = nextMilestone(days);
  const progress = (days / goal.target) * 100;
  const celebrate = outingToday && isMilestone(days);
  const upTo = REWARDS.streak_day.upTo;
  const message = outingToday
    ? `Ai ieșit azi. Mâine e ziua ${next}: +${streakBonus(next)} bănuți.`
    : days > 0
      ? `Ieși azi și ajungi la ${next} ${daysWord(next)} (+${streakBonus(next)} bănuți). Dacă sari peste azi, o iei de la zero.`
      : best > 0
        ? `Pornește un streak nou: +${streakBonus(1)} bănuți în prima zi, apoi tot mai mult, până la +${upTo} pe zi.`
        : `Mergi la o activitate și confirmă cu codul: așa pornești un streak. +${streakBonus(1)} în prima zi, până la +${upTo} pe zi.`;

  return (
    <div
      role="group"
      aria-label="Zile la rând cu o ieșire"
      className={`relative mt-3 overflow-hidden rounded-2xl p-4 ${outingToday ? "bg-butter/60" : "bg-stone-100"}`}
    >
      {celebrate && <Confetti key={`confetti-${days}`} pieces={24} />}
      <div className="flex items-center gap-3">
        <span key={`flame-${days}-${outingToday}`} className={outingToday ? "oc-pop" : ""}>
          <Flame className="h-12 w-12" lit={outingToday} flicker />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-1.5">
            <span className="text-4xl font-bold leading-none tabular-nums">{days}</span>
            <span className="text-sm font-semibold text-stone-600">{daysWord(days)} la rând</span>
          </p>
        </div>
        {outingToday ? (
          <span className="shrink-0 rounded-full bg-green-100 px-2.5 py-1 text-xs font-bold text-green-800">✓ Bifat azi</span>
        ) : days > 0 ? (
          <span className="shrink-0 rounded-full bg-blush/70 px-2.5 py-1 text-xs font-bold text-outline">Ieși azi</span>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-stone-700">{message}</p>

      {celebrate && (
        <p className="oc-pop mt-3 rounded-xl bg-white px-3 py-2 text-center text-sm font-bold">
          Prag atins: {days} {daysWord(days)} la rând!
        </p>
      )}

      <ol className="mt-3 grid grid-cols-7" aria-label="Ultimele 7 zile">
        {trail.map((d, i) => (
          <TrailStep key={d.key} day={d} first={i === 0} />
        ))}
      </ol>

      <div className="mt-3">
        <p className="flex justify-between gap-2 text-xs">
          <span className="font-semibold">
            Următorul prag: {goal.target} {daysWord(goal.target)}
          </span>
          <span className="text-stone-500">
            încă {goal.left} {daysWord(goal.left)}
          </span>
        </p>
        <div
          className="mt-1 h-2 overflow-hidden rounded-full bg-white"
          role="progressbar"
          aria-label="Până la următorul prag"
          aria-valuemin={0}
          aria-valuemax={goal.target}
          aria-valuenow={days}
        >
          <div key={`bar-${days}`} className="oc-grow-x h-full rounded-full bg-fur" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {best > 0 && (
        <p className="mt-2 flex items-center gap-1 text-xs text-stone-500">
          <TrophyIcon className="h-3.5 w-3.5" aria-hidden />
          Recordul tău: {best} {daysWord(best)}
          {best === days && days > 1 && " — chiar streak-ul de acum"}
        </p>
      )}
    </div>
  );
}

/** How often you met up with people, and how many of them were new (OC75). */
function MeetupsRow({ summary }: { summary: PointsSummary }) {
  const { meetups, peopleMet } = summary;
  return (
    <div className="mt-2 flex items-center gap-3 rounded-2xl bg-mint/50 px-4 py-3">
      <PeopleIcon className="h-6 w-6 shrink-0 text-ink" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">
        <span className="font-bold tabular-nums">{meetups}</span> {roPlural(meetups, "întâlnire", "întâlniri")}
        {peopleMet > 0 && (
          <span className="text-stone-600">
            {" "}
            · {peopleMet === 1 ? "un om nou" : `${peopleMet} ${roPlural(peopleMet, "om nou", "oameni noi")}`}
          </span>
        )}
        <span className="block text-xs text-stone-600">
          +{REWARDS.met_up.points} pentru fiecare om cu care te vezi, +{REWARDS.first_meeting.points} în plus pentru
          cineva nou
        </span>
      </p>
    </div>
  );
}

function StreakAndMeetups({ summary }: { summary: PointsSummary }) {
  return (
    <>
      <StreakPanel summary={summary} />
      <MeetupsRow summary={summary} />
    </>
  );
}

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; data: PointsData; summary: PointsSummary; celebration: StreakCelebrationData | null };

const HISTORY_SHORT = 5;
const DATE = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short" });

/** Balance, streak and history of the bănuți on your own profile (OC49). Only you see it. */
export function PointsCard() {
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();
    Promise.all([loadPoints(supabase), supabase.auth.getSession()]).then(
      ([data, { data: auth }]) => {
        if (!active) return;
        const summary = summarizePoints(data.events, new Date());
        // OC75: the streak animation, once, if the streak went up since you last saw it.
        const userId = auth.session?.user.id;
        const celebration = userId ? claimStreakCelebration(userId, summary) : null;
        setState({ kind: "ready", data, summary, celebration });
      },
      () => active && setState({ kind: "error" }),
    );
    return () => {
      active = false;
    };
  }, []);

  if (state.kind === "ready") {
    const { celebration } = state;
    return (
      <>
        {celebration && <StreakCelebration {...celebration} onClose={() => setState({ ...state, celebration: null })} />}
        <PointsView data={state.data} summary={state.summary} />
      </>
    );
  }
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
