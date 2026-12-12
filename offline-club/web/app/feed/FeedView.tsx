"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { EventThumb } from "@/app/_ui/EventPhoto";
import { SproutIcon } from "@/app/_ui/icons";
import {
  ActivityActionError,
  formatStart,
  joinActivity,
  loadActivityCard,
  loadSuggestions,
  type Suggestion,
} from "@/lib/activities";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardTitle, PageTitle } from "@/app/_ui/ui";
import { alertError, primaryButton, secondaryButton } from "@/app/_ui/styles";
import { isBonusSuggestion } from "@/lib/challenge";
import BonusBadge from "./BonusBadge";
import ChallengeBanner from "./ChallengeBanner";
import SuggestionCard from "./SuggestionCard";
import { STATUS_BADGE, clampIndex, insteadOfText, optimisticJoin, slideAnnouncement, statusLabel } from "./present";

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready" };

const LOAD_ERROR = "Nu am putut încărca activitățile de azi. Verifică internetul și încearcă din nou.";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
function subscribeReduced(cb: () => void) {
  const mq = window.matchMedia(REDUCED_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false,
  );
}

export default function FeedView() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [items, setItems] = useState<Suggestion[]>([]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [celebrateId, setCelebrateId] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const list = await loadSuggestions(getSupabaseBrowserClient());
      setItems(list);
      setIndex(0);
      setLoad({ status: "ready" });
    } catch {
      setLoad({ status: "error", message: LOAD_ERROR });
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadSuggestions(getSupabaseBrowserClient())
      .then((list) => {
        if (!active) return;
        setItems(list);
        setLoad({ status: "ready" });
      })
      .catch(() => {
        if (active) setLoad({ status: "error", message: LOAD_ERROR });
      });
    return () => {
      active = false;
    };
  }, []);

  const count = items.length;
  const pos = clampIndex(index, count);
  const current = count > 0 ? items[pos] : null;

  const goTo = useCallback(
    (i: number) => {
      const next = clampIndex(i, count);
      if (next === pos) return;
      setDirection(next > pos ? "next" : "prev");
      setCelebrateId(null);
      setIndex(next);
    },
    [count, pos],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === "ArrowRight") goTo(pos + 1);
      if (e.key === "ArrowLeft") goTo(pos - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, pos]);

  const replaceCard = (id: string, update: (s: Suggestion) => Suggestion) =>
    setItems((list) => list.map((s) => (s.card.id === id ? update(s) : s)));

  const join = async (s: Suggestion) => {
    const id = s.card.id;
    const before = s.card;
    setJoiningId(id);
    setErrors((all) => {
      const rest = { ...all };
      delete rest[id];
      return rest;
    });
    replaceCard(id, (x) => ({ ...x, card: optimisticJoin(x.card) }));
    try {
      const supabase = getSupabaseBrowserClient();
      const status = await joinActivity(supabase, id);
      replaceCard(id, (x) => ({ ...x, card: { ...x.card, status } }));
      if (status === "confirmed" && before.status !== "confirmed") setCelebrateId(id);
      const fresh = await loadActivityCard(supabase, id).catch(() => null);
      if (fresh) replaceCard(id, (x) => ({ ...x, card: fresh }));
    } catch (err) {
      replaceCard(id, (x) => ({ ...x, card: before }));
      const message = err instanceof ActivityActionError ? err.message : "Nu am reușit. Încearcă din nou.";
      setErrors((all) => ({ ...all, [id]: message }));
    } finally {
      setJoiningId(null);
    }
  };

  if (load.status === "loading") {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle eyebrow="Azi, offline" title="Activitățile tale de azi" />
        <div aria-busy="true" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="h-[28rem] animate-pulse rounded-3xl bg-white/70 motion-reduce:animate-none" />
          <div className="hidden h-[28rem] animate-pulse rounded-2xl bg-white/60 motion-reduce:animate-none lg:block" />
          <span className="sr-only" role="status">
            Se încarcă activitățile…
          </span>
        </div>
      </div>
    );
  }

  if (load.status === "error") {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle eyebrow="Azi, offline" title="Activitățile tale de azi" />
        <Card className="max-w-xl">
          <p role="alert" className={alertError}>
            {load.message}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoad({ status: "loading" });
              void fetchAll();
            }}
            className={`${secondaryButton} mt-4 sm:w-auto`}
          >
            Încearcă din nou
          </button>
        </Card>
      </div>
    );
  }

  if (!current) return <EmptyState />;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle eyebrow="Azi, offline" title="Ce faci azi în loc de telefon?">
        {count} {count === 1 ? "activitate pusă" : "activități puse"} exact la orele când ai sta altfel pe telefon. Le vezi pe rând.
      </PageTitle>

      <p aria-live="polite" className="sr-only">
        {slideAnnouncement(pos, count, current.card.title)}
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="h-1 overflow-hidden rounded-full bg-stone-200/70" aria-hidden>
            <div
              className="h-full rounded-full bg-gradient-to-r from-green-600 to-emerald-400 transition-all duration-500"
              style={{ width: `${((pos + 1) / count) * 100}%` }}
            />
          </div>

          <div
            key={current.card.id}
            className={`touch-pan-y ${direction === "next" ? "oc-slide-next" : "oc-slide-prev"}`}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest("button, a, input")) return;
              swipeStart.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerCancel={() => {
              swipeStart.current = null;
            }}
            onPointerUp={(e) => {
              const start = swipeStart.current;
              swipeStart.current = null;
              if (!start) return;
              const dx = e.clientX - start.x;
              if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(e.clientY - start.y)) return;
              goTo(dx < 0 ? pos + 1 : pos - 1);
            }}
          >
            <SuggestionCard
              suggestion={current}
              joining={joiningId === current.card.id}
              error={errors[current.card.id] ?? null}
              celebrate={celebrateId === current.card.id}
              reducedMotion={reducedMotion}
              onJoin={() => void join(current)}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => goTo(pos - 1)}
              disabled={pos === 0}
              aria-label="Activitatea anterioară"
              className="rounded-full border border-stone-200 bg-white/80 px-4 py-2 text-sm font-medium transition hover:bg-white hover:shadow-md disabled:opacity-40"
            >
              ← Înapoi
            </button>
            <div className="flex items-center gap-2" role="group" aria-label="Alege activitatea">
              {items.map((s, i) => (
                <button
                  key={s.card.id}
                  type="button"
                  onClick={() => goTo(i)}
                  aria-label={slideAnnouncement(i, count, s.card.title)}
                  aria-current={i === pos ? "true" : undefined}
                  className={`h-2.5 rounded-full transition-all ${
                    i === pos ? "w-7 bg-gradient-to-r from-green-600 to-emerald-500" : "w-2.5 bg-stone-300 hover:bg-stone-400"
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => goTo(pos + 1)}
              disabled={pos === count - 1}
              aria-label="Activitatea următoare"
              className="rounded-full border border-stone-200 bg-white/80 px-4 py-2 text-sm font-medium transition hover:bg-white hover:shadow-md disabled:opacity-40"
            >
              Următoarea →
            </button>
          </div>
          <p className="hidden text-center text-xs text-stone-400 sm:block">Merg și săgețile de pe tastatură sau swipe pe card.</p>
        </div>

        <aside className="flex flex-col gap-4">
          <ChallengeBanner />
          <Card labelledBy="feed-day-list">
            <CardTitle id="feed-day-list" aside={<span className="text-xs text-stone-400">{count} azi</span>}>
              Ziua ta
            </CardTitle>
            <ol className="flex flex-col gap-2">
              {items.map((s, i) => {
                const instead = insteadOfText(s.reason);
                return (
                  <li key={s.card.id}>
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-current={i === pos ? "true" : undefined}
                      className={`group oc-lift flex w-full items-center gap-3 rounded-xl border p-2 pr-3 text-left transition active:scale-[0.98] ${
                        i === pos
                          ? "border-green-700 bg-white shadow-md ring-1 ring-green-700"
                          : "border-stone-200/80 bg-white/60 hover:bg-white"
                      }`}
                    >
                      <EventThumb card={s.card} className={`h-14 w-14 ${i === pos ? "ring-2 ring-fur ring-offset-1" : ""}`} />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <span className="flex items-center justify-between gap-2 text-xs text-stone-500">
                        <span className="tabular-nums">{formatStart(s.card.starts_at)}</span>
                        {s.card.i_joined ? (
                          <span className="font-semibold text-green-700">✓ înscris</span>
                        ) : (
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE[s.card.status]}`}>
                            {statusLabel(s.card.status)}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="line-clamp-1 text-sm font-medium text-stone-900">{s.card.title}</span>
                        {isBonusSuggestion(s) && <BonusBadge />}
                      </span>
                      {instead && <span className="line-clamp-1 text-xs text-stone-500">{instead}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </Card>

          <Card className="bg-gradient-to-br from-green-50/90 to-emerald-50/90">
            <p className="text-sm text-stone-700">
              Te înscrii la ce îți place. O activitate se confirmă când se adună minimul de oameni; dacă nu, o anulăm cu 3 ore
              înainte și primești altă propunere.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col gap-6">
      <PageTitle eyebrow="Azi, offline" title="Încă nu avem activități pentru tine" />
      <Card className="relative max-w-2xl overflow-hidden">
        <span aria-hidden className="oc-bob absolute right-3 top-3 text-5xl opacity-80">
          <SproutIcon />
        </span>
        <div className="flex flex-col gap-4 pr-14">
          <p className="text-stone-700">
            Îți propunem 5 activități pe zi, exact la orele când de obicei stai pe telefon. Ca să le punem la ora potrivită,
            avem nevoie de două lucruri:
          </p>
          <ol className="flex flex-col gap-2 text-sm text-stone-700">
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-bold text-green-800">
                1
              </span>
              Conectează telefonul, ca să vedem când și cât îl folosești.
            </li>
            <li className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-100 text-xs font-bold text-green-800">
                2
              </span>
              Completează profilul: orașul, hobby-urile și cât de social ești.
            </li>
          </ol>
          <ChallengeBanner />
          <p className="text-sm text-stone-500">Dacă le-ai făcut deja, revino puțin mai târziu: sugestiile de azi sunt pe drum.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/conectare" className={`${primaryButton} sm:w-auto`}>
              Conectează telefonul
            </Link>
            <Link href="/onboarding" className={`${secondaryButton} sm:w-auto`}>
              Completează profilul
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
