'use client';

import { useMemo, useState } from 'react';
import type { SocialStyle } from '@/lib/scoring';
import { WEIGHTS } from '@/lib/scoring';
import { ANA, HOBBY_LABELS } from '@/lib/demo/data';
import { buildDemoFeed, type FeedCard } from '@/lib/demo/feed';

const STYLES: { key: SocialStyle; label: string }[] = [
  { key: 'introvert', label: 'Introvertit' },
  { key: 'middle', label: 'La mijloc' },
  { key: 'extrovert', label: 'Extrovertit' },
];

const COMPONENT_LABELS = {
  H: 'Hobby-uri comune',
  T: 'Aceleași aplicații, aceleași ore',
  P: 'Progres screen time',
  I: 'Încredere',
  D: 'Distanță',
} as const;

const hobby = (h: string) => HOBBY_LABELS[h] ?? h;

function Bar({ label, value, weight }: { label: string; value: number; weight: number }) {
  return (
    <div className="grid grid-cols-[1.25rem_1fr_2.5rem] items-center gap-2 text-xs" title={`${label} · pondere ${Math.round(weight * 100)}%`}>
      <span className="font-mono font-semibold text-foreground/60">{label}</span>
      <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
        <div className="h-full rounded-full bg-green-600" style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
      <span className="text-right font-mono tabular-nums text-foreground/70">{value.toFixed(2)}</span>
    </div>
  );
}

function Card({ card }: { card: FeedCard }) {
  const [sent, setSent] = useState<string | null>(null);
  const { proposal } = card;
  const isGroup = card.kind === 'group';
  const actions = isGroup ? ['Intră în grup', 'Propune activitatea'] : ['Propune activitatea', 'Cerere de prietenie'];

  return (
    <article className="rounded-2xl border border-foreground/10 bg-background p-4 shadow-sm">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold">{card.name}</h3>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${isGroup ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'}`}>
              {isGroup ? 'Grup' : 'Persoană'}
            </span>
            {card.exploration && (
              <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-800" title="Ales din cei 20% aleatori, ca nimeni să nu rămână invizibil">
                Descoperire
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-foreground/60">{card.subtitle}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-2xl font-bold tabular-nums text-green-700">{card.score.toFixed(2)}</div>
          <div className="text-[10px] uppercase tracking-wide text-foreground/50">scor</div>
        </div>
      </header>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        <span className="rounded-full bg-green-50 px-2 py-0.5 text-green-800 ring-1 ring-green-200">✓ {card.trustLabel}</span>
        <span className="rounded-full bg-foreground/5 px-2 py-0.5">{card.distanceKm} km</span>
        {card.sharedHobbies.map((h) => (
          <span key={h} className="rounded-full bg-foreground/5 px-2 py-0.5">{hobby(h)}</span>
        ))}
      </div>

      {card.habit && <p className="mt-3 text-sm italic text-foreground/70">„{card.habit}”</p>}

      <div className="mt-3 rounded-xl bg-green-50 p-3 text-sm text-green-950 ring-1 ring-green-100">
        <p className="font-medium">{proposal.pitchRo}</p>
        <p className="mt-1 text-xs text-green-900/70">{proposal.template.description_ro}</p>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {proposal.publicPlaceOnly && <span className="rounded bg-white/70 px-1.5 py-0.5">🛡 loc public la prima întâlnire</span>}
          {proposal.lateNightRestricted && <span className="rounded bg-white/70 px-1.5 py-0.5">🌙 după 22:00 cu cineva nou: doar în grup sau online</span>}
          {proposal.maxGroupSize && <span className="rounded bg-white/70 px-1.5 py-0.5">max {proposal.maxGroupSize} oameni</span>}
        </div>
      </div>

      <details className="mt-3 group">
        <summary className="cursor-pointer text-xs font-medium text-foreground/60 hover:text-foreground">De ce apare aici?</summary>
        <div className="mt-2 flex flex-col gap-1.5">
          {(Object.keys(COMPONENT_LABELS) as (keyof typeof COMPONENT_LABELS)[]).map((k) => (
            <Bar key={k} label={k} value={card.components[k]} weight={WEIGHTS[k]} />
          ))}
        </div>
      </details>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {actions.map((a, i) => (
          <button
            key={a}
            type="button"
            onClick={() => setSent(a)}
            disabled={sent !== null}
            className={`rounded-full px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
              i === 0 ? 'bg-green-700 text-white hover:bg-green-800' : 'border border-foreground/15 hover:bg-foreground/5'
            }`}
          >
            {sent === a ? 'Trimis ✓' : a}
          </button>
        ))}
      </div>
    </article>
  );
}

export default function DemoFeed() {
  const [style, setStyle] = useState<SocialStyle>('middle');
  const [day, setDay] = useState(1);
  const feed = useMemo(() => buildDemoFeed(style, day), [style, day]);
  const people = feed.cards.filter((c) => c.kind === 'person').length;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-widest text-green-700">Offline Club · demo</p>
        <h1 className="text-2xl font-bold tracking-tight">Bună, Ana. Ai 10 sugestii azi.</h1>
        <p className="text-sm text-foreground/60">
          {ANA.age} ani · {ANA.hobbies.map(hobby).join(', ')} · de obicei pe TikTok între 22:00 și 00:00
        </p>
      </header>

      <section className="flex flex-col gap-2">
        <span className="text-xs font-medium text-foreground/60">Stil social</span>
        <div className="grid grid-cols-3 gap-1 rounded-full bg-foreground/5 p-1">
          {STYLES.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStyle(s.key)}
              aria-pressed={style === s.key}
              className={`rounded-full px-2 py-1.5 text-sm font-medium transition-colors ${
                style === s.key ? 'bg-background shadow-sm' : 'text-foreground/60 hover:text-foreground'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-foreground/60">
          {people} persoane și {10 - people} grupuri
          {style === 'introvert' && ' (doar grupuri liniștite, de maximum 4 oameni)'}.
        </p>
      </section>

      <details className="rounded-xl bg-foreground/5 p-3 text-sm">
        <summary className="cursor-pointer font-medium">Cum alegem sugestiile</summary>
        <div className="mt-2 flex flex-col gap-2 text-foreground/70">
          <p className="font-mono text-xs">Scor = 0,30·H + 0,25·T + 0,15·P + 0,15·I + 0,15·D</p>
          <ul className="list-disc space-y-0.5 pl-4 text-xs">
            {Object.entries(COMPONENT_LABELS).map(([k, v]) => (
              <li key={k}><b>{k}</b>: {v}</li>
            ))}
          </ul>
          <p className="text-xs">Nimeni nu pierde puncte pentru că stă mult pe telefon. 80% din locuri merg la scorurile cele mai mari, 20% la sugestii aleatorii.</p>
          <p className="text-xs">
            Din {feed.eligiblePeople + feed.filteredOut.length} persoane, {feed.filteredOut.length} au fost scoase de filtre:{' '}
            {feed.filteredOut.map((f) => `${f.name} (${f.reason})`).join(', ')}.
          </p>
        </div>
      </details>

      <section className="flex flex-col gap-3">
        {feed.cards.map((c) => (
          <Card key={`${style}-${day}-${c.id}`} card={c} />
        ))}
      </section>

      <footer className="flex flex-col items-center gap-3 py-6 text-center">
        <p className="text-lg font-semibold">Atât pentru azi. Ne vedem afară.</p>
        <button
          type="button"
          onClick={() => setDay((d) => d + 1)}
          className="text-xs text-foreground/50 underline underline-offset-2 hover:text-foreground"
        >
          Simulează ziua următoare (alte sugestii din cei 20%)
        </button>
      </footer>
    </main>
  );
}
