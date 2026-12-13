"use client";
import { LockIcon, PhoneIcon, PhoneOffIcon, PhonePairIcon, UnlockIcon } from "@/app/_ui/icons";

import { useCallback, useEffect, useRef, useState } from "react";
import { APK_URL, getAppBridge, onAppEvent } from "@/lib/app/bridge";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  appStep,
  formatAgo,
  formatHourRow,
  formatMinutes,
  hoursSince,
  isStale,
  localDay,
  POLL_MS,
  type DeviceRow,
  type HourRow,
} from "./status";
import { useAppStatus } from "./useAppStatus";
import { Card, CardTitle, Confetti, PageTitle } from "../_ui/ui";

interface PhoneState {
  devices: DeviceRow[];
  last: HourRow | null;
  todayMinutes: number;
}

const STEPS = [
  {
    icon: <PhonePairIcon />,
    title: "Instalează APK-ul",
    body: "Deschide fișierul descărcat. Android te poate întreba dacă permiți instalarea din această sursă: alege „Permite”.",
  },
  {
    icon: <LockIcon />,
    title: "Intră în cont",
    body: "În aplicație intri cu același email ca aici. Telefonul se conectează singur la contul tău.",
  },
  {
    icon: <UnlockIcon />,
    title: "Permite accesul",
    body: "Când îți cere aplicația, permite accesul la timpul de ecran. De acum trimite singură, o dată pe oră.",
  },
];

async function loadPhoneState(): Promise<PhoneState> {
  const supabase = getSupabaseBrowserClient();
  const today = localDay(new Date());
  // RLS returns only the signed-in user's rows.
  const [devices, last, todayRows] = await Promise.all([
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
  const error = devices.error ?? last.error ?? todayRows.error;
  if (error) throw error;
  return {
    devices: (devices.data ?? []) as DeviceRow[],
    last: ((last.data ?? [])[0] as HourRow | undefined) ?? null,
    todayMinutes: (todayRows.data ?? []).reduce((sum, r) => sum + (r.minutes as number), 0),
  };
}

const heroClass =
  "oc-gradient relative overflow-hidden rounded-3xl bg-gradient-to-br from-green-600 via-emerald-600 to-teal-700 p-6 text-white shadow-lg shadow-emerald-900/20 sm:p-8 lg:col-span-2";
const heroButton =
  "oc-shine mt-6 inline-flex rounded-full bg-white px-6 py-3 text-base font-semibold text-emerald-800 shadow-md transition hover:-translate-y-0.5 hover:shadow-lg";

export function GetAppPanel() {
  const app = useAppStatus();
  const inApp = app.kind === "app";
  const [state, setState] = useState<PhoneState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pairError, setPairError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [now, setNow] = useState(() => new Date());
  /** null until the first load, so a phone that was already connected doesn't trigger confetti. */
  const wasConnected = useRef<boolean | null>(null);
  /** Only the newest refresh may apply its result (polling can overlap with app events/disconnect). */
  const latestRequest = useRef(0);
  /** Set synchronously, so a double click can't start a second request. */
  const busyRef = useRef(false);
  const celebrateTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(celebrateTimer.current), []);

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

  const connected = state ? state.devices.length > 0 : false;

  useEffect(() => {
    // Initial load, then once a minute while the tab is visible (one refresh when it comes back).
    const first = setTimeout(refresh, 0);
    let id: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (id === undefined) id = setInterval(refresh, POLL_MS);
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
      clearTimeout(first);
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  useEffect(
    () =>
      // Inside the app: pairing and usage access change the status, so reload it.
      onAppEvent((event) => {
        if (event.type === "pair-failed") setPairError(event.message || "Conectarea telefonului nu a reușit.");
        if (event.type === "paired") setPairError(null);
        void refresh();
      }),
    [refresh],
  );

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

  const step = inApp ? appStep(app.paired, app.usageAccess) : null;

  return (
    <>
      {inApp ? (
        <PageTitle eyebrow="OutThere pe telefon" title="Telefonul tău" />
      ) : (
        <PageTitle eyebrow="Aplicația OutThere" title="Get the app">
          Aplicația de pe telefon îți arată obiceiurile de timp pe ecran și e locul unde folosești OutThere.
        </PageTitle>
      )}
      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="app-titlu" className={heroClass}>
          <span aria-hidden className="oc-bob absolute -right-4 -top-2 text-[7rem] leading-none opacity-20 sm:text-[9rem]">
            <PhoneIcon />
          </span>
          {app.kind === "unknown" && (
            <p id="app-titlu" className="text-white/80">
              Se încarcă…
            </p>
          )}
          {app.kind === "web" && (
            <>
              <h2 id="app-titlu" className="text-2xl font-bold tracking-tight sm:text-3xl">
                OutThere pentru Android
              </h2>
              <p className="mt-3 max-w-lg text-white/85">
                Instalează aplicația și intră în cont cu același email. Telefonul se conectează singur, fără coduri.
              </p>
              <a href={APK_URL} download className={heroButton}>
                Descarcă aplicația (Android)
              </a>
            </>
          )}
          {step === "needs-access" && (
            <>
              <h2 id="app-titlu" className="text-2xl font-bold tracking-tight sm:text-3xl">
                Mai e un pas
              </h2>
              <p className="mt-3 max-w-lg text-white/85">
                Ca să vedem când stai pe telefon, aplicația are nevoie de acces la timpul de ecran. Pornește „OutThere”
                în lista din setări, apoi revino aici.
              </p>
              <button type="button" onClick={() => getAppBridge()?.openUsageAccess()} className={heroButton}>
                Permite accesul la timpul de ecran
              </button>
            </>
          )}
          {step === "connecting" && (
            <h2 id="app-titlu" className="text-2xl font-bold tracking-tight sm:text-3xl" aria-live="polite">
              Se conectează…
            </h2>
          )}
          {step === "ready" && (
            <>
              <h2 id="app-titlu" className="text-2xl font-bold tracking-tight sm:text-3xl" aria-live="polite">
                Telefonul e conectat
              </h2>
              <p className="mt-3 text-white/85">
                Ultimele date: {state?.last ? formatHourRow(state.last, now) : "încă nu au ajuns, apar în cel mult o oră"}
              </p>
            </>
          )}
          {inApp && step !== "ready" && app.paired && <p className="mt-3 text-sm text-white/80">Telefonul e conectat.</p>}
          {pairError && (
            <p className="mt-4 rounded-xl bg-red-950/30 px-4 py-2 text-sm" role="alert">
              {pairError}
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
              <PhoneStatus
                connected={connected}
                state={state}
                now={now}
                onDisconnect={inApp ? undefined : disconnectDevice}
              />
            ) : (
              <p className="text-sm text-stone-500">Se încarcă…</p>
            )}
          </div>
        </Card>

        {app.kind === "web" && (
          <ol className="grid gap-4 sm:grid-cols-3 lg:col-span-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <Card lift className="oc-fade-up h-full" style={{ animationDelay: `${150 + i * 90}ms` }}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-xl" aria-hidden>
                      {s.icon}
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wide text-stone-400">Pasul {i + 1}</span>
                  </div>
                  <h3 className="mt-3 font-semibold">{s.title}</h3>
                  <p className="mt-1 text-sm text-stone-600">{s.body}</p>
                </Card>
              </li>
            ))}
          </ol>
        )}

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
    </>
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
  /** Missing inside the app: there the phone itself is the device, so it isn't disconnected from the page. */
  onDisconnect?: (id: string) => void;
}) {
  if (!connected) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-4 text-center">
        <span className="oc-bob text-5xl" aria-hidden>
          <PhoneOffIcon />
        </span>
        <p className="font-semibold">Niciun telefon conectat</p>
        <p className="text-sm text-stone-500">Intră în cont în aplicație și telefonul se conectează singur. Pagina se actualizează singură.</p>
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
  /** Missing inside the app: there the phone itself is the device, so it isn't disconnected from the page. */
  onDisconnect?: (id: string) => void;
}) {
  return (
    <ul className="mt-auto w-full space-y-2 border-t border-stone-200/70 pt-3 text-left">
      {devices.map((d) => (
        <li key={d.id} className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0">
            <span className="block truncate font-medium"><PhoneIcon /> {d.device_name || "Telefon"}</span>
            <span className="text-xs text-stone-500">văzut {formatAgo(d.last_seen, now)}</span>
          </span>
          {onDisconnect && (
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
          )}
        </li>
      ))}
    </ul>
  );
}
