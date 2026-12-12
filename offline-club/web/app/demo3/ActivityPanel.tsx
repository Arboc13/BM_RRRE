'use client';

import { useState, type ReactNode } from 'react';
import { IMPRESSION_TAGS } from '@/lib/trust/impressions';
import { CATEGORY_LABELS, HOBBY_LABELS, meetingCode, personById, placeById, type Me, type Person } from '@/lib/demo3/data';
import { cancelDeadline, formatMinutes, formatWhen, habitOverlapMinutes, type ScoredActivity } from '@/lib/demo3/feed';
import type { ActivityActions, ActivityState } from './types';
import { Confetti } from './motion';
import { ACTIVITY_EMOJI, Avatar, CATEGORY_STYLES, TrustBadge } from './ui';

const QUICK_TAGS = IMPRESSION_TAGS.filter((t) => ['punctual', 'friendly', 'funny', 'good_energy', 'team_player', 'easy_to_talk'].includes(t.key));

interface Props {
  scored: ScoredActivity;
  me: Me;
  state: ActivityState;
  friends: string[];
  actions: ActivityActions;
}

export default function ActivityPanel({ scored, me, state, friends, actions }: Props) {
  const { activity } = scored;
  const place = placeById(activity.placeId);
  const others = [...activity.participantIds, ...state.extraIds].map(personById).filter((p): p is Person => Boolean(p));
  const iAmIn = state.stage !== 'open' && state.stage !== 'cancelled';
  const joined = others.length + (iAmIn ? 1 : 0);
  const missing = Math.max(0, activity.minParticipants - joined);
  const replaced = habitOverlapMinutes(activity, me.habits);
  const style = CATEGORY_STYLES[activity.category];

  return (
    <article className="overflow-hidden rounded-3xl border border-white/60 bg-white/90 shadow-xl shadow-stone-900/5 backdrop-blur">
      <div className={`oc-gradient relative overflow-hidden bg-gradient-to-br ${style.banner} px-6 pb-7 pt-5 text-white sm:px-8`}>
        <span aria-hidden className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-white/10" />
        <span aria-hidden className="absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="flex flex-wrap gap-2 text-xs font-medium">
            <span className="rounded-full bg-white/20 px-2.5 py-1">{activity.format === 'one-on-one' ? '1 la 1' : `Grup, ${activity.minParticipants}–${activity.maxParticipants} oameni`}</span>
            {activity.hobby && <span className="rounded-full bg-white/20 px-2.5 py-1">{HOBBY_LABELS[activity.hobby]}</span>}
            <StageChip state={state} />
          </div>
          <span className="oc-bob relative text-5xl leading-none drop-shadow-md sm:text-7xl" aria-hidden>{ACTIVITY_EMOJI[activity.id] ?? '✨'}</span>
        </div>
        <h2 className="relative mt-3 text-2xl font-bold tracking-tight sm:text-4xl">{activity.title}</h2>
        <p className="relative mt-1 max-w-xl text-sm text-white/85">{activity.blurb}</p>
        {replaced > 0 && (
          <p className="relative mt-4 inline-flex rounded-full bg-black/20 px-3 py-1 text-sm font-medium backdrop-blur-sm">
            în loc de {formatMinutes(replaced)} de {CATEGORY_LABELS[activity.category]} pe telefon
          </p>
        )}
      </div>

      <div className="grid gap-6 px-6 py-6 sm:px-8 md:grid-cols-2">
        <dl className="flex flex-col gap-3 text-sm">
          <Fact icon="🗓️" label="Când">{formatWhen(activity.startsAt)} · {formatMinutes(activity.durationMin)}</Fact>
          <Fact icon="📍" label="Unde">
            {place.name} · {place.distanceKm < 1 ? `${Math.round(place.distanceKm * 1000)} m` : `${place.distanceKm} km`}
            {place.partner && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">partener</span>}
          </Fact>
          <Fact icon="👥" label="Locuri">
            <span className="tabular-nums">{joined} din {activity.maxParticipants}</span> ocupate · minim {activity.minParticipants}
            <SeatBar joined={joined} min={activity.minParticipants} max={activity.maxParticipants} />
          </Fact>
        </dl>

        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Cine mai vine</p>
          {others.length === 0 && !iAmIn && <p className="text-sm text-stone-500">Încă nimeni. Fii primul: ți-am găsit pe cineva cu același obicei, care primește aceeași propunere.</p>}
          <ul className="flex flex-col gap-2">
            {iAmIn && (
              <li className="flex items-center gap-3">
                <Avatar id={me.id} name={me.name} />
                <span className="text-sm font-medium">Tu</span>
                <TrustBadge score={me.trustScore} />
              </li>
            )}
            {others.map((p) => (
              <li key={p.id} className="oc-pop flex items-center gap-3">
                <Avatar id={p.id} name={p.name} />
                <span className="text-sm font-medium">{p.name}, {p.age}</span>
                <TrustBadge score={p.trustScore} />
                {friends.includes(p.id) && <span className="text-xs text-green-700">prieten</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div key={state.stage} className="oc-fade-up relative border-t border-stone-100 bg-stone-50/60 px-6 py-5 sm:px-8">
        <Flow scored={scored} me={me} state={state} others={others} missing={missing} friends={friends} actions={actions} replaced={replaced} />
      </div>
    </article>
  );
}

function Flow({ scored, me, state, others, missing, friends, actions, replaced }: Props & { others: Person[]; missing: number; replaced: number }) {
  const { activity } = scored;
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  const firstOther = others[0];

  switch (state.stage) {
    case 'open':
      return (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-stone-600">
            {missing <= 1 ? 'Mai lipsește un singur om ca să fie confirmată.' : `Se confirmă când sunt ${activity.minParticipants} oameni.`}
          </p>
          <button type="button" onClick={actions.join} className="oc-shine rounded-full bg-green-700 px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-green-700/30 transition hover:-translate-y-0.5 hover:bg-green-800 active:scale-95">
            Mă înscriu
          </button>
        </div>
      );
    case 'joined':
      return (
        <div className="flex flex-col gap-3">
          <p className="text-sm">
            Ești înscris. Mai {missing === 1 ? 'lipsește 1 om' : `lipsesc ${missing} oameni`} ca să fie confirmată. Dacă nu se adună până{' '}
            <b>{formatWhen(cancelDeadline(activity))}</b>, o anulăm și primești altă propunere.
          </p>
          <div className="flex flex-wrap gap-2">
            <DemoButton onClick={actions.addPerson}>Simulează: se mai înscrie cineva</DemoButton>
            <DemoButton onClick={actions.cancel}>Simulează: nu s-au adunat destui</DemoButton>
          </div>
        </div>
      );
    case 'cancelled':
      return (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">Nu s-au adunat destui oameni, așa că am anulat-o cu 3 ore înainte. Nu pierzi nimic.</p>
          <button type="button" onClick={actions.next} className="rounded-full bg-stone-900 px-5 py-2 text-sm font-semibold text-white hover:bg-stone-700">
            Vezi altă propunere
          </button>
        </div>
      );
    case 'confirmed':
      return (
        <div className="flex flex-col gap-4">
          <p className="oc-pop text-sm font-medium text-green-800">✓ Confirmată. S-a deschis chatul de grup; se închide la 24 de ore după activitate.</p>
          <Chat state={state} me={me} onSend={actions.send} />
          <div>
            <DemoButton onClick={actions.arrive}>Simulează: a venit ora activității</DemoButton>
          </div>
        </div>
      );
    case 'checkin':
      return (
        <div className="flex flex-col gap-3">
          <p className="text-sm">Arată-le celorlalți codul tău, apoi scrie codul unuia dintre ei. Așa știm că v-ați întâlnit cu adevărat.</p>
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Codul tău</p>
              <p className="font-mono text-3xl font-bold tracking-[0.3em]">{meetingCode(activity.id, me.id)}</p>
            </div>
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setWrong(!actions.verify(code));
              }}
            >
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium uppercase tracking-wide text-stone-500">Codul lui {firstOther?.name}</span>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  inputMode="numeric"
                  placeholder="····"
                  className="w-32 rounded-xl border border-stone-300 bg-white px-3 py-2 text-center font-mono text-xl tracking-[0.3em] outline-none focus:border-green-700"
                />
              </label>
              <button type="submit" className="rounded-full bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800">Confirm</button>
            </form>
          </div>
          {wrong && <p className="text-sm text-rose-700">Codul nu se potrivește. Mai încearcă.</p>}
          {firstOther && (
            <p className="text-xs text-stone-500">
              În demo, codul lui {firstOther.name} e <span className="font-mono font-semibold">{meetingCode(activity.id, firstOther.id)}</span>.
            </p>
          )}
        </div>
      );
    case 'verified':
      return (
        <div className="flex flex-col gap-4">
          <Confetti />
          <p className="oc-pop text-sm font-medium text-green-800">
            ✓ Activitate verificată · +5 la încredere{replaced > 0 ? ` · ${formatMinutes(replaced)} câștigate din obiceiul vechi` : ''}
          </p>
          <div className="flex flex-col gap-3">
            <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Lasă impresii (doar etichete pozitive, publice)</p>
            {others.map((p) => (
              <div key={p.id} className="flex flex-col gap-2 rounded-xl border border-stone-200 bg-white p-3 sm:flex-row sm:items-center">
                <div className="flex min-w-32 items-center gap-2">
                  <Avatar id={p.id} name={p.name} size="sm" />
                  <span className="text-sm font-medium">{p.name}</span>
                </div>
                <div className="flex flex-1 flex-wrap gap-1.5">
                  {QUICK_TAGS.map((t) => {
                    const on = state.tags[p.id]?.includes(t.key);
                    return (
                      <button
                        key={t.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => actions.toggleTag(p.id, t.key)}
                        className={`rounded-full border px-2.5 py-1 text-xs ${on ? 'border-green-700 bg-green-700 text-white' : 'border-stone-200 text-stone-600 hover:border-stone-400'}`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-3">
                  {friends.includes(p.id) ? (
                    <span className="text-xs font-medium text-green-700">✓ prieteni</span>
                  ) : (
                    <button type="button" onClick={() => actions.addFriend(p.id)} className="rounded-full border border-stone-300 px-3 py-1 text-xs font-semibold hover:bg-stone-100">
                      + Prieten
                    </button>
                  )}
                  <button type="button" onClick={() => actions.report(p.id)} className="text-xs text-stone-400 underline-offset-2 hover:text-stone-600 hover:underline">
                    Raportează privat
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={state.reinvited}
              onClick={actions.reinvite}
              className="rounded-full bg-stone-900 px-5 py-2 text-sm font-semibold text-white hover:bg-stone-700 disabled:bg-stone-300"
            >
              {state.reinvited ? 'Invitație trimisă' : `${dayLabel(activity.startsAt)} iar? Invită-i din nou`}
            </button>
            <span className="text-xs text-stone-500">Bonus: aceeași activitate, săptămâna viitoare, ca să devină obicei.</span>
          </div>
        </div>
      );
  }
}

function dayLabel(d: Date): string {
  const s = formatWhen(d).split(',')[0];
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function StageChip({ state }: { state: ActivityState }) {
  const labels: Partial<Record<ActivityState['stage'], string>> = {
    joined: 'Înscris',
    confirmed: 'Confirmată',
    checkin: 'Acum',
    verified: 'Verificată ✓',
    cancelled: 'Anulată',
  };
  const label = labels[state.stage];
  return label ? <span className="rounded-full bg-white px-2.5 py-1 text-stone-900">{label}</span> : null;
}

function Fact({ icon, label, children }: { icon: string; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span aria-hidden className="text-lg leading-6">{icon}</span>
      <div className="flex flex-1 flex-col">
        <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</dt>
        <dd className="text-stone-900">{children}</dd>
      </div>
    </div>
  );
}

function SeatBar({ joined, min, max }: { joined: number; min: number; max: number }) {
  return (
    <div className="relative mt-2 h-2 w-full max-w-xs rounded-full bg-stone-100">
      <div className="h-2 rounded-full bg-green-600 transition-all" style={{ width: `${(joined / max) * 100}%` }} />
      <div className="absolute -top-1 h-4 w-0.5 bg-stone-500" style={{ left: `${(min / max) * 100}%` }} title="minimul de participanți" />
    </div>
  );
}

function DemoButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded-full border border-dashed border-stone-400 px-3 py-1.5 text-xs font-medium text-stone-600 hover:border-stone-600 hover:text-stone-900">
      {children}
    </button>
  );
}

function Chat({ state, me, onSend }: { state: ActivityState; me: Me; onSend: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <div className="rounded-2xl border border-stone-200 bg-white">
      <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto p-3">
        {state.messages.map((m, i) => {
          const mine = m.from === me.id;
          const who = mine ? 'Tu' : personById(m.from)?.name;
          return (
            <li key={i} className={`flex max-w-[80%] flex-col ${mine ? 'self-end items-end' : 'items-start'}`}>
              <span className="text-[11px] text-stone-400">{who}</span>
              <span className={`rounded-2xl px-3 py-1.5 text-sm ${mine ? 'bg-green-700 text-white' : 'bg-stone-100'}`}>{m.text}</span>
            </li>
          );
        })}
      </ul>
      <form
        className="flex gap-2 border-t border-stone-100 p-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) onSend(text.trim());
          setText('');
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Scrie în grup…" className="flex-1 rounded-full bg-stone-100 px-4 py-2 text-sm outline-none" />
        <button type="submit" className="rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white">Trimite</button>
      </form>
    </div>
  );
}
