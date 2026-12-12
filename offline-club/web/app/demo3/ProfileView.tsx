'use client';

import { TRUST_LEVEL_LABELS, TRUST_LEVEL_MIN_SCORE, TRUST_LEVELS, trustLevel } from '@/lib/trust/levels';
import { CATEGORY_LABELS, HOBBY_LABELS, personById, type Me } from '@/lib/demo3/data';
import { dayName, formatDays, formatMinutes, formatWindow, trustBreakdown, usageGrid } from '@/lib/demo3/feed';
import { useCountUp } from './motion';
import { Avatar, Card, CardTitle, Toggle } from './ui';

const STYLE_LABELS = { introvert: 'introvertit', middle: 'la mijloc', extrovert: 'extrovertit' } as const;

interface Props {
  me: Me;
  friends: string[];
  sameGenderOnly: boolean;
  setSameGenderOnly: (v: boolean) => void;
}

export default function ProfileView({ me, friends, sameGenderOnly, setSameGenderOnly }: Props) {
  const trust = trustBreakdown(me);
  const minutesShown = useCountUp(me.minutesWon, 900);
  const trustShown = useCountUp(trust.total, 900);
  const level = trustLevel(trust.total);
  const nextLevel = TRUST_LEVELS[TRUST_LEVELS.indexOf(level) + 1];
  const grid = usageGrid(me.habits);
  const badges = [
    { icon: '🌱', label: 'Prima activitate', on: me.verifiedActivities >= 1 },
    { icon: '🔁', label: '3 activități verificate', on: me.verifiedActivities >= 3 },
    { icon: '🏅', label: '5 activități verificate', on: me.verifiedActivities >= 5 },
    { icon: '🤝', label: 'Primul prieten', on: friends.length >= 1 },
    { icon: '⏳', label: '5 ore câștigate', on: me.minutesWon >= 300 },
    { icon: '🌙', label: 'O seară fără telefon', on: false },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Avatar id={me.id} name={me.name} size="lg" />
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{me.name}, {me.age}</h1>
            <p className="text-stone-500">
              {me.city} · {me.hobbies.map((h) => HOBBY_LABELS[h]).join(', ')} · stil {STYLE_LABELS[me.style]}
            </p>
          </div>
        </div>

        <Card>
          <CardTitle aside={<span className="text-xs text-stone-400">văzute doar de tine</span>}>Obiceiurile tale</CardTitle>
          <div className="grid gap-3 sm:grid-cols-3">
            {me.habits.map((h) => (
              <div key={`${h.category}-${h.fromHour}`} className="flex flex-col gap-1 rounded-xl bg-stone-50 p-4">
                <span className="text-lg font-semibold capitalize">{CATEGORY_LABELS[h.category]}</span>
                <span className="text-sm">{formatDays(h.days)}, {formatWindow(h)}</span>
                <span className="text-sm text-stone-500">în medie {formatMinutes(h.avgMinutes)}</span>
                <span className={`mt-1 w-fit rounded-full px-2 py-0.5 text-[11px] font-medium ${h.source === 'phone' ? 'bg-green-50 text-green-800' : 'bg-violet-50 text-violet-800'}`}>
                  {h.source === 'phone' ? 'din telefon' : 'din chestionar'}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle aside={<span className="text-xs text-stone-400">media ultimelor 14 zile, din aplicația Android</span>}>Când stai pe telefon</CardTitle>
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-[3px] text-[10px] text-stone-400">
              <thead>
                <tr>
                  <th />
                  {Array.from({ length: 24 }, (_, h) => (
                    <th key={h} className="font-normal">{h % 3 === 0 ? h : ''}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.map((row, d) => (
                  <tr key={d}>
                    <th className="pr-2 text-right font-normal capitalize">{dayName(d).slice(0, 3)}</th>
                    {row.map((m, h) => (
                      <td
                        key={h}
                        title={`${dayName(d)}, ${h}:00 · ${m} min`}
                        className="oc-pop h-5 min-w-4 rounded-[3px] transition-transform hover:scale-125"
                        style={{ animationDelay: `${(d * 24 + h) * 4}ms`, backgroundColor: m === 0 ? '#f5f5f4' : `rgba(21, 128, 61, ${0.1 + (m / 60) * 0.9})` }}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-stone-500">
            Un obicei e un interval de 2 ore cu peste 45 de minute pe aceeași categorie, în cel puțin 3 zile pe săptămână. Pe server ajung doar categoria, ora și minutele.
          </p>
        </Card>

        <Card>
          <CardTitle aside={<span className="text-xs text-stone-400">completat la înregistrare</span>}>Chestionarul inițial</CardTitle>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {me.questionnaire.map((q) => (
              <div key={q.question}>
                <dt className="text-xs text-stone-500">{q.question}</dt>
                <dd className="text-sm font-medium">{q.answer}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-stone-500">Până strânge aplicația destule date, obiceiurile vin din chestionar. Apoi le completează datele de pe telefon.</p>
        </Card>
      </div>

      <aside className="flex flex-col gap-4">
        <Card className="oc-gradient border-0 bg-gradient-to-br from-green-600 via-emerald-700 to-teal-800 text-white shadow-lg shadow-green-900/20">
          <p className="text-sm text-white/80">Timp câștigat</p>
          <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">{formatMinutes(minutesShown)}</p>
          <p className="mt-1 text-sm text-white/80">din obiceiurile vechi, înlocuite cu activități reale, luna asta</p>
        </Card>

        <Card>
          <CardTitle aside={<span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800">{TRUST_LEVEL_LABELS[level]}</span>}>Încredere</CardTitle>
          <div className="h-2 rounded-full bg-stone-100">
            <div className="h-2 rounded-full bg-gradient-to-r from-green-600 to-emerald-400" style={{ width: `${trustShown}%` }} />
          </div>
          <p className="mt-2 text-xs text-stone-500">
            {nextLevel ? `Încă ${TRUST_LEVEL_MIN_SCORE[nextLevel] - trust.total} puncte până la „${TRUST_LEVEL_LABELS[nextLevel]}”.` : 'Nivelul maxim.'} Ceilalți văd doar nivelul, nu cifra.
          </p>
          <ul className="mt-3 flex flex-col gap-1.5 text-sm">
            {trust.rows.map((r) => (
              <li key={r.label} className="flex justify-between gap-2">
                <span>{r.label} <span className="text-xs text-stone-400">{r.detail}</span></span>
                <span className="font-mono tabular-nums">+{r.points}</span>
              </li>
            ))}
            <li className="flex justify-between gap-2 text-stone-400">
              <span>Absență neanunțată</span>
              <span className="font-mono">−15</span>
            </li>
          </ul>
        </Card>

        <Card>
          <CardTitle>Insigne</CardTitle>
          <ul className="grid grid-cols-3 gap-2">
            {badges.map((b) => (
              <li key={b.label} className={`oc-lift flex flex-col items-center gap-1 rounded-xl p-2 text-center ${b.on ? 'oc-pop bg-amber-50' : 'bg-stone-50 opacity-40 grayscale'}`}>
                <span className="text-2xl" aria-hidden>{b.icon}</span>
                <span className="text-[11px] leading-tight">{b.label}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardTitle>Prieteni</CardTitle>
          {friends.length === 0 ? (
            <p className="text-sm text-stone-500">Îi poți adăuga doar după o activitate verificată împreună.</p>
          ) : (
            <ul className="flex flex-wrap gap-3">
              {friends.map((id) => {
                const p = personById(id);
                return p ? (
                  <li key={id} className="flex items-center gap-2 text-sm">
                    <Avatar id={id} name={p.name} size="sm" /> {p.name}
                  </li>
                ) : null;
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardTitle>Setări</CardTitle>
          <div className="flex flex-col gap-4">
            <Toggle checked={sameGenderOnly} onChange={setSameGenderOnly} label="Doar același gen" hint="Și activități doar pentru femei, pentru utilizatoare." />
            <p className="text-xs text-stone-500">Telefon conectat cu codul de 6 cifre. Poți deconecta telefonul și șterge datele oricând.</p>
          </div>
        </Card>
      </aside>
    </div>
  );
}
