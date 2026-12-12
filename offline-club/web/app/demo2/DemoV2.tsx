'use client';

import { useMemo, useState } from 'react';
import type { SocialStyle } from '@/lib/scoring';
import { buildActivityFeed } from '@/lib/demo2/feed';
import { REWARDS, START_WALLET, award, buy, toggleEquip, type HamsterItem, type RewardKey, type Wallet } from '@/lib/demo2/hamster';
import ActivityCard, { type Stage } from './ActivityCard';
import Hamster from './Hamster';
import Shop from './Shop';

const STYLES: { key: SocialStyle; label: string }[] = [
  { key: 'introvert', label: 'Introvertit' },
  { key: 'middle', label: 'La mijloc' },
  { key: 'extrovert', label: 'Extrovertit' },
];

export default function DemoV2() {
  const [style, setStyle] = useState<SocialStyle>('middle');
  const [day, setDay] = useState(1);
  const [wallet, setWallet] = useState<Wallet>(START_WALLET);
  const [stages, setStages] = useState<Record<string, Stage>>({});
  const [friends, setFriends] = useState<string[]>([]);
  const [shopOpen, setShopOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const feed = useMemo(() => buildActivityFeed(style, day), [style, day]);

  const earn = (keys: RewardKey[]) => {
    setWallet((w) => keys.reduce(award, w));
    const total = keys.reduce((s, k) => s + REWARDS[k].coins, 0);
    setToast(`+${total} 🌰 · ${keys.map((k) => REWARDS[k].label).join(' + ')}`);
    window.setTimeout(() => setToast(null), 3500);
  };

  const meet = (id: string) => {
    setStages((s) => ({ ...s, [id]: 'verified' }));
    if (id.includes('run')) setWallet((w) => ({ ...w, verifiedRuns: w.verifiedRuns + 1 }));
    earn(['verifiedActivity', 'firstMeeting']);
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-widest text-green-700">Offline Club · demo v2</p>
        <h1 className="text-2xl font-bold tracking-tight">Bună, Ana. Ce faci azi offline?</h1>
        <p className="text-sm text-foreground/60">
          Nu-ți propunem oameni de adăugat, ci activități reale cu oameni care au aceleași obiceiuri. Prieteniile vin după.
        </p>
      </header>

      <section className="rounded-2xl border border-foreground/10 p-4">
        <div className="flex items-center gap-4">
          <Hamster look={wallet.equipped} size={112} title="Chiț, hamsterul Anei" />
          <div className="flex flex-col gap-1">
            <p className="text-lg font-semibold">Chiț</p>
            <p className="text-sm">🌰 <b className="tabular-nums">{wallet.coins}</b> bănuți</p>
            <p className="text-sm">🔥 {wallet.streakWeeks} săptămâni la rând cu ieșit afară</p>
            <button type="button" onClick={() => setShopOpen((o) => !o)} className="mt-1 w-fit rounded-full border border-foreground/15 px-3 py-1 text-xs font-semibold hover:bg-foreground/5">
              {shopOpen ? 'Închide magazinul' : 'Magazin'}
            </button>
          </div>
        </div>
        <p className="mt-3 text-xs text-foreground/60">
          Chiț crește doar din ce faci offline. Pentru timpul petrecut în aplicație nu primești nimic.
        </p>
        {shopOpen && (
          <div className="mt-3 flex flex-col gap-3">
            <Shop wallet={wallet} onBuy={(i: HamsterItem) => setWallet((w) => buy(w, i))} onToggle={(i: HamsterItem) => setWallet((w) => toggleEquip(w, i))} />
            <details className="text-xs text-foreground/70">
              <summary className="cursor-pointer font-medium">Cum câștigi bănuți</summary>
              <ul className="mt-1 space-y-0.5 pl-1">
                {Object.values(REWARDS).map((r) => (
                  <li key={r.label}>🌰 +{r.coins} · {r.label}</li>
                ))}
              </ul>
              <button type="button" onClick={() => earn(['offlineWeek', 'screenTimeDrop'])} className="mt-2 underline underline-offset-2">
                Simulează sfârșitul săptămânii
              </button>
            </details>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <span className="text-xs font-medium text-foreground/60">Stil social</span>
        <div className="grid grid-cols-3 gap-1 rounded-full bg-foreground/5 p-1">
          {STYLES.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setStyle(s.key)}
              aria-pressed={style === s.key}
              className={`rounded-full px-2 py-1.5 text-sm font-medium transition-colors ${style === s.key ? 'bg-background shadow-sm' : 'text-foreground/60 hover:text-foreground'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-foreground/60">
          {feed.cards.length} activități azi{style === 'introvert' ? ', doar în grupuri mici (maximum 6 oameni)' : ''}.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        {feed.cards.map((c) => (
          <ActivityCard
            key={`${style}-${day}-${c.id}`}
            card={c}
            stage={stages[c.id] ?? 'open'}
            friends={friends}
            onJoin={() => setStages((s) => ({ ...s, [c.id]: 'joined' }))}
            onMeet={() => meet(c.id)}
            onFriend={(id) => setFriends((f) => [...f, id])}
          />
        ))}
      </section>

      <details className="rounded-xl bg-foreground/5 p-3 text-sm">
        <summary className="cursor-pointer font-medium">Cum alegem activitățile</summary>
        <div className="mt-2 flex flex-col gap-2 text-xs text-foreground/70">
          <p className="font-mono">Scor = 0,35·Interes + 0,25·Aceleași ore + 0,15·Încredere + 0,15·Distanță + 0,10·Mărime</p>
          <p>Interes: ce faci pe telefon (Spotify → karaoke, TikTok → stand-up) și hobby-urile tale. Ce faci pe telefon contează puțin mai mult: asta mutăm offline.</p>
          <p>Nu ți le arătăm pe acestea: {feed.hidden.map((h) => `${h.title} (${h.reason})`).join('; ')}.</p>
        </div>
      </details>

      <footer className="flex flex-col items-center gap-3 py-4 text-center">
        <p className="text-lg font-semibold">Atât pentru azi. Ne vedem afară.</p>
        <button type="button" onClick={() => setDay((d) => d + 1)} className="text-xs text-foreground/50 underline underline-offset-2 hover:text-foreground">
          Simulează ziua următoare
        </button>
      </footer>

      {toast && (
        <div role="status" className="fixed inset-x-4 bottom-4 mx-auto max-w-md rounded-full bg-green-800 px-4 py-2 text-center text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </main>
  );
}
