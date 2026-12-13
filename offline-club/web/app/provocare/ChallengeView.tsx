"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { formatStart, type Suggestion } from "@/lib/activities";
import { formatWindow, HABIT_CATEGORY_LABELS } from "@/lib/habits";
import {
  CHALLENGE_BONUS_COUNT,
  CHALLENGE_TOLERANCE_MINUTES,
  ChallengeError,
  challengeTrigger,
  challengeWindow,
  countdown,
  countdownAnnouncement,
  dayLabel,
  finishChallenge,
  formatCountdown,
  formatUntil,
  hasPairedPhone,
  loadBonusSuggestions,
  loadChallengeContext,
  loadDemoMode,
  loadLatestChallenge,
  offerChallenge,
  respondChallenge,
  simulateChallengeSuccess,
  type Challenge,
  type ChallengeContext,
} from "@/lib/challenge";
import { REWARDS } from "@/lib/points";
import { Coin } from "@/app/profile/PointsCard";
import { useNow } from "@/app/activity/useNow";
import { useReducedMotion } from "@/app/_ui/useReducedMotion";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { PhoneIcon, PhoneOffIcon, TrophyIcon } from "@/app/_ui/icons";
import { Card, CardTitle, Confetti, PageTitle } from "@/app/_ui/ui";
import { alertError, alertInfo, primaryButton, secondaryButton } from "@/app/_ui/styles";
import BonusBadge from "@/app/feed/BonusBadge";
import ChallengeDialog from "./ChallengeDialog";
import { GetAppCta } from "@/app/conectare/GetAppCta";

type Ready = { status: "ready"; context: ChallengeContext; demo: boolean; paired: boolean };
type Load = { status: "loading" } | { status: "error" } | Ready;

/** Everything the page needs; demo = the simulate buttons may be shown (demo_mode() in the DB). */
async function loadPage(): Promise<[Ready, Challenge | null]> {
  const supabase = getSupabaseBrowserClient();
  const [context, latest, demo, paired] = await Promise.all([
    loadChallengeContext(supabase),
    loadLatestChallenge(supabase),
    loadDemoMode(supabase),
    hasPairedPhone(supabase),
  ]);
  return [{ status: "ready", context, demo, paired }, latest];
}

const LOAD_ERROR = "Nu am putut încărca provocarea. Verifică internetul și încearcă din nou.";
const demoBadge = "rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900";

const pad = (n: number) => String(n).padStart(2, "0");

/** Earliest window_end that respond_challenge (migration 0022) will still accept. */
function minAcceptableEnd(now: Date): number {
  const next = new Date(now);
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 2);
  return next.getTime();
}

/** Why the challenge would appear now, in words. */
function triggerText(context: ChallengeContext, now: Date, demo: boolean): string {
  const trigger = challengeTrigger({ now, ...context });
  if (trigger === "after_max_hour") {
    return `E trecut de ora ta maximă (${pad(context.maxActivityHour % 24)}:00). E momentul perfect să lași telefonul până dimineață.`;
  }
  const w = challengeWindow({ now, ...context });
  if (trigger === "no_activity" && w.habit) {
    return `De obicei acum stai pe ${HABIT_CATEGORY_LABELS[w.habit.category].toLowerCase()} (${formatWindow(w.habit)}) și azi nu avem nicio activitate potrivită în intervalul ăsta.`;
  }
  const base = "Provocarea apare când stai pe telefon după ora ta maximă sau când în intervalul tău problematic nu avem nicio activitate pentru tine.";
  return demo ? `${base} Pentru demo o poți porni oricând.` : base;
}

export default function ChallengeView() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [bonus, setBonus] = useState<Suggestion[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();
  const heading = useRef<HTMLHeadingElement | null>(null);
  const section = useRef<HTMLDivElement | null>(null);
  const finishedFor = useRef<string | null>(null);
  const [focusResult, setFocusResult] = useState(false);

  const running = challenge?.status === "accepted";
  const now = useNow(1000, running || challenge?.status === "offered");

  const showBonus = useCallback(async (c: Challenge) => {
    if (c.status !== "succeeded") return;
    const list = await loadBonusSuggestions(getSupabaseBrowserClient(), c.bonus_day).catch(() => []);
    setBonus(list);
  }, []);

  const loadAll = useCallback(async () => {
    const [ready, latest] = await loadPage();
    setChallenge(latest);
    setLoad(ready);
    if (latest) await showBonus(latest);
  }, [showBonus]);

  useEffect(() => {
    let active = true;
    loadPage()
      .then(([ready, latest]) => {
        if (!active) return;
        setChallenge(latest);
        setLoad(ready);
        if (latest) void showBonus(latest);
      })
      .catch(() => {
        if (active) setLoad({ status: "error" });
      });
    return () => {
      active = false;
    };
  }, [showBonus]);

  const act = useCallback(
    async (label: string, run: () => Promise<Challenge>, after?: (c: Challenge) => void) => {
      setBusy(label);
      setError(null);
      setNotice(null);
      try {
        const c = await run();
        setChallenge(c);
        await showBonus(c);
        setFocusResult(true);
        after?.(c);
      } catch (err) {
        setError(err instanceof ChallengeError ? err.message : "Nu am reușit. Încearcă din nou.");
      } finally {
        setBusy(null);
      }
    },
    [showBonus],
  );

  const ended = running && challenge ? countdown(new Date(challenge.window_end), now).done : false;

  // At the end of the window, check the phone use once.
  useEffect(() => {
    if (!ended || !challenge || busy !== null || finishedFor.current === challenge.id) return;
    finishedFor.current = challenge.id;
    void act("finish", () => finishChallenge(getSupabaseBrowserClient(), challenge.id));
  }, [ended, challenge, busy, act]);

  if (load.status === "loading") {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle eyebrow="Provocare" title="Fără telefon" />
        <div aria-busy="true" className="h-64 animate-pulse rounded-3xl bg-white/70 motion-reduce:animate-none" />
        <span className="sr-only" role="status">
          Se încarcă provocarea…
        </span>
      </div>
    );
  }

  if (load.status === "error") {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle eyebrow="Provocare" title="Fără telefon" />
        <Card className="max-w-xl">
          <p role="alert" className={alertError}>
            {LOAD_ERROR}
          </p>
          <button
            type="button"
            className={`${secondaryButton} mt-4 sm:w-auto`}
            onClick={() => {
              setLoad({ status: "loading" });
              loadAll().catch(() => setLoad({ status: "error" }));
            }}
          >
            Încearcă din nou
          </button>
        </Card>
      </div>
    );
  }

  const { context, demo, paired } = load;
  const supabase = getSupabaseBrowserClient();

  const offer = () => {
    const at = new Date();
    const w = challengeWindow({ now: at, ...context });
    void act("offer", () => offerChallenge(supabase, w.kind === "window" ? w.endsAt : undefined));
  };

  const canStart = paired || demo;
  const dialogOpen = challenge?.status === "offered" && new Date(challenge.window_end).getTime() >= minAcceptableEnd(now);
  const status = challenge?.status ?? null;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle eyebrow="Provocare" title="Fără telefon">
        Lași telefonul deoparte până la sfârșitul intervalului (sau până dimineață) și primești mâine {CHALLENGE_BONUS_COUNT}{" "}
        activități în plus. E opțională: o accepți doar dacă vrei.
      </PageTitle>

      <div aria-live="polite" className="sr-only">
        {notice}
      </div>

      {error && !dialogOpen && (
        <p role="alert" className={`${alertError} max-w-2xl`}>
          {error}
        </p>
      )}

      <div ref={section} tabIndex={-1} className="outline-none">
        {running && challenge ? (
          <Running
            challenge={challenge}
            now={now}
            busy={busy}
            demo={demo}
            onCheck={() => void act("check", () => finishChallenge(supabase, challenge.id), (c) => {
              if (c.status !== "accepted") return;
              setNotice(
                new Date(c.window_end) <= new Date()
                  ? "Încă n-au venit datele de pe telefon. Mai verifică puțin mai târziu."
                  : `Până acum: ${c.used_minutes ?? 0} min pe telefon. Ține-o tot așa!`,
              );
            })}
            onSimulate={() => void act("simulate", () => simulateChallengeSuccess(supabase, challenge.id))}
          />
        ) : status === "succeeded" && challenge ? (
          <Success
            challenge={challenge}
            bonus={bonus}
            reducedMotion={reducedMotion}
            headingRef={heading}
            focus={focusResult}
            now={now}
            demo={demo}
            canStart={canStart}
            onAgain={offer}
            busy={busy}
          />
        ) : status === "failed" && challenge ? (
          <Failed challenge={challenge} headingRef={heading} focus={focusResult} canStart={canStart} onAgain={offer} busy={busy} />
        ) : (
          <Start
            text={triggerText(context, now, demo)}
            demo={demo}
            canStart={canStart}
            declined={status === "declined"}
            busy={busy}
            onOffer={offer}
          />
        )}
      </div>

      {dialogOpen && challenge && (
        <ChallengeDialog
          until={formatUntil(new Date(challenge.window_end), now)}
          busy={busy}
          error={error}
          returnFocus={section}
          onAccept={() => void act("accept", () => respondChallenge(supabase, challenge.id, true), () =>
            setNotice("Provocare acceptată. Numărătoarea a început."),
          )}
          onDecline={() => void act("decline", () => respondChallenge(supabase, challenge.id, false))}
        />
      )}

      <p className="text-sm text-stone-500">
        <Link href="/feed" className="font-medium text-green-800 underline-offset-2 hover:underline">
          ← Înapoi la activitățile de azi
        </Link>
      </p>
    </div>
  );
}

function Start({
  text,
  demo,
  canStart,
  declined,
  busy,
  onOffer,
}: {
  text: string;
  demo: boolean;
  /** A paired phone (or demo mode): without one the result can't be checked. */
  canStart: boolean;
  declined: boolean;
  busy: string | null;
  onOffer: () => void;
}) {
  return (
    <Card className="relative max-w-2xl overflow-hidden" labelledBy="challenge-start">
      <span aria-hidden className="oc-bob absolute right-4 top-4 text-5xl text-stone-700">
        <PhoneOffIcon />
      </span>
      <div className="flex flex-col gap-4 pr-14">
        <h2 id="challenge-start" className="text-xl font-bold tracking-tight">
          Cum funcționează
        </h2>
        {declined && <p className={alertInfo}>Nicio problemă, provocarea e opțională. O poți accepta data viitoare.</p>}
        <p className="text-stone-700">{text}</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-stone-600">
          <li>Primești pe telefon întrebarea „Accepți provocarea?”.</li>
          <li>Dacă accepți, nu folosești telefonul până la sfârșitul intervalului sau până mâine la 07:00.</li>
          <li>
            Verificăm minutele din aplicație, cu o toleranță de {CHALLENGE_TOLERANCE_MINUTES} minute pentru o alarmă sau un mesaj
            urgent.
          </li>
          <li>Dacă reușești, mâine primești 7 activități în loc de 5.</li>
        </ol>
        {!canStart ? (
          <div className={`${alertInfo} flex flex-col gap-3`}>
            <p>
              Ca să primești provocarea, instalează aplicația pe telefon: fără datele lui nu putem verifica dacă ai reușit, deci nici
              nu poți câștiga bonusul.
            </p>
            <GetAppCta className={`${primaryButton} sm:w-auto`} />
          </div>
        ) : demo ? (
          <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-stone-800">
              <span className={demoBadge}>Demo</span> Pe telefon apare singură. Aici o pornești tu:
            </p>
            <button type="button" onClick={onOffer} disabled={busy !== null} className={`${primaryButton} sm:w-auto`}>
              {busy === "offer" ? "Pregătim provocarea…" : "Simulează provocarea"}
            </button>
          </div>
        ) : (
          <button type="button" onClick={onOffer} disabled={busy !== null} className={`${primaryButton} sm:w-auto`}>
            {busy === "offer" ? "Pregătim provocarea…" : "Pornește provocarea"}
          </button>
        )}
      </div>
    </Card>
  );
}

function Running({
  challenge,
  now,
  busy,
  demo,
  onCheck,
  onSimulate,
}: {
  challenge: Challenge;
  now: Date;
  busy: string | null;
  demo: boolean;
  onCheck: () => void;
  onSimulate: () => void;
}) {
  const end = new Date(challenge.window_end);
  const left = countdown(end, now);
  const start = new Date(challenge.window_start).getTime();
  const pct = Math.min(100, Math.max(0, ((now.getTime() - start) / Math.max(1, end.getTime() - start)) * 100));
  const simulate = demo && (
    <div className="flex flex-col gap-1 rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-3 sm:ml-auto">
      <span className={`${demoBadge} self-start`}>Demo</span>
      <button type="button" onClick={onSimulate} disabled={busy !== null} className={`${primaryButton} sm:w-auto`}>
        {busy === "simulate" ? "Simulăm…" : "Simulează reușita"}
      </button>
    </div>
  );

  // Window over, but the phone hasn't uploaded since: no verdict yet (finish_challenge, 0022).
  if (left.done) {
    return (
      <Card className="max-w-2xl" labelledBy="challenge-running">
        <CardTitle id="challenge-running">Așteptăm datele de pe telefon</CardTitle>
        <p className="text-stone-700">
          Intervalul s-a terminat la <b>{formatUntil(end, now)}</b>. Rezultatul apare după ce telefonul trimite datele de
          utilizare (o dată pe oră, cât timp e pornit și conectat la internet).
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button type="button" onClick={onCheck} disabled={busy !== null} className={`${secondaryButton} sm:w-auto`}>
            {busy === "check" || busy === "finish" ? "Verificăm…" : "Verifică din nou"}
          </button>
          {simulate}
        </div>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl" labelledBy="challenge-running">
      <CardTitle id="challenge-running">Provocare în desfășurare</CardTitle>
      <p className="text-stone-700">
        Nu folosi telefonul până la <b>{formatUntil(end, now)}</b>. Ai voie {CHALLENGE_TOLERANCE_MINUTES} minute pentru ceva
        urgent.
      </p>
      <p
        role="timer"
        aria-label="Timp rămas"
        className="mt-5 text-center font-mono text-6xl font-bold tabular-nums tracking-tight text-stone-900 sm:text-7xl"
      >
        {formatCountdown(left)}
      </p>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {countdownAnnouncement(left)}
      </p>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-stone-200/70" aria-hidden>
        <div
          className="h-full rounded-full bg-gradient-to-r from-green-600 to-emerald-400 transition-all duration-1000"
          style={{ width: `${pct}%` }}
        />
      </div>
      {challenge.used_minutes != null && (
        <p className="mt-3 text-sm text-stone-500">Ultima verificare: {challenge.used_minutes} min pe telefon.</p>
      )}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <button type="button" onClick={onCheck} disabled={busy !== null} className={`${secondaryButton} sm:w-auto`}>
          {busy === "check" || busy === "finish" ? "Verificăm…" : "Verifică acum"}
        </button>
        {simulate}
      </div>
    </Card>
  );
}

function Success({
  challenge,
  bonus,
  reducedMotion,
  headingRef,
  focus,
  now,
  demo,
  canStart,
  onAgain,
  busy,
}: {
  challenge: Challenge;
  bonus: Suggestion[];
  reducedMotion: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  focus: boolean;
  now: Date;
  demo: boolean;
  canStart: boolean;
  onAgain: () => void;
  busy: string | null;
}) {
  useEffect(() => {
    if (focus) headingRef.current?.focus();
  }, [headingRef, focus]);
  const when = dayLabel(challenge.bonus_day, now);
  const whenCap = `${when.charAt(0).toUpperCase()}${when.slice(1)}`;
  return (
    <Card className="relative max-w-2xl overflow-visible" labelledBy="challenge-success">
      {!reducedMotion && <Confetti pieces={36} />}
      <div className="oc-pop flex flex-col gap-4 text-center">
        <span aria-hidden className="text-6xl text-amber-500">
          <TrophyIcon />
        </span>
        <h2 id="challenge-success" ref={headingRef} tabIndex={-1} className="text-2xl font-bold tracking-tight outline-none">
          Ai reușit provocarea!
        </h2>
        <p className="text-stone-700">
          {challenge.bonus_count > 0
            ? `${whenCap} ai 7 activități în loc de 5. Le găsești în feed, marcate cu „+2 bonus”.`
            : bonus.length > 0
              ? `${whenCap} ai deja cele ${bonus.length} activități bonus în feed (7 în loc de 5).`
              : `Bravo! Doar că ${when} nu mai erau activități libere, așa că nu am putut adăuga bonusul de data asta.`}
          {challenge.simulated && " (Reușită simulată pentru demo.)"}
        </p>
        <p className="inline-flex items-center justify-center gap-1.5 self-center rounded-full bg-amber-100 px-3.5 py-1 text-sm font-bold text-amber-900">
          <Coin /> +{REWARDS.challenge_won.points} bănuți
          <span className="font-normal text-amber-800">(o dată pe zi)</span>
        </p>
      </div>
      {bonus.length > 0 && (
        <ul className="mt-5 flex flex-col gap-2">
          {bonus.map((s) => (
            <li key={s.card.id}>
              <Link
                href={`/activity/${s.card.id}`}
                className="oc-lift flex items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-white/70 px-4 py-3 text-left hover:bg-white"
              >
                <span className="min-w-0">
                  <span className="block text-xs tabular-nums text-stone-500">{formatStart(s.card.starts_at)}</span>
                  <span className="block truncate font-medium text-stone-900">{s.card.title}</span>
                </span>
                <BonusBadge />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link href="/feed" className={`${primaryButton} sm:w-auto`}>
          Înapoi la feed
        </Link>
        {canStart && (
          <button type="button" onClick={onAgain} disabled={busy !== null} className={`${secondaryButton} sm:w-auto`}>
            {demo ? "Simulează o nouă provocare" : "Încă o provocare"}
          </button>
        )}
      </div>
    </Card>
  );
}

function Failed({
  challenge,
  headingRef,
  focus,
  canStart,
  onAgain,
  busy,
}: {
  challenge: Challenge;
  headingRef: RefObject<HTMLHeadingElement | null>;
  focus: boolean;
  canStart: boolean;
  onAgain: () => void;
  busy: string | null;
}) {
  useEffect(() => {
    if (focus) headingRef.current?.focus();
  }, [headingRef, focus]);
  return (
    <Card className="max-w-2xl" labelledBy="challenge-failed">
      <div className="oc-fade-up flex flex-col gap-4 text-center">
        <span aria-hidden className="text-6xl text-stone-500">
          <PhoneIcon />
        </span>
        <h2 id="challenge-failed" ref={headingRef} tabIndex={-1} className="text-2xl font-bold tracking-tight outline-none">
          De data asta n-a mers
        </h2>
        <p className="text-stone-700">
          {challenge.used_minutes == null
            ? "Nu am primit datele de pe telefon nici la o zi după încheiere, așa că nu am putut verifica provocarea."
            : `Telefonul a fost folosit ${challenge.used_minutes} minute în interval (toleranța e de ${CHALLENGE_TOLERANCE_MINUTES}).`}{" "}
          Nu-i nimic: activitățile tale de mâine rămân, iar provocarea revine.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/feed" className={`${primaryButton} sm:w-auto`}>
            Înapoi la feed
          </Link>
          {canStart ? (
            <button type="button" onClick={onAgain} disabled={busy !== null} className={`${secondaryButton} sm:w-auto`}>
              Încearcă din nou
            </button>
          ) : (
            <GetAppCta className={`${secondaryButton} sm:w-auto`} />
          )}
        </div>
      </div>
    </Card>
  );
}
