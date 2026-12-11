'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { authFetch } from '@/lib/auth/fetch';
import type { ApiError } from '@/lib/api/http';
import type { FeedResponse } from '@/app/api/feed/cards';
import FeedCardView from './FeedCardView';

type State =
  | { status: 'loading' }
  | { status: 'incomplete' }
  | { status: 'error'; message: string }
  | { status: 'ready'; feed: FeedResponse };

const GENERIC_ERROR = 'Nu am putut încărca sugestiile. Încearcă din nou.';

async function fetchFeed(): Promise<State> {
  try {
    const res = await authFetch('/api/feed');
    const body = (await res.json().catch(() => null)) as FeedResponse | ApiError | null;
    if (res.ok && body && 'cards' in body) return { status: 'ready', feed: body };
    const error = body && 'error' in body ? body.error : null;
    if (res.status === 409 && error?.code === 'profile_incomplete') return { status: 'incomplete' };
    return { status: 'error', message: error?.message ?? GENERIC_ERROR };
  } catch {
    return { status: 'error', message: 'Nu ne-am putut conecta. Verifică internetul și încearcă din nou.' };
  }
}

const linkClass =
  'rounded-full bg-green-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-green-800';

export default function FeedView() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    fetchFeed().then((s) => active && setState(s));
    return () => {
      active = false;
    };
  }, []);

  const retry = useCallback(async () => {
    setState({ status: 'loading' });
    setState(await fetchFeed());
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6">
      <header className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-widest text-green-700">Offline Club</p>
        <h1 className="text-2xl font-bold tracking-tight">Sugestiile de azi</h1>
        {state.status === 'ready' && state.feed.cards.length > 0 && (
          <p className="text-sm text-foreground/60">
            {state.feed.cards.length} {state.feed.cards.length === 1 ? 'sugestie' : 'sugestii'} pentru azi. Atât, ca să nu stai pe telefon.
          </p>
        )}
      </header>

      {state.status === 'loading' && <p className="py-10 text-center text-sm text-foreground/60">Căutăm oameni pentru tine…</p>}

      {state.status === 'incomplete' && (
        <section className="flex flex-col items-center gap-4 rounded-2xl bg-foreground/5 p-6 text-center">
          <p className="text-sm">Ca să-ți găsim oameni potriviți, avem nevoie de profilul tău complet: data nașterii, genul, orașul și hobby-urile.</p>
          <Link href="/onboarding" className={linkClass}>
            Completează profilul
          </Link>
        </section>
      )}

      {state.status === 'error' && (
        <section className="flex flex-col items-center gap-4 rounded-2xl bg-red-50 p-6 text-center text-red-900">
          <p role="alert" className="text-sm">
            {state.message}
          </p>
          <button type="button" onClick={retry} className={linkClass}>
            Încearcă din nou
          </button>
        </section>
      )}

      {state.status === 'ready' && state.feed.cards.length === 0 && (
        <section className="flex flex-col items-center gap-3 rounded-2xl bg-foreground/5 p-6 text-center">
          <p className="font-medium">Azi n-am găsit pe nimeni potrivit în apropiere.</p>
          <p className="text-sm text-foreground/60">
            Adaugă mai multe hobby-uri sau revino mâine. Apar oameni noi în fiecare zi.
          </p>
          <Link href="/onboarding" className="text-sm text-green-700 underline underline-offset-2">
            Editează hobby-urile
          </Link>
        </section>
      )}

      {state.status === 'ready' && state.feed.cards.length > 0 && (
        <>
          <section className="flex flex-col gap-3">
            {state.feed.cards.map((c) => (
              <FeedCardView key={`${c.kind}-${c.targetUserId ?? c.groupId}`} card={c} />
            ))}
          </section>
          <footer className="py-8 text-center">
            <p className="text-lg font-semibold">Atât pentru azi. Ne vedem afară.</p>
          </footer>
        </>
      )}
    </main>
  );
}
