"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  activeCode,
  formatExpiry,
  formatHourRow,
  formatMinutes,
  hoursSince,
  isPhoneConnected,
  isStale,
  localDay,
  type HourRow,
  type PairingCodeRow,
} from "./status";

/** While the page is open, check every 15 s so "connected" shows up right after typing the code. */
const POLL_MS = 15_000;

interface PhoneState {
  codes: PairingCodeRow[];
  last: HourRow | null;
  todayMinutes: number;
}

const card = "rounded-2xl border border-foreground/10 bg-background p-6 shadow-sm";
const primaryButton =
  "rounded-full bg-green-700 px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-green-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700";
const secondaryButton =
  "rounded-full border border-foreground/20 px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-foreground/5 disabled:opacity-60";

async function loadPhoneState(): Promise<PhoneState> {
  const supabase = getSupabaseBrowserClient();
  const today = localDay(new Date());
  // RLS returns only the signed-in user's rows.
  const [codes, last, todayRows] = await Promise.all([
    supabase
      .from("pairing_codes")
      .select("code, expires_at, used_at, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("screen_time_hourly")
      .select("day, hour")
      .order("day", { ascending: false })
      .order("hour", { ascending: false })
      .limit(1),
    supabase.from("screen_time_hourly").select("minutes").eq("day", today),
  ]);
  const error = codes.error ?? last.error ?? todayRows.error;
  if (error) throw error;
  return {
    codes: (codes.data ?? []) as PairingCodeRow[],
    last: ((last.data ?? [])[0] as HourRow | undefined) ?? null,
    todayMinutes: (todayRows.data ?? []).reduce((sum, r) => sum + (r.minutes as number), 0),
  };
}

export function PairingPanel() {
  const [state, setState] = useState<PhoneState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const refresh = useCallback(async () => {
    try {
      setState(await loadPhoneState());
      setNow(new Date());
      setError(null);
    } catch (err) {
      console.error("conectare: loading phone state failed", err);
      setError("Nu am putut încărca starea telefonului. Verifică conexiunea și reîncarcă pagina.");
    }
  }, []);

  useEffect(() => {
    // Initial load plus polling; setState runs after the await, outside the effect body.
    const first = setTimeout(refresh, 0);
    const id = setInterval(refresh, POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [refresh]);

  async function newCode() {
    setBusy(true);
    setError(null);
    setNeedsProfile(false);
    const { error: err } = await getSupabaseBrowserClient().rpc("create_pairing_code");
    if (err) {
      console.error("conectare: create_pairing_code failed", err);
      if (err.code === "P0002") setNeedsProfile(true);
      else setError("Nu am putut genera codul. Încearcă din nou.");
    }
    await refresh();
    setBusy(false);
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. http): the code is on screen anyway.
    }
  }

  if (!state && !error) {
    return <p className="py-10 text-center text-sm text-foreground/60">Se încarcă…</p>;
  }

  const current = state ? activeCode(state.codes, now) : null;
  const connected = state ? isPhoneConnected(state.codes) : false;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      <section className={card} aria-labelledby="cod-titlu">
        <h2 id="cod-titlu" className="text-lg font-semibold">
          Codul tău de conectare
        </h2>
        {current ? (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <p
                className="rounded-xl bg-green-700/10 px-5 py-3 font-mono text-4xl font-bold tracking-[0.3em] text-green-800 dark:text-green-400"
                aria-label={`Cod: ${current.code.split("").join(" ")}`}
              >
                {current.code}
              </p>
              <button type="button" className={secondaryButton} onClick={() => copy(current.code)}>
                {copied ? "Copiat ✓" : "Copiază"}
              </button>
            </div>
            <p className="mt-3 text-sm text-foreground/60">
              Îl scrii în aplicația Offline Club de pe telefon, la pasul 2 · {formatExpiry(current.expires_at, now)}
            </p>
            <button type="button" className={`${secondaryButton} mt-5`} onClick={newCode} disabled={busy}>
              {busy ? "Se generează…" : "Generează alt cod"}
            </button>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-foreground/70">
              Codul leagă telefonul de contul tău. E valabil 7 zile și îl folosești o singură dată pe fiecare telefon.
            </p>
            <button type="button" className={`${primaryButton} mt-5`} onClick={newCode} disabled={busy || !state}>
              {busy ? "Se generează…" : "Generează codul"}
            </button>
          </>
        )}
        {needsProfile && (
          <p className="mt-4 text-sm text-amber-700 dark:text-amber-400" role="alert">
            Completează întâi{" "}
            <Link href="/onboarding" className="font-semibold underline">
              profilul
            </Link>
            , apoi revino aici.
          </p>
        )}
        {error && (
          <p className="mt-4 text-sm text-red-700 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
      </section>

      <section className={card} aria-labelledby="stare-titlu" aria-live="polite">
        <h2 id="stare-titlu" className="text-lg font-semibold">
          Starea telefonului
        </h2>
        {state && <PhoneStatus connected={connected} state={state} now={now} />}
      </section>

      <section className={`${card} lg:col-span-2`} aria-labelledby="pasi-titlu">
        <h2 id="pasi-titlu" className="text-lg font-semibold">
          Cum conectezi telefonul
        </h2>
        <ol className="mt-4 grid gap-4 sm:grid-cols-3">
          {[
            ["Instalează aplicația", "Aplicația Offline Club pentru Android. Momentan o primești de la echipă, ca fișier APK."],
            ["Dă acces la date", "Aplicația te duce în setări: pornești „Acces la datele de utilizare” și permiți rularea în fundal."],
            ["Scrie codul", "La pasul 2 din aplicație scrii codul de mai sus. De acum trimite singură, o dată pe oră."],
          ].map(([title, body], i) => (
            <li key={title} className="flex gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-green-700 text-sm font-bold text-white">
                {i + 1}
              </span>
              <div>
                <p className="font-semibold">{title}</p>
                <p className="mt-1 text-sm text-foreground/70">{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-6 rounded-xl bg-foreground/5 px-4 py-3 text-sm text-foreground/70">
          De pe telefon pleacă doar numele aplicației, categoria ei, ziua, ora și minutele. Fără conținut, fără mesaje,
          fără locație. Datele le vezi doar tu; restul utilizatorilor nu le văd niciodată.
        </p>
      </section>
    </div>
  );
}

function PhoneStatus({ connected, state, now }: { connected: boolean; state: PhoneState; now: Date }) {
  if (!connected) {
    return (
      <div className="mt-4 flex items-center gap-3">
        <span className="size-3 rounded-full bg-foreground/30" aria-hidden />
        <p className="text-sm text-foreground/70">Niciun telefon conectat încă. Pagina se actualizează singură.</p>
      </div>
    );
  }
  if (!state.last) {
    return (
      <div className="mt-4 flex items-center gap-3">
        <span className="size-3 animate-pulse rounded-full bg-amber-500" aria-hidden />
        <p className="text-sm">Telefon conectat. Așteptăm primele date…</p>
      </div>
    );
  }
  const stale = isStale(state.last, now);
  return (
    <div className="mt-4 space-y-3">
      <div className="flex items-center gap-3">
        <span className={`size-3 rounded-full ${stale ? "bg-amber-500" : "bg-green-600"}`} aria-hidden />
        <p className="font-semibold">{stale ? "Telefon conectat, dar nu mai trimite" : "Telefon conectat"}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-foreground/5 px-4 py-3">
          <dt className="text-foreground/60">Ultimele date</dt>
          <dd className="mt-1 font-semibold">{formatHourRow(state.last, now)}</dd>
        </div>
        <div className="rounded-xl bg-foreground/5 px-4 py-3">
          <dt className="text-foreground/60">Azi pe telefon</dt>
          <dd className="mt-1 font-semibold">{formatMinutes(state.todayMinutes)}</dd>
        </div>
      </dl>
      {stale && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          Ultimele date au {hoursSince(state.last, now)} ore. Deschide aplicația pe telefon: trimite imediat și verifică
          permisiunile.
        </p>
      )}
    </div>
  );
}
