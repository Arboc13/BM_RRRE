"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { EventPhotoBackdrop } from "@/app/_ui/EventPhoto";
import { CalendarIcon, CompassIcon, PeopleIcon, PinIcon } from "@/app/_ui/icons";
import {
  ActivityActionError,
  STATUS_LABELS,
  TRUST_LABELS,
  canJoin,
  formatStart,
  isLateWithdrawal,
  joinActivity,
  leaveActivity,
  loadActivityCard,
  missingForMinimum,
  seatsLeft,
  type ActivityCard,
  type ActivityStatus,
  type TrustLevel,
} from "@/lib/activities";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Confetti } from "../../_ui/ui";
import { alertError, primaryButton, secondaryButton } from "../../_ui/styles";
import { SeatBar } from "../_components/SeatBar";
import { loadConfirmedUserIds, loadMyCode, loadMyParticipations, refreshStatuses, type MyParticipation } from "../data";
import { activityPhase, canExchangeCodes, formatDuration, mapsUrl, phaseLine } from "../logic";
import { useNow } from "../useNow";
import { CodeExchange } from "./CodeExchange";
import { DemoCheckIn } from "./DemoCheckIn";
import { SafetyBox } from "./SafetyBox";
import { InviteFriends } from "./InviteFriends";
import { canInviteTo } from "../social";

interface Loaded {
  card: ActivityCard | null;
  userId: string | null;
  mine: MyParticipation | null;
  confirmedIds: Set<string>;
  myCode: string | null;
}

async function loadAll(id: string): Promise<Loaded> {
  const supabase = getSupabaseBrowserClient();
  await refreshStatuses(supabase);
  const [{ data: auth }, card] = await Promise.all([supabase.auth.getSession(), loadActivityCard(supabase, id)]);
  const userId = auth.session?.user.id ?? null;
  const empty: Loaded = { card, userId, mine: null, confirmedIds: new Set(), myCode: null };
  if (!card || !card.i_joined || !userId) return empty;

  const codeRelevant = card.status === "confirmed" || card.status === "verified";
  const [mine, confirmedIds, myCode] = await Promise.all([
    loadMyParticipations(supabase, userId, [card.id])
      .then((m) => m.get(card.id) ?? null)
      .catch(() => null),
    loadConfirmedUserIds(supabase, card.id).catch(() => new Set<string>()),
    codeRelevant ? loadMyCode(supabase, card.id).catch(() => null) : Promise.resolve(null),
  ]);
  return { ...empty, mine, confirmedIds, myCode };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ActivityView() {
  const { id } = useParams<{ id: string }>();
  const validId = typeof id === "string" && UUID_RE.test(id);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<"confirmed" | "verified" | null>(null);

  const reload = useCallback(async (): Promise<Loaded | null> => {
    try {
      const fresh = await loadAll(id);
      setData(fresh);
      setError(null);
      return fresh;
    } catch {
      setError("Nu am putut încărca activitatea. Reîncarcă pagina.");
      return null;
    }
  }, [id]);

  useEffect(() => {
    if (!validId) return;
    let active = true;
    loadAll(id)
      .then((loaded) => active && setData(loaded))
      .catch(() => active && setError("Nu am putut încărca activitatea. Reîncarcă pagina."));
    return () => {
      active = false;
    };
  }, [id, validId]);

  if (!validId || (data && !data.card)) return <NotFound />;
  if (!data) {
    return error ? (
      <p className={alertError} role="alert">
        {error}
      </p>
    ) : (
      <div className="h-96 animate-pulse rounded-3xl bg-white/60 motion-reduce:animate-none" aria-busy="true" aria-label="Se încarcă" />
    );
  }

  const card = data.card as ActivityCard;
  return (
    <Detail
      card={card}
      data={data}
      error={error}
      celebrate={celebrate}
      onChanged={async (prev, next) => {
        if (prev === "open" && next === "confirmed") setCelebrate("confirmed");
        await reload();
      }}
      onVerified={async () => {
        const nowIso = new Date().toISOString();
        setData((cur) => {
          if (!cur || !cur.card || !cur.userId) return cur;
          const nextConfirmed = new Set(cur.confirmedIds);
          nextConfirmed.add(cur.userId);
          return {
            ...cur,
            confirmedIds: nextConfirmed,
            mine: cur.mine
              ? { ...cur.mine, confirmed_at: cur.mine.confirmed_at ?? nowIso, no_show: false }
              : { activity_id: cur.card.id, confirmed_at: nowIso, no_show: false },
          };
        });
        const fresh = await reload();
        if (fresh?.card?.status === "verified") setCelebrate("verified");
      }}
    />
  );
}

function Detail({
  card,
  data,
  error,
  celebrate,
  onChanged,
  onVerified,
}: {
  card: ActivityCard;
  data: Loaded;
  error: string | null;
  celebrate: "confirmed" | "verified" | null;
  onChanged: (prev: ActivityStatus, next: ActivityStatus) => Promise<void>;
  onVerified: () => Promise<void>;
}) {
  const now = useNow();
  const phase = activityPhase(card, now);
  const maps = mapsUrl(card.place_lat, card.place_lng);
  const showCodes = card.i_joined && (card.status === "confirmed" || card.status === "verified");

  return (
    <div className="flex flex-col gap-6">
      <Link href="/activity" className="w-fit text-sm font-medium text-emerald-800 underline-offset-4 hover:underline">
        ← Activitățile mele
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <article
          aria-labelledby="activity-title"
          className="overflow-hidden rounded-3xl border border-white/60 bg-white/90 shadow-xl shadow-stone-900/5 backdrop-blur"
        >
          <header className="group relative flex min-h-[19rem] flex-col justify-between overflow-hidden bg-green-950 px-6 pb-8 pt-5 text-white sm:min-h-[22rem] sm:px-8">
            <EventPhotoBackdrop card={card} muted={card.status === "cancelled"} priority />
            <div className="relative flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-full bg-black/35 px-2.5 py-1">
                {card.format === "one_on_one" ? "1 la 1" : `Grup, ${card.min_participants}–${card.max_participants} oameni`}
              </span>
              {card.women_only && <span className="rounded-full bg-black/35 px-2.5 py-1">Doar pentru femei</span>}
              {card.i_joined && <span className="rounded-full bg-black/35 px-2.5 py-1">Ești înscris</span>}
              <span className="rounded-full bg-white px-2.5 py-1 text-stone-900">{STATUS_LABELS[card.status]}</span>
            </div>
            <div className="oc-fade-up relative" style={{ animationDelay: "250ms" }}>
              <h1 id="activity-title" className="text-3xl font-bold tracking-tight drop-shadow-sm sm:text-4xl">
                {card.title}
              </h1>
              <p className="mt-3 inline-flex rounded-full bg-black/35 px-3 py-1 text-sm font-medium" aria-live="polite">
                {phaseLine(phase, now)}
              </p>
            </div>
          </header>

          <div className="grid gap-6 px-6 py-6 sm:px-8 md:grid-cols-2">
            <dl className="flex flex-col gap-4 text-sm">
              <Fact icon={<CalendarIcon />} label="Când">
                {formatStart(card.starts_at, now)} ·{" "}
                {new Date(card.starts_at).toLocaleDateString("ro-RO", { day: "numeric", month: "long" })}
                <span className="block text-stone-500">Durează {formatDuration(card.duration_minutes)}</span>
              </Fact>
              <Fact icon={<PinIcon />} label="Unde">
                {card.place_name ? (
                  <>
                    <span className="font-medium">{card.place_name}</span>
                    {card.place_is_partner && (
                      <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                        partener
                      </span>
                    )}
                    {(card.place_address || card.place_neighborhood) && (
                      <span className="block text-stone-500">
                        {[card.place_address, card.place_neighborhood].filter(Boolean).join(" · ")}
                      </span>
                    )}
                    {maps && (
                      <a
                        href={maps}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-block font-medium text-emerald-800 underline underline-offset-4"
                      >
                        Deschide în Google Maps<span className="sr-only"> (se deschide într-o filă nouă)</span>
                      </a>
                    )}
                  </>
                ) : (
                  <span className="text-stone-500">Locul se anunță în curând.</span>
                )}
              </Fact>
              <Fact icon={<PeopleIcon />} label="Locuri">
                <SeatBar joined={card.joined_count} min={card.min_participants} max={card.max_participants} />
              </Fact>
            </dl>

            <div className="flex flex-col gap-2">
              <p className="text-xs font-medium uppercase tracking-wide text-stone-500">Cine vine</p>
              {card.participants.length === 0 ? (
                <p className="text-sm text-stone-500">Încă nimeni. Fii primul: cine primește aceeași propunere vede că ai intrat.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {card.participants.map((p) => {
                    const isMe = p.id === data.userId;
                    return (
                      <li key={p.id} className="oc-pop flex items-center gap-3">
                        <Initial name={isMe ? "Tu" : p.display_name} />
                        <span className="text-sm font-medium">{isMe ? "Tu" : p.display_name}</span>
                        <TrustPill level={p.trust_level} />
                        {data.confirmedIds.has(p.id) && <span className="text-xs text-green-700">✓ a confirmat</span>}
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-1 text-xs text-stone-500">Vezi doar numele și nivelul de încredere, nimic altceva.</p>
            </div>
          </div>

          <div key={card.status} className="oc-fade-up relative border-t border-stone-100 bg-stone-50/60 px-6 py-5 sm:px-8">
            {celebrate && <Confetti key={celebrate} />}
            {error && (
              <p className={`${alertError} mb-3`} role="alert">
                {error}
              </p>
            )}
            <Flow card={card} now={now} celebrate={celebrate} mine={data.mine} onChanged={onChanged} />
          </div>
        </article>

        <aside className="flex flex-col gap-6">
          {showCodes ? (
            <CodeExchange
              card={card}
              now={now}
              myCode={data.myCode}
              iConfirmed={Boolean(data.mine?.confirmed_at)}
              canExchange={canExchangeCodes(card, now)}
              celebrate={celebrate === "verified"}
              onVerified={onVerified}
            />
          ) : (
            card.i_joined &&
            card.status === "open" && (
              <section className="rounded-2xl border border-white/70 bg-white/80 p-5 text-sm text-stone-600 shadow-sm shadow-stone-900/5 backdrop-blur">
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Codul de la întâlnire</h2>
                Primești un cod din 4 cifre după ce activitatea e confirmată. Îl schimbi cu ceilalți la întâlnire.
                <DemoCheckIn card={card} onVerified={onVerified} className="mt-4" />
              </section>
            )
          )}
          {data.userId && canInviteTo(card, now) && <InviteFriends card={card} userId={data.userId} />}
          <SafetyBox card={card} now={now} maps={maps} />
        </aside>
      </div>
    </div>
  );
}

function Flow({
  card,
  now,
  celebrate,
  mine,
  onChanged,
}: {
  card: ActivityCard;
  now: Date;
  celebrate: "confirmed" | "verified" | null;
  mine: MyParticipation | null;
  onChanged: (prev: ActivityStatus, next: ActivityStatus) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const started = new Date(card.starts_at).getTime() <= now.getTime();
  const missing = missingForMinimum(card);
  const late = isLateWithdrawal(card, now);

  async function run(action: "join" | "leave") {
    setBusy(true);
    setActionError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      const next = action === "join" ? await joinActivity(supabase, card.id) : await leaveActivity(supabase, card.id);
      setConfirmLeave(false);
      await onChanged(card.status, next);
    } catch (err) {
      setActionError(err instanceof ActivityActionError ? err.message : "Nu am reușit. Încearcă din nou.");
    } finally {
      setBusy(false);
    }
  }

  const errorLine = actionError && (
    <p className={`${alertError} mt-3`} role="alert">
      {actionError}
    </p>
  );

  if (card.status === "cancelled") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">Nu s-au adunat destui oameni</p>
          <p className="text-sm text-stone-600">Am anulat-o cu 3 ore înainte. Nu pierzi nimic și nu contează la încredere.</p>
        </div>
        <Link href="/feed" className={`${primaryButton} w-auto`}>
          Vezi altă propunere
        </Link>
      </div>
    );
  }

  if (card.status === "verified") {
    return (
      <div className="flex flex-col gap-1">
        <p className={`font-semibold text-green-800 ${celebrate === "verified" ? "oc-pop" : ""}`}>✓ Activitatea a avut loc. Bravo că ați ieșit offline!</p>
        {card.i_joined && !mine?.confirmed_at && (
          <p className="text-sm text-stone-600">
            Tu nu ai confirmat încă cu un cod. Dacă ai fost acolo, introdu codul cuiva cât timp fereastra e deschisă.
          </p>
        )}
        {card.i_joined && mine?.confirmed_at && !mine.no_show && (
          <Link href={`/impressions/${card.id}`} className={`${primaryButton} mt-2 w-auto self-start`}>
            Lasă impresii și adaugă prieteni
          </Link>
        )}
      </div>
    );
  }

  if (started) {
    return (
      <p className="text-sm text-stone-700">
        {card.i_joined
          ? card.status === "confirmed"
            ? "A început. Schimbați codurile din 4 cifre ca să confirmăm că v-ați întâlnit."
            : "A început, dar nu s-a confirmat."
          : "Activitatea a început, nu mai primește înscrieri."}
      </p>
    );
  }

  if (!card.i_joined) {
    const joinable = canJoin(card, now);
    return (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-stone-700">
            {!joinable
              ? seatsLeft(card) === 0
                ? "Nu mai sunt locuri. Caută altă propunere în feed."
                : "Activitatea nu mai primește înscrieri."
              : card.status === "confirmed"
                ? `E deja confirmată. Mai ${seatsLeft(card) === 1 ? "e un loc" : `sunt ${seatsLeft(card)} locuri`}.`
                : missing <= 1
                  ? "Mai lipsește un singur om ca să fie confirmată."
                  : `Se confirmă când sunt ${card.min_participants} oameni. Mai lipsesc ${missing}.`}
          </p>
          {joinable ? (
            <button type="button" onClick={() => run("join")} disabled={busy} className={`${primaryButton} w-auto px-8`}>
              {busy ? "Se trimite…" : "Mă înscriu"}
            </button>
          ) : (
            <Link href="/feed" className={`${secondaryButton} w-auto`}>
              Înapoi la propuneri
            </Link>
          )}
        </div>
        {errorLine}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm" aria-live="polite">
          {card.status === "confirmed" ? (
            <p className={`font-semibold text-green-800 ${celebrate === "confirmed" ? "oc-pop" : ""}`}>
              ✓ Confirmată! Ne vedem {formatStart(card.starts_at, now)}.
            </p>
          ) : (
            <p>
              Ești înscris. {missing === 1 ? "Mai lipsește 1 om" : `Mai lipsesc ${missing} oameni`} ca să fie confirmată. Dacă nu se
              adună până {formatStart(card.cancel_deadline, now)}, o anulăm și primești altă propunere.
            </p>
          )}
        </div>
        {!confirmLeave && (
          <button
            type="button"
            onClick={() => (late ? setConfirmLeave(true) : run("leave"))}
            disabled={busy}
            className={`${secondaryButton} w-auto`}
          >
            {busy ? "Se trimite…" : "Mă retrag"}
          </button>
        )}
      </div>
      {!late && <p className="mt-2 text-xs text-stone-500">Te poți retrage fără consecințe până cu 3 ore înainte.</p>}
      {confirmLeave && (
        <div role="alertdialog" aria-labelledby="late-title" className="oc-pop mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p id="late-title" className="font-semibold text-amber-900">
            Mai sunt sub 3 ore până începe
          </p>
          <p className="mt-1 text-sm text-amber-900">
            O retragere acum se înregistrează ca retragere târzie și îți scade încrederea. Ceilalți te așteaptă: dacă poți, vino.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setConfirmLeave(false)} className={`${primaryButton} w-auto`} autoFocus>
              Rămân
            </button>
            <button type="button" onClick={() => run("leave")} disabled={busy} className={`${secondaryButton} w-auto`}>
              {busy ? "Se trimite…" : "Mă retrag oricum"}
            </button>
          </div>
        </div>
      )}
      {errorLine}
    </div>
  );
}

function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-3xl border border-white/70 bg-white/80 p-10 text-center shadow-sm backdrop-blur">
      <span aria-hidden className="oc-bob text-5xl">
        <CompassIcon />
      </span>
      <h1 className="text-2xl font-bold">Nu găsim activitatea</h1>
      <p className="text-stone-600">Poate a trecut, a fost anulată înainte să te înscrii sau linkul nu e corect.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/feed" className={`${primaryButton} w-auto`}>
          Propunerile de azi
        </Link>
        <Link href="/activity" className={`${secondaryButton} w-auto`}>
          Activitățile mele
        </Link>
      </div>
    </div>
  );
}

function Fact({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span aria-hidden className="text-lg leading-6">
        {icon}
      </span>
      <div className="flex flex-1 flex-col">
        <dt className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</dt>
        <dd className="text-stone-900">{children}</dd>
      </div>
    </div>
  );
}

const TRUST_STYLES: Record<TrustLevel, string> = {
  new: "bg-stone-100 text-stone-600",
  verified: "bg-sky-50 text-sky-800",
  trusted: "bg-green-50 text-green-800",
  core: "bg-amber-50 text-amber-800",
};

function TrustPill({ level }: { level: TrustLevel }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TRUST_STYLES[level] ?? TRUST_STYLES.new}`}>
      {TRUST_LABELS[level] ?? TRUST_LABELS.new}
    </span>
  );
}

function Initial({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-900 ring-2 ring-white"
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
