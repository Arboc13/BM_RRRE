'use client';

import { useMemo, useRef, useState } from 'react';
import { ACTIVITIES, ANDREI, WAITLIST, meetingCode, personById, placeById, type Me, type SocialStyle } from '@/lib/demo3/data';
import { buildFeed, formatMinutes, formatTime, habitOverlapMinutes, trustBreakdown, formatWhen } from '@/lib/demo3/feed';
import { IMPRESSION_TAGS } from '@/lib/trust/impressions';
import './demo3.css';
import FeedView from './FeedView';
import HowItWorks from './HowItWorks';
import { Backdrop } from './motion';
import PlacesView from './PlacesView';
import ProfileView from './ProfileView';
import { initialActivityState, type ActivityActions, type ActivityState } from './types';
import { Avatar, TrustBadge } from './ui';

type Tab = 'feed' | 'profile' | 'places' | 'how';
const TABS: { key: Tab; label: string }[] = [
  { key: 'feed', label: 'Azi' },
  { key: 'profile', label: 'Profil' },
  { key: 'places', label: 'Locuri' },
  { key: 'how', label: 'Cum funcționează' },
];

const GREETINGS = ['Salut! Abia aștept 🙂', 'Ne vedem acolo. Ajung cu 5 minute mai devreme și iau o masă.', 'Eu sunt cu geaca verde, să mă recunoașteți.'];
const NOTIFY_ACTIVITY = 'board-games';

export default function DemoV3() {
  const [tab, setTab] = useState<Tab>('feed');
  const [style, setStyleState] = useState<SocialStyle>(ANDREI.style);
  const [sameGenderOnly, setSameGenderState] = useState(false);
  const [index, setIndex] = useState(0);
  const [states, setStates] = useState<Record<string, ActivityState>>({});
  const [friends, setFriends] = useState<string[]>([]);
  const [progress, setProgress] = useState({ verified: 0, impressions: 0, minutes: 0 });
  const [toast, setToast] = useState<string | null>(null);
  const [notification, setNotification] = useState(false);
  const toastTimer = useRef<number | undefined>(undefined);

  const me: Me = useMemo(() => {
    const base = {
      ...ANDREI,
      verifiedActivities: ANDREI.verifiedActivities + progress.verified,
      positiveImpressions: ANDREI.positiveImpressions + progress.impressions,
      minutesWon: ANDREI.minutesWon + progress.minutes,
    };
    return { ...base, trustScore: trustBreakdown(base).total };
  }, [progress]);

  const feed = useMemo(() => buildFeed(ANDREI, { style, sameGenderOnly }), [style, sameGenderOnly]);

  const say = (text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  };
  const setStyle = (s: SocialStyle) => {
    setStyleState(s);
    setIndex(0);
  };
  const setSameGenderOnly = (v: boolean) => {
    setSameGenderState(v);
    setIndex(0);
  };

  const actionsFor = (id: string): ActivityActions => {
    const activity = ACTIVITIES.find((a) => a.id === id);
    if (!activity) throw new Error(`Unknown activity ${id}`);
    const get = () => states[id] ?? initialActivityState();
    const patch = (p: Partial<ActivityState>) => setStates((s) => ({ ...s, [id]: { ...(s[id] ?? initialActivityState()), ...p } }));
    const others = () => [...activity.participantIds, ...get().extraIds];
    const confirmedChat = (ids: string[]) => ids.slice(0, 3).map((from, i) => ({ from, text: GREETINGS[i] }));

    return {
      join: () => {
        const ids = others();
        if (ids.length + 1 >= activity.minParticipants) {
          patch({ stage: 'confirmed', messages: confirmedChat(ids) });
          say('Te-ai înscris și s-a atins minimul: activitatea e confirmată.');
        } else {
          patch({ stage: 'joined' });
          say('Te-ai înscris.');
        }
      },
      addPerson: () => {
        const ids = others();
        const next = WAITLIST.find((p) => !ids.includes(p));
        if (!next) return;
        const all = [...ids, next];
        const reached = all.length + 1 >= activity.minParticipants;
        patch({ extraIds: [...get().extraIds, next], ...(reached ? { stage: 'confirmed' as const, messages: confirmedChat(all) } : {}) });
        say(`${personById(next)?.name} s-a înscris${reached ? '. Confirmată!' : '.'}`);
      },
      cancel: () => patch({ stage: 'cancelled' }),
      arrive: () => patch({ stage: 'checkin' }),
      verify: (code) => {
        const ok = others().some((p) => meetingCode(id, p) === code);
        if (!ok) return false;
        const minutes = habitOverlapMinutes(activity, ANDREI.habits);
        patch({ stage: 'verified' });
        setProgress((p) => ({ ...p, verified: p.verified + 1, minutes: p.minutes + minutes }));
        say(`Activitate verificată · +5 încredere${minutes ? ` · +${formatMinutes(minutes)} câștigate` : ''}`);
        const from = personById(others()[0]);
        window.setTimeout(() => {
          setProgress((p) => ({ ...p, impressions: p.impressions + 1 }));
          say(`${from?.name} ți-a lăsat o impresie: „${IMPRESSION_TAGS[0].label}” · +3 încredere`);
        }, 3800);
        return true;
      },
      toggleTag: (pid, tag) => {
        const current = get().tags[pid] ?? [];
        const nextTags = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag].slice(-3);
        patch({ tags: { ...get().tags, [pid]: nextTags } });
      },
      addFriend: (pid) => {
        setFriends((f) => (f.includes(pid) ? f : [...f, pid]));
        say(`Tu și ${personById(pid)?.name} sunteți acum prieteni.`);
      },
      report: (pid) => say(`Raportul despre ${personById(pid)?.name} a mers privat la moderare. Nu apare nicăieri public.`),
      reinvite: () => {
        patch({ reinvited: true });
        say('Invitație trimisă pentru săptămâna viitoare, aceeași zi și oră.');
      },
      send: (text) => patch({ messages: [...get().messages, { from: ANDREI.id, text }] }),
      next: () => setIndex((i) => Math.min(feed.cards.length - 1, i + 1)),
    };
  };

  const notifyActivity = ACTIVITIES.find((a) => a.id === NOTIFY_ACTIVITY);
  const openNotified = () => {
    setNotification(false);
    setTab('feed');
    const i = feed.cards.findIndex((c) => c.activity.id === NOTIFY_ACTIVITY);
    if (i >= 0) setIndex(i);
  };

  return (
    <div className="relative min-h-screen bg-stone-50 text-stone-900">
      <Backdrop />
      <header className="sticky top-0 z-20 border-b border-white/60 bg-white/70 shadow-sm shadow-stone-900/5 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:flex-nowrap sm:px-6">
          <div className="flex items-center gap-2">
            <span className="oc-pulse flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-green-600 to-emerald-700 text-sm font-bold text-white">O</span>
            <span className="text-lg font-bold tracking-tight">OutThere</span>
            <span className="hidden rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 sm:inline">demo · date inventate</span>
          </div>
          <nav className="order-last flex w-full flex-wrap gap-1 sm:order-none sm:w-auto sm:flex-1 sm:flex-nowrap sm:overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-current={tab === t.key}
                className={`whitespace-nowrap rounded-full px-3 py-2.5 text-sm sm:px-3.5 sm:py-1.5 font-medium transition-all duration-300 ${tab === t.key ? 'bg-stone-900 text-white shadow-md' : 'text-stone-600 hover:bg-white/80'}`}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setNotification(true)}
            title="Simulează notificarea de la începutul intervalului"
            className="hidden rounded-full border border-stone-200 bg-white/70 px-3 py-1.5 text-sm transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md md:block"
          >
            🔔 Simulează notificarea
          </button>
          <button type="button" onClick={() => setTab('profile')} className="ml-auto flex items-center gap-2 sm:ml-0">
            <Avatar id={me.id} name={me.name} size="sm" />
            <span className="hidden text-sm font-medium lg:inline">{me.name}</span>
            <span className="hidden lg:inline"><TrustBadge score={me.trustScore} /></span>
          </button>
        </div>
      </header>

      <main key={tab} className="oc-fade-up relative mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {tab === 'feed' && (
          <FeedView
            me={me}
            feed={feed}
            index={Math.min(index, Math.max(0, feed.cards.length - 1))}
            setIndex={setIndex}
            states={states}
            friends={friends}
            actionsFor={actionsFor}
            style={style}
            setStyle={setStyle}
            sameGenderOnly={sameGenderOnly}
            setSameGenderOnly={setSameGenderOnly}
          />
        )}
        {tab === 'profile' && <ProfileView me={me} friends={friends} sameGenderOnly={sameGenderOnly} setSameGenderOnly={setSameGenderOnly} />}
        {tab === 'places' && <PlacesView />}
        {tab === 'how' && <HowItWorks />}
      </main>

      <footer className="relative mx-auto max-w-7xl px-4 pb-10 text-center text-sm text-stone-400 sm:px-6">
        Atât pentru azi. Ne vedem offline.
      </footer>

      {notification && notifyActivity && (
        <div role="alert" className="oc-notify fixed right-4 top-20 z-30 w-[22rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-stone-200 bg-white/95 p-4 shadow-xl backdrop-blur">
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-green-700 text-[10px] font-bold text-white">O</span>
            OutThere · acum
          </div>
          <p className="mt-2 text-sm">
            <b>E 18:00, de obicei acum te joci pe telefon.</b> {formatWhen(notifyActivity.startsAt).split(',')[0]} la {formatTime(notifyActivity.startsAt)} e board games la{' '}
            {Math.round(placeById(notifyActivity.placeId).distanceKm * 1000)} m de tine, {notifyActivity.participantIds.length} din {notifyActivity.minParticipants} locuri minime ocupate.
          </p>
          <p className="mt-1 text-[11px] text-stone-400">Doar pentru cei cu peste 4 ore pe zi pe telefon (Andrei are {formatMinutes(ANDREI.dailyMinutes)}).</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={openNotified} className="rounded-full bg-green-700 px-4 py-1.5 text-sm font-semibold text-white hover:bg-green-800">Vezi activitatea</button>
            <button type="button" onClick={() => setNotification(false)} className="rounded-full px-3 py-1.5 text-sm text-stone-500 hover:bg-stone-100">Mai târziu</button>
          </div>
        </div>
      )}

      {toast && (
        <div key={toast} role="status" className="oc-toast fixed inset-x-4 bottom-6 z-30 mx-auto w-fit max-w-[calc(100vw-2rem)] rounded-full bg-stone-900 px-5 py-2.5 text-center text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
