"use client";
import { HashIcon, LockIcon, PhoneIcon, PhoneOffIcon, PhonePairIcon, UnlockIcon } from "@/app/_ui/icons";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  activeCode,
  formatAgo,
  formatExpiry,
  formatHourRow,
  formatMinutes,
  hoursSince,
  isStale,
  localDay,
  msUntilExpiry,
  pollIntervalMs,
  type DeviceRow,
  type HourRow,
  type PairingCodeRow,
} from "./status";
import { Card, CardTitle, Confetti } from "../_ui/ui";

interface PhoneState {
  codes: PairingCodeRow[];
  devices: DeviceRow[];
  last: HourRow | null;
  todayMinutes: number;
}

const STEPS = [
  {
    icon: <PhonePairIcon />,
    title: "Instalează aplicația",
    body: "Aplicația OutThere pentru Android. Momentan o primești de la echipă, ca fișier APK.",
  },
  {
    icon: <UnlockIcon />,
    title: "Dă acces la date",
    body: "Aplicația te duce în setări: pornești „Acces la datele de utilizare” și permiți rularea în fundal.",
  },
  {
    icon: <HashIcon />,
    title: "Scrie codul",
    body: "La pasul 2 din aplicație scrii codul de aici, în cel mult 10 minute. De acum trimite singură, o dată pe oră.",
  },
];

async function loadPhoneState(): Promise<PhoneState> {
  const supabase = getSupabaseBrowserClient();
  const today = localDay(new Date());
  // RLS returns only the signed-in user's rows.
  const [codes, devices, last, todayRows] = await Promise.all([
    supabase
      .from("pairing_codes")
      .select("code, expires_at, used_at, created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("device_tokens")
      .select("id, device_name, created_at, last_seen")
      .order("created_at", { ascending: false }),
    supabase
      .from("screen_time_hourly")
      .select("day, hour")
      .order("day", { ascending: false })
      .order("hour", { ascending: false })
      .limit(1),
    supabase.from("screen_time_hourly").select("minutes").eq("day", today),
  ]);
  const error = codes.error ?? devices.error ?? last.error ?? todayRows.error;
  if (error) throw error;
  return {
    codes: (codes.data ?? []) as PairingCodeRow[],
    devices: (devices.data ?? []) as DeviceRow[],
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
  const [celebrate, setCelebrate] = useState(false);
  const [now, setNow] = useState(() => new Date());
  /** null until the first load, so a phone that was already connected doesn't trigger confetti. */
  const wasConnected = useRef<boolean | null>(null);
  /** Only the newest refresh may apply its result (polling can overlap with newCode/disconnect). */
  const latestRequest = useRef(0);
  /** Set synchronously, so a double click can't start a second request before `busy` re-renders. */
  const busyRef = useRef(false);
  const celebrateTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(
    () => () => {
      clearTimeout(celebrateTimer.current);
      clearTimeout(copiedTimer.current);
    },
    [],
  );

  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    try {
      const next = await loadPhoneState();
      if (request !== latestRequest.current) return;
      const connected = next.devices.length > 0;
      if (wasConnected.current === false && connected) {
        setCelebrate(true);
        clearTimeout(celebrateTimer.current);
        celebrateTimer.current = setTimeout(() => setCelebrate(false), 1600);
      }
      wasConnected.current = connected;
      setState(next);
      setNow(new Date());
      setError(null);
    } catch (err) {
      if (request !== latestRequest.current) return;
      console.error("conectare: loading phone state failed", err);
      setError("Nu am putut încărca starea telefonului. Verifică conexiunea și reîncarcă pagina.");
    }
  }, []);

  const current = state ? activeCode(state.codes, now) : null;
  const connected = state ? state.devices.length > 0 : false;

  useEffect(() => {
    // Initial load; setState runs after the await, outside the effect body.
    const first = setTimeout(refresh, 0);
    return () => clearTimeout(first);
  }, [refresh]);

  useEffect(() => {
    // Polling: paused while the tab is hidden (one refresh when it comes back), slower once a phone is connected.
    let id: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (id === undefined) id = setInterval(refresh, pollIntervalMs(connected));
    };
    const stop = () => {
      clearInterval(id);
      id = undefined;
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        stop();
      } else {
        void refresh();
        start();
      }
    };
    if (document.visibilityState !== "hidden") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh, connected]);

  const expiresAt = current?.expires_at;
  useEffect(() => {
    // Hide the code the moment it expires instead of at the next poll.
    if (!expiresAt) return;
    const id = setTimeout(() => setNow(new Date()), msUntilExpiry(expiresAt, new Date()) + 50);
    return () => clearTimeout(id);
  }, [expiresAt]);

  async function newCode() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setNeedsProfile(false);
    let message: string | null = null;
    try {
      const { error: err } = await getSupabaseBrowserClient().rpc("create_pairing_code");
      if (err) {
        console.error("conectare: create_pairing_code failed", err);
        if (err.code === "P0002") setNeedsProfile(true);
        else message = "Nu am putut genera codul. Încearcă din nou.";
      }
      await refresh();
    } catch (err) {
      console.error("conectare: create_pairing_code failed", err);
      message = "Nu am putut genera codul. Încearcă din nou.";
    } finally {
      // After refresh, which clears the error when the reload works.
      if (message) setError(message);
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function disconnectDevice(id: string) {
    if (busyRef.current) return;
    busyRef.current = true;
    let message: string | null = null;
    try {
      const { error: err } = await getSupabaseBrowserClient().from("device_tokens").delete().eq("id", id);
      if (err) {
        console.error("conectare: disconnect failed", err);
        message = "Nu am putut deconecta telefonul. Încearcă din nou.";
      }
      await refresh();
    } catch (err) {
      console.error("conectare: disconnect failed", err);
      message = "Nu am putut deconecta telefonul. Încearcă din nou.";
    } finally {
      if (message) setError(message);
      busyRef.current = false;
    }
  }

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. plain http on a phone): the code is on screen anyway.
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Hero: the code */}
      <section
        aria-labelledby="cod-titlu"
        className="oc-gradient relative overflow-hidden rounded-3xl bg-gradient-to-br from-green-600 via-emerald-600 to-teal-700 p-6 text-white shadow-lg shadow-emerald-900/20 sm:p-8 lg:col-span-2"
      >
        <span aria-hidden className="oc-bob absolute -right-4 -top-2 text-[7rem] leading-none opacity-20 sm:text-[9rem]">
          <PhoneIcon />
        </span>
        <p className="text-sm font-semibold uppercase tracking-wide text-white/70">Pasul 2 din aplicație</p>
        <h2 id="cod-titlu" className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
          Codul tău de conectare
        </h2>

        {!state && !error && <p className="mt-6 text-white/80">Se încarcă…</p>}

        {state && current && (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-2 sm:gap-3" aria-label={`Cod: ${current.code.split("").join(" ")}`}>
              {current.code.split("").map((ch, i) => (
                <span
                  key={`${current.code}-${i}`}
                  aria-hidden
                  className="oc-pop flex h-14 w-11 items-center justify-center rounded-xl bg-white font-mono text-3xl font-bold text-emerald-800 shadow-md sm:h-16 sm:w-13 sm:text-4xl"
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  {ch}
                </span>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => copy(current.code)}
                className="oc-shine rounded-full bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-black"
              >
                {copied ? "Copiat ✓" : "Copiază codul"}
              </button>
              <button
                type="button"
                onClick={newCode}
                disabled={busy}
                className="rounded-full border border-white/40 bg-white/10 px-4 py-2.5 text-sm font-medium text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-60"
              >
                {busy ? "Se generează…" : "Generează alt cod"}
              </button>
              <span className="text-sm text-white/80">{formatExpiry(current.expires_at, now)}</span>
            </div>
          </>
        )}

        {state && !current && (
          <>
            <p className="mt-3 max-w-lg text-white/85">
              Codul leagă telefonul de contul tău. E valabil 10 minute și merge o singură dată: după aceea telefonul
              primește propria cheie și nu mai are nevoie de el.
            </p>
            <button
              type="button"
              onClick={newCode}
              disabled={busy}
              className="oc-shine mt-6 rounded-full bg-white px-6 py-3 text-base font-semibold text-emerald-800 shadow-md transition hover:-translate-y-0.5 hover:shadow-lg disabled:opacity-60"
            >
              {busy ? "Se generează…" : "Generează codul"}
            </button>
          </>
        )}

        {needsProfile && (
          <p className="mt-4 rounded-xl bg-white/15 px-4 py-2 text-sm" role="alert">
            Completează întâi{" "}
            <Link href="/onboarding" className="font-semibold underline">
              profilul
            </Link>
            , apoi revino aici.
          </p>
        )}
        {error && (
          <p className="mt-4 rounded-xl bg-red-950/30 px-4 py-2 text-sm" role="alert">
            {error}
          </p>
        )}
      </section>

      {/* Phone status */}
      <Card lift labelledBy="stare-titlu" className="relative flex flex-col">
        {celebrate && <Confetti />}
        <CardTitle id="stare-titlu">Telefonul tău</CardTitle>
        <div aria-live="polite" className="flex flex-1 flex-col">
          {state ? (
            <PhoneStatus connected={connected} state={state} now={now} onDisconnect={disconnectDevice} />
          ) : (
            <p className="text-sm text-stone-500">Se încarcă…</p>
          )}
        </div>
      </Card>

      {/* Steps */}
      <div className="grid gap-4 sm:grid-cols-3 lg:col-span-3">
        {STEPS.map((s, i) => (
          <Card key={s.title} lift className="oc-fade-up" style={{ animationDelay: `${150 + i * 90}ms` }}>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-xl" aria-hidden>
                {s.icon}
              </span>
              <span className="text-xs font-semibold uppercase tracking-wide text-stone-400">Pasul {i + 1}</span>
            </div>
            <h3 className="mt-3 font-semibold">{s.title}</h3>
            <p className="mt-1 text-sm text-stone-600">{s.body}</p>
          </Card>
        ))}
      </div>

      {/* Privacy */}
      <Card className="oc-fade-up lg:col-span-3" style={{ animationDelay: "420ms" }}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="text-3xl" aria-hidden>
            <LockIcon />
          </span>
          <div>
            <h3 className="font-semibold">Ce pleacă de pe telefon</h3>
            <p className="mt-1 text-sm text-stone-600">
              Doar numele aplicației, categoria ei, ziua, ora și minutele. Fără conținut, fără mesaje, fără locație. Datele
              le vezi doar tu; ceilalți utilizatori nu le văd niciodată.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:ml-auto sm:justify-end">
            {["aplicația", "categoria", "ora", "minutele"].map((t) => (
              <span key={t} className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-800">
                ✓ {t}
              </span>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}

function PhoneStatus({
  connected,
  state,
  now,
  onDisconnect,
}: {
  connected: boolean;
  state: PhoneState;
  now: Date;
  onDisconnect: (id: string) => void;
}) {
  if (!connected) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
        <span className="oc-bob text-5xl" aria-hidden>
          <PhoneOffIcon />
        </span>
        <p className="font-semibold">Niciun telefon conectat</p>
        <p className="text-sm text-stone-500">Scrie codul în aplicație. Pagina se actualizează singură.</p>
      </div>
    );
  }
  if (!state.last) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
        <span className="h-3 w-3 animate-pulse rounded-full bg-amber-500" aria-hidden />
        <p className="font-semibold">Telefon conectat</p>
        <p className="text-sm text-stone-500">Așteptăm primele date…</p>
        <DeviceList devices={state.devices} now={now} onDisconnect={onDisconnect} />
      </div>
    );
  }
  const stale = isStale(state.last, now);
  return (
    <div className="oc-fade-up flex flex-1 flex-col gap-4">
      <div className="flex items-center gap-3">
        <span
          className={`flex h-3 w-3 rounded-full ${stale ? "bg-amber-500" : "oc-pulse bg-green-600"}`}
          aria-hidden
        />
        <p className="font-semibold">{stale ? "Conectat, dar nu mai trimite" : "Telefon conectat"}</p>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-400">Azi pe telefon</p>
        <p className="mt-1 text-4xl font-bold tracking-tight">{formatMinutes(state.todayMinutes)}</p>
      </div>
      <div className="rounded-xl bg-stone-100/80 px-4 py-3 text-sm">
        <span className="text-stone-500">Ultimele date: </span>
        <span className="font-semibold">{formatHourRow(state.last, now)}</span>
      </div>
      {stale && (
        <p className="text-sm text-amber-700">
          Ultimele date au {hoursSince(state.last, now)} ore. Deschide aplicația pe telefon: trimite imediat și verifică
          permisiunile.
        </p>
      )}
      <DeviceList devices={state.devices} now={now} onDisconnect={onDisconnect} />
    </div>
  );
}

function DeviceList({
  devices,
  now,
  onDisconnect,
}: {
  devices: DeviceRow[];
  now: Date;
  onDisconnect: (id: string) => void;
}) {
  return (
    <ul className="mt-auto w-full space-y-2 border-t border-stone-200/70 pt-3 text-left">
      {devices.map((d) => (
        <li key={d.id} className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0">
            <span className="block truncate font-medium"><PhoneIcon /> {d.device_name || "Telefon"}</span>
            <span className="text-xs text-stone-500">văzut {formatAgo(d.last_seen, now)}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(`Deconectezi ${d.device_name || "telefonul"}? Nu mai trimite date până îl conectezi din nou.`)) {
                onDisconnect(d.id);
              }
            }}
            className="shrink-0 rounded-full border border-stone-200 px-3 py-1 text-xs font-medium text-stone-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
          >
            Deconectează
          </button>
        </li>
      ))}
    </ul>
  );
}
