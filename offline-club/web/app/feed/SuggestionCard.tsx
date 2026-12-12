"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { CalendarIcon, ChatIcon, DiceIcon, FilmIcon, MusicIcon, PeopleIcon, PinIcon, TvIcon } from "@/app/_ui/icons";
import { canJoin, formatStart, seatsLeft, type Suggestion } from "@/lib/activities";
import { formatMinutes, type HabitCategory } from "@/lib/habits";
import { Confetti } from "@/app/_ui/ui";
import { alertError, primaryButton, secondaryButton } from "@/app/_ui/styles";
import { STATUS_BADGE, insteadOfText, missingText, seatsText, statusLabel, trustGroups, whyLines } from "./present";

const CATEGORY_ICON: Record<HabitCategory, ReactNode> = {
  games: <DiceIcon />,
  social: <ChatIcon />,
  "short-video": <FilmIcon />,
  streaming: <TvIcon />,
  music: <MusicIcon />,
};

const BANNERS: Record<HabitCategory, string> = {
  games: "from-green-600 via-emerald-600 to-teal-600",
  social: "from-emerald-600 via-green-600 to-lime-600",
  "short-video": "from-teal-600 via-emerald-600 to-green-700",
  streaming: "from-green-700 via-emerald-600 to-cyan-600",
  music: "from-emerald-700 via-teal-600 to-green-600",
};

interface Props {
  suggestion: Suggestion;
  joining: boolean;
  error: string | null;
  celebrate: boolean;
  reducedMotion: boolean;
  onJoin: () => void;
}

/** The big card of one daily suggestion. */
export default function SuggestionCard({ suggestion, joining, error, celebrate, reducedMotion, onJoin }: Props) {
  const { card, reason } = suggestion;
  const [whyOpen, setWhyOpen] = useState(false);
  const whyId = useId();
  const titleId = useId();
  const instead = insteadOfText(reason);
  const category = card.category ?? "games";
  const left = seatsLeft(card);
  const fillPct = Math.min(100, (card.joined_count / Math.max(1, card.max_participants)) * 100);
  const minPct = Math.min(100, (card.min_participants / Math.max(1, card.max_participants)) * 100);
  const groups = trustGroups(card.participants);

  return (
    <article
      aria-labelledby={titleId}
      className="overflow-hidden rounded-3xl border border-white/60 bg-white/90 shadow-xl shadow-stone-900/5 backdrop-blur"
    >
      <div className={`oc-gradient relative overflow-hidden bg-gradient-to-br ${BANNERS[category]} px-6 pb-7 pt-5 text-white sm:px-8`}>
        <span aria-hidden className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/10" />
        <span aria-hidden className="absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="flex flex-wrap gap-2 text-xs font-medium">
            <span className="rounded-full bg-white/20 px-2.5 py-1">
              {card.format === "one_on_one" ? "1 la 1" : `Grup, ${card.min_participants}–${card.max_participants} oameni`}
            </span>
            <span className={`rounded-full px-2.5 py-1 font-semibold ${STATUS_BADGE[card.status]}`}>{statusLabel(card.status)}</span>
            {card.women_only && <span className="rounded-full bg-white/20 px-2.5 py-1">Doar femei</span>}
          </div>
          <span aria-hidden className="oc-bob relative text-5xl leading-none drop-shadow-md sm:text-7xl">
            {CATEGORY_ICON[category]}
          </span>
        </div>
        <h2 id={titleId} className="relative mt-3 text-2xl font-bold tracking-tight sm:text-4xl">
          {card.title}
        </h2>
        {instead && (
          <p className="relative mt-4 inline-flex rounded-full bg-black/20 px-3 py-1 text-sm font-medium backdrop-blur-sm">
            {instead}
          </p>
        )}
      </div>

      <div className="grid gap-6 px-6 py-6 sm:px-8 md:grid-cols-2">
        <dl className="flex flex-col gap-3 text-sm">
          <Fact icon={<CalendarIcon />} label="Când">
            {formatStart(card.starts_at)} · {formatMinutes(card.duration_minutes)}
          </Fact>
          <Fact icon={<PinIcon />} label="Unde">
            {card.place_name ? (
              <>
                {card.place_name}
                {card.place_neighborhood && <span className="text-stone-500"> · {card.place_neighborhood}</span>}
                {card.place_is_partner && (
                  <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                    partener
                  </span>
                )}
              </>
            ) : (
              <span className="text-stone-500">Locul se anunță curând</span>
            )}
          </Fact>
          <Fact icon={<PeopleIcon />} label="Locuri">
            <span className="tabular-nums">{seatsText(card)}</span>
            <span className="block text-xs text-stone-500">{missingText(card)}</span>
            <span
              className="relative mt-2 block h-2 overflow-hidden rounded-full bg-stone-100"
              role="img"
              aria-label={`${seatsText(card)}, minim ${card.min_participants}`}
            >
              <span
                className="block h-full rounded-full bg-gradient-to-r from-green-600 to-emerald-400 transition-all duration-500"
                style={{ width: `${fillPct}%` }}
              />
              <span aria-hidden className="absolute top-0 h-full w-0.5 bg-stone-400/70" style={{ left: `${minPct}%` }} />
            </span>
          </Fact>
        </dl>

        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Cine mai vine</p>
          {card.participants.length === 0 ? (
            <p className="text-sm text-stone-500">Încă nimeni. Fii primul: aceeași propunere a primit-o cineva cu același obicei.</p>
          ) : (
            <>
              <ul className="flex flex-wrap gap-2">
                {groups.map((g) => (
                  <li key={g.level} className="oc-pop rounded-full bg-green-50 px-3 py-1 text-sm text-green-900 ring-1 ring-green-200">
                    <b className="tabular-nums">{g.count}</b> × {g.label}
                  </li>
                ))}
              </ul>
              <p className="text-xs text-stone-500">Vezi doar nivelul de încredere al fiecăruia, nu scorul.</p>
            </>
          )}
        </div>
      </div>

      <div className="border-t border-stone-100 px-6 py-4 sm:px-8">
        <button
          type="button"
          aria-expanded={whyOpen}
          aria-controls={whyId}
          onClick={() => setWhyOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-lg text-left text-sm font-semibold text-stone-700 hover:text-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
        >
          De ce ți-o propunem
          <span aria-hidden className={`transition-transform ${whyOpen ? "rotate-180" : ""}`}>
            ▾
          </span>
        </button>
        <ul id={whyId} hidden={!whyOpen} className="oc-fade-up mt-3 flex list-disc flex-col gap-1.5 pl-5 text-sm text-stone-600">
          {whyLines(reason, card).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <div className="relative border-t border-stone-100 bg-stone-50/60 px-6 py-5 sm:px-8">
        {celebrate && !reducedMotion && <Confetti />}
        {card.i_joined ? (
          <div key="joined" className="oc-pop flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-700">
              {card.status === "confirmed" ? "Gata, e confirmată! Ne vedem acolo." : "Te-am trecut pe listă. Îți spunem când se confirmă."}
            </p>
            <Link href={`/activity/${card.id}`} className={`${primaryButton} sm:w-auto`}>
              Ești înscris · Vezi detalii
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-600">
              {card.status === "cancelled"
                ? "Activitatea a fost anulată."
                : left === 0
                  ? "Nu mai sunt locuri libere."
                  : missingText(card)}
            </p>
            <button
              type="button"
              onClick={onJoin}
              disabled={joining || !canJoin(card)}
              className={`${canJoin(card) ? primaryButton : secondaryButton} sm:w-auto`}
            >
              {joining ? "Te înscriem…" : "Mă înscriu"}
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className={`${alertError} mt-3`}>
            {error}
          </p>
        )}
      </div>
    </article>
  );
}

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-lg">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</dt>
        <dd className="mt-0.5 text-stone-800">{children}</dd>
      </div>
    </div>
  );
}
