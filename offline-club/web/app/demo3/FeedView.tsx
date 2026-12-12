'use client';

import { useEffect } from 'react';
import { CATEGORY_LABELS, type Me, type SocialStyle } from '@/lib/demo3/data';
import {
  COMPONENT_LABELS,
  SPLIT,
  WEIGHTS,
  formatDays,
  formatTime,
  formatWindow,
  formatWhen,
  type Component,
  type Feed,
} from '@/lib/demo3/feed';
import ActivityPanel from './ActivityPanel';
import type { ActivityActions, ActivityState } from './types';
import { initialActivityState } from './types';
import { ACTIVITY_EMOJI, Card, CardTitle, Toggle } from './ui';

const STYLES: { key: SocialStyle; label: string }[] = [
  { key: 'introvert', label: 'Introvertit' },
  { key: 'middle', label: 'La mijloc' },
  { key: 'extrovert', label: 'Extrovertit' },
];

interface Props {
  me: Me;
  feed: Feed;
  index: number;
  setIndex: (i: number) => void;
  states: Record<string, ActivityState>;
  friends: string[];
  actionsFor: (activityId: string) => ActivityActions;
  style: SocialStyle;
  setStyle: (s: SocialStyle) => void;
  sameGenderOnly: boolean;
  setSameGenderOnly: (v: boolean) => void;
}

export default function FeedView(props: Props) {
  const { me, feed, index, setIndex, states, friends, actionsFor } = props;
  const count = feed.cards.length;
  const current = feed.cards[Math.min(index, count - 1)];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') setIndex(Math.min(count - 1, index + 1));
      if (e.key === 'ArrowLeft') setIndex(Math.max(0, index - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, count, setIndex]);

  if (!current) return <p className="text-stone-500">Nicio activitate azi cu filtrele alese.</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Bună, {me.name}. Ce faci azi offline?</h1>
            <p className="mt-1 text-stone-500">
              {count} activități pentru tine, programate exact când ai sta altfel pe telefon. Le vezi pe rând.
            </p>
          </div>
        </div>

        <nav aria-label="Activitățile zilei" className="grid grid-cols-5 gap-2">
          {feed.cards.map((c, i) => {
            const st = states[c.activity.id]?.stage ?? 'open';
            return (
              <button
                key={c.activity.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-current={i === index}
                className={`flex flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition ${
                  i === index ? 'border-green-700 bg-white shadow-sm ring-1 ring-green-700' : 'border-stone-200 bg-white/60 hover:bg-white'
                }`}
              >
                <span className="flex w-full items-center justify-between text-xs text-stone-500">
                  <span>{i + 1} din {count}</span>
                  {st === 'verified' ? <span className="text-green-700">✓</span> : st !== 'open' && st !== 'cancelled' ? <span className="h-2 w-2 rounded-full bg-green-600" /> : null}
                </span>
                <span className="line-clamp-1 text-sm font-medium">
                  <span aria-hidden>{ACTIVITY_EMOJI[c.activity.id]} </span>
                  <span className="hidden sm:inline">{c.activity.title}</span>
                </span>
                <span className="hidden text-xs text-stone-500 md:block">{formatWhen(c.activity.startsAt).split(',')[0]}, {formatTime(c.activity.startsAt)}</span>
              </button>
            );
          })}
        </nav>

        <div className="relative">
          <ActivityPanel
            key={current.activity.id}
            scored={current}
            me={me}
            state={states[current.activity.id] ?? initialActivityState()}
            friends={friends}
            actions={actionsFor(current.activity.id)}
          />
          <div className="mt-4 flex items-center justify-between">
            <button type="button" disabled={index === 0} onClick={() => setIndex(index - 1)} className="rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-100 disabled:opacity-40">
              ← Înapoi
            </button>
            <span className="text-xs text-stone-400">săgețile de pe tastatură merg și ele</span>
            <button type="button" disabled={index === count - 1} onClick={() => setIndex(index + 1)} className="rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-medium hover:bg-stone-100 disabled:opacity-40">
              Următoarea →
            </button>
          </div>
        </div>
      </div>

      <aside className="flex flex-col gap-4">
        <Card>
          <CardTitle aside={<span className="font-mono text-2xl font-bold text-green-700">{current.score.toFixed(2).replace('.', ',')}</span>}>
            De ce ți-o propunem
          </CardTitle>
          <ul className="flex flex-col gap-3">
            {(Object.keys(WEIGHTS) as Component[]).map((k) => (
              <li key={k} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between text-sm">
                  <span>
                    <b className="font-mono">{k}</b> · {COMPONENT_LABELS[k].name}
                    <span className="ml-1 text-xs text-stone-400">×{WEIGHTS[k].toFixed(2).replace('.', ',')}</span>
                  </span>
                  <span className="font-mono tabular-nums">{current.parts[k].toFixed(2).replace('.', ',')}</span>
                </div>
                <div className="h-1.5 rounded-full bg-stone-100">
                  <div className="h-1.5 rounded-full bg-green-600 transition-all" style={{ width: `${current.parts[k] * 100}%` }} />
                </div>
                <span className="text-[11px] text-stone-400">{COMPONENT_LABELS[k].hint}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardTitle>Obiceiurile tale</CardTitle>
          <ul className="flex flex-col gap-2 text-sm">
            {me.habits.map((h) => (
              <li key={`${h.category}-${h.fromHour}`} className={`rounded-lg px-3 py-2 ${h.category === current.activity.category ? 'bg-green-50 ring-1 ring-green-200' : 'bg-stone-50'}`}>
                <span className="font-medium capitalize">{CATEGORY_LABELS[h.category]}</span>, {formatDays(h.days)}, {formatWindow(h)}
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardTitle>Setări feed</CardTitle>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Stil social</span>
              <div className="grid grid-cols-3 gap-1 rounded-full bg-stone-100 p-1">
                {STYLES.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => props.setStyle(s.key)}
                    aria-pressed={props.style === s.key}
                    className={`rounded-full px-2 py-1.5 text-xs font-medium transition ${props.style === s.key ? 'bg-white shadow-sm' : 'text-stone-500 hover:text-stone-900'}`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-stone-500">
                {SPLIT[props.style]['one-on-one']} activități 1 la 1 și {SPLIT[props.style].group} de grup
                {props.style === 'introvert' ? ', grupuri de maximum 4 oameni' : ''}.
              </span>
            </div>
            <Toggle checked={props.sameGenderOnly} onChange={props.setSameGenderOnly} label="Doar același gen" hint="Vezi doar activități cu participanți de același gen." />
          </div>
        </Card>

        <details className="rounded-2xl border border-stone-200 bg-white p-5 text-sm shadow-sm">
          <summary className="cursor-pointer font-semibold">Ce nu ți-am arătat azi ({feed.hidden.length})</summary>
          <ul className="mt-3 flex flex-col gap-1.5 text-stone-600">
            {feed.hidden.map((h) => (
              <li key={h.activity.id}>
                <span className="font-medium text-stone-900">{h.activity.title}</span>: {h.reason}
              </li>
            ))}
          </ul>
        </details>
      </aside>
    </div>
  );
}
