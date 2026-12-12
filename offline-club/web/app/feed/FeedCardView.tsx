'use client';
import { ClockIcon, MoonIcon, ShieldIcon } from "@/app/_ui/icons";

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { WEIGHTS } from '@/lib/scoring';
import { authJson } from '@/lib/auth/fetch';
import type { FeedCard } from '@/app/api/feed/cards';

const COMPONENT_LABELS = {
  H: 'Hobby-uri comune',
  T: 'Aceleași aplicații, aceleași ore',
  P: 'Progres la screen time',
  I: 'Încredere',
  D: 'Distanță',
} as const;

type ActionKey = 'propose' | 'friend' | 'join';
type ActionState = { status: 'idle' } | { status: 'loading'; key: ActionKey } | { status: 'error'; key: ActionKey; message: string };

/** authJson already throws the API's Romanian message; network failures get a Romanian one here. */
function errorMessage(err: unknown): string {
  if (err instanceof TypeError) return 'Nu ne-am putut conecta. Verifică internetul și încearcă din nou.';
  if (err instanceof Error && err.message) return err.message;
  return 'A apărut o eroare. Încearcă din nou.';
}

function Bar({ label, title, value, weight }: { label: string; title: string; value: number; weight: number }) {
  return (
    <div className="grid grid-cols-[1.25rem_1fr_2.5rem] items-center gap-2 text-xs" title={`${title} · pondere ${Math.round(weight * 100)}%`}>
      <span className="font-mono font-semibold text-foreground/60">{label}</span>
      <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10" role="presentation">
        <div className="h-full rounded-full bg-green-600" style={{ width: `${Math.round(value * 100)}%` }} />
      </div>
      <span className="text-right font-mono tabular-nums text-foreground/70">{value.toFixed(2)}</span>
    </div>
  );
}

export default function FeedCardView({ card }: { card: FeedCard }) {
  const router = useRouter();
  const [state, setState] = useState<ActionState>({ status: 'idle' });
  const [done, setDone] = useState<Partial<Record<ActionKey, true>>>({});
  const { proposal } = card;
  const isGroup = card.kind === 'group';
  const busy = state.status === 'loading';

  async function run(key: ActionKey, call: () => Promise<void>) {
    setState({ status: 'loading', key });
    try {
      await call();
      setDone((d) => ({ ...d, [key]: true }));
      setState({ status: 'idle' });
    } catch (err) {
      setState({ status: 'error', key, message: errorMessage(err) });
    }
  }

  const propose = () =>
    run('propose', async () => {
      const body = isGroup
        ? { kind: 'group', groupId: card.groupId, templateKey: proposal.templateKey, startsAt: proposal.startsAt }
        : { kind: 'person', targetUserId: card.targetUserId, templateKey: proposal.templateKey, startsAt: proposal.startsAt };
      const { id } = await authJson<{ id: string }>('/api/activity', { method: 'POST', body: JSON.stringify(body) });
      router.push(`/activity/${id}`);
    });

  const friend = () =>
    run('friend', async () => {
      await authJson('/api/activity/friend-request', { method: 'POST', body: JSON.stringify({ toUserId: card.targetUserId }) });
    });

  const join = () =>
    run('join', async () => {
      await authJson('/api/activity/join-group', { method: 'POST', body: JSON.stringify({ groupId: card.groupId }) });
    });

  const actions: { key: ActionKey; label: string; doneLabel: string; onClick: () => void; primary: boolean }[] = isGroup
    ? [
        { key: 'join', label: 'Intră în grup', doneLabel: 'Ai intrat în grup ✓', onClick: join, primary: true },
        { key: 'propose', label: 'Propune activitatea', doneLabel: 'Propunere trimisă ✓', onClick: propose, primary: false },
      ]
    : [
        { key: 'propose', label: 'Propune activitatea', doneLabel: 'Propunere trimisă ✓', onClick: propose, primary: true },
        { key: 'friend', label: 'Cerere de prietenie', doneLabel: 'Cerere trimisă ✓', onClick: friend, primary: false },
      ];

  return (
    <article className="rounded-2xl border border-foreground/10 bg-background p-4 shadow-sm">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">
              {isGroup ? (
                card.name
              ) : (
                <Link href={`/profile/${card.targetUserId}`} className="hover:underline underline-offset-2">
                  {card.name}
                </Link>
              )}
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${isGroup ? 'bg-sky-100 text-sky-800' : 'bg-amber-100 text-amber-800'}`}
            >
              {isGroup ? 'Grup' : 'Persoană'}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-foreground/60">{card.subtitle}</p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-2xl font-bold tabular-nums text-green-700">{card.score.toFixed(2)}</div>
          <div className="text-[10px] uppercase tracking-wide text-foreground/50">scor</div>
        </div>
      </header>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        <span className="rounded-full bg-green-50 px-2 py-0.5 text-green-800 ring-1 ring-green-200">✓ {card.trustLevel}</span>
        <span className="rounded-full bg-foreground/5 px-2 py-0.5">~{card.distanceKm} km</span>
        {card.sharedHobbies.map((h) => (
          <span key={h} className="rounded-full bg-foreground/5 px-2 py-0.5">
            {h}
          </span>
        ))}
      </div>

      {card.topImpressionTags.length > 0 && (
        <p className="mt-2 text-xs text-foreground/60">Alții spun: {card.topImpressionTags.join(', ')}</p>
      )}

      {card.habit && <p className="mt-3 text-sm italic text-foreground/70">„{card.habit}”</p>}

      <div className="mt-3 rounded-xl bg-green-50 p-3 text-sm text-green-950 ring-1 ring-green-100">
        <p className="font-medium">{proposal.pitchRo}</p>
        {proposal.description && <p className="mt-1 text-xs text-green-900/70">{proposal.description}</p>}
        {proposal.note && <p className="mt-1 text-xs text-green-900/80"><ClockIcon /> {proposal.note}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {proposal.publicPlaceOnly && <span className="rounded bg-white/70 px-1.5 py-0.5"><ShieldIcon /> prima întâlnire doar într-un loc public</span>}
          {proposal.lateNightRestricted && (
            <span className="rounded bg-white/70 px-1.5 py-0.5"><MoonIcon /> după 22:00 cu cineva nou: doar în grup sau online</span>
          )}
          {proposal.format === 'online' && <span className="rounded bg-white/70 px-1.5 py-0.5">online</span>}
          {proposal.maxGroupSize && <span className="rounded bg-white/70 px-1.5 py-0.5">maximum {proposal.maxGroupSize} oameni</span>}
        </div>
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium text-foreground/60 hover:text-foreground">De ce apare aici?</summary>
        <div className="mt-2 flex flex-col gap-1.5">
          {(Object.keys(COMPONENT_LABELS) as (keyof typeof COMPONENT_LABELS)[]).map((k) => (
            <Bar key={k} label={k} title={COMPONENT_LABELS[k]} value={card.components[k]} weight={WEIGHTS[k]} />
          ))}
          <p className="text-[11px] text-foreground/50">Nimeni nu pierde puncte pentru că stă mult pe telefon.</p>
        </div>
      </details>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {actions.map((a) => {
          const isDone = !!done[a.key];
          const loading = state.status === 'loading' && state.key === a.key;
          return (
            <button
              key={a.key}
              type="button"
              onClick={a.onClick}
              disabled={busy || isDone}
              aria-busy={loading}
              className={`rounded-full px-3 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
                a.primary ? 'bg-green-700 text-white hover:bg-green-800' : 'border border-foreground/15 hover:bg-foreground/5'
              }`}
            >
              {loading ? 'Se trimite…' : isDone ? a.doneLabel : a.label}
            </button>
          );
        })}
      </div>
      {state.status === 'error' && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {state.message}
        </p>
      )}
    </article>
  );
}
