'use client';

import type { ActivityCard as Card } from '@/lib/demo2/feed';
import { lookFor } from '@/lib/demo2/hamster';
import Hamster from './Hamster';

export type Stage = 'open' | 'joined' | 'verified';

const COMPONENTS: { key: keyof Card['components']; label: string }[] = [
  { key: 'interest', label: 'Interes' },
  { key: 'T', label: 'Aceleași ore' },
  { key: 'I', label: 'Încredere' },
  { key: 'D', label: 'Distanță' },
  { key: 'size', label: 'Mărime' },
];

interface Props {
  card: Card;
  stage: Stage;
  friends: string[];
  onJoin: () => void;
  onMeet: () => void;
  onFriend: (id: string) => void;
}

export default function ActivityCard({ card, stage, friends, onJoin, onMeet, onFriend }: Props) {
  const going = card.participants.length + (stage === 'open' ? 0 : 1);
  const confirmed = going >= card.minParticipants;
  const free = card.capacity - going;

  return (
    <article className="rounded-2xl border border-foreground/10 bg-background p-4 shadow-sm">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold leading-snug">{card.title}</h3>
          <p className="mt-0.5 text-sm text-foreground/70">
            {card.when} · {card.placeName} · {card.distanceKm} km
          </p>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-2xl font-bold tabular-nums text-green-700">{card.score.toFixed(2)}</div>
          <div className="text-[10px] uppercase tracking-wide text-foreground/50">potrivire</div>
        </div>
      </header>

      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
        <span className="rounded-full bg-foreground/5 px-2 py-0.5">
          {going}/{card.capacity} oameni{free > 0 ? ` · ${free} ${free === 1 ? 'loc liber' : 'locuri libere'}` : ' · complet'}
        </span>
        <span className={`rounded-full px-2 py-0.5 ${confirmed ? 'bg-green-50 text-green-800 ring-1 ring-green-200' : 'bg-amber-50 text-amber-800'}`}>
          {confirmed ? '✓ Confirmată' : `Se confirmă la ${card.minParticipants} oameni`}
        </span>
        {card.womenOnly && <span className="rounded-full bg-pink-50 px-2 py-0.5 text-pink-800">doar femei</span>}
        {card.exploration && (
          <span className="rounded-full bg-purple-100 px-2 py-0.5 text-purple-800" title="Din cei 20% aleși aleatoriu, ca nicio activitate să nu rămână invizibilă">
            Descoperire
          </span>
        )}
      </div>

      {card.reasons.length > 0 && (
        <ul className="mt-3 space-y-0.5 text-sm text-foreground/80">
          {card.reasons.map((r) => (
            <li key={r}>• {r}</li>
          ))}
        </ul>
      )}

      <div className="mt-3 rounded-xl bg-foreground/[0.03] p-2">
        <p className="mb-1 px-1 text-xs font-medium text-foreground/60">Cine mai vine</p>
        <ul className="flex flex-col gap-1">
          {card.participants.map((p) => (
            <li key={p.id} className="flex items-center gap-2 rounded-lg px-1 py-0.5">
              <Hamster look={lookFor(p.id)} size={36} title={`Hamsterul lui ${p.name}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {p.name}, {p.age} <span className="text-xs font-normal text-green-800">· {p.trustLabel}</span>
                </p>
                {p.common && <p className="truncate text-xs italic text-foreground/60">{p.common}</p>}
              </div>
              {stage === 'verified' &&
                (friends.includes(p.id) ? (
                  <span className="text-xs text-green-700">Cerere trimisă ✓</span>
                ) : (
                  <button type="button" onClick={() => onFriend(p.id)} className="rounded-full border border-green-700 px-2 py-0.5 text-xs font-semibold text-green-800 hover:bg-green-50">
                    + Prieten
                  </button>
                ))}
            </li>
          ))}
        </ul>
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium text-foreground/60 hover:text-foreground">De ce ți-o propunem?</summary>
        <div className="mt-2 flex flex-col gap-1.5">
          {COMPONENTS.map(({ key, label }) => (
            <div key={key} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-2 text-xs">
              <span className="text-foreground/60">{label}</span>
              <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10">
                <div className="h-full rounded-full bg-green-600" style={{ width: `${Math.round(card.components[key] * 100)}%` }} />
              </div>
              <span className="text-right font-mono tabular-nums text-foreground/70">{card.components[key].toFixed(2)}</span>
            </div>
          ))}
        </div>
      </details>

      <div className="mt-3">
        {stage === 'open' && (
          <button type="button" onClick={onJoin} className="w-full rounded-full bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800">
            Intră în activitate
          </button>
        )}
        {stage === 'joined' && (
          <div className="flex flex-col gap-2">
            <p className="text-center text-sm text-green-800">Ai intrat ✓ Ne vedem {card.when}.</p>
            <button type="button" onClick={onMeet} className="w-full rounded-full border border-green-700 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-50">
              Simulează întâlnirea (confirmare cu cod de 4 cifre)
            </button>
          </div>
        )}
        {stage === 'verified' && (
          <p className="rounded-xl bg-green-50 p-2 text-center text-sm text-green-900">
            Activitate verificată ✓ Acum îi poți adăuga ca prieteni pe cei pe care i-ai cunoscut.
          </p>
        )}
      </div>
    </article>
  );
}
