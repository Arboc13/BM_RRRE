"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { ActivityCard } from "@/lib/activities";
import { claimStreakCelebration, loadStreakNow, type StreakCelebrationData } from "@/lib/points";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardTitle } from "../../_ui/ui";
import { StreakCelebration } from "../../profile/streak";
import { alertError, primaryButton } from "../../_ui/styles";
import { submitCode } from "../data";
import { DemoCheckIn } from "./DemoCheckIn";
import { codeWindow, formatCountdown, isCompleteCode, normalizeCode } from "../logic";

interface Props {
  card: ActivityCard;
  now: Date;
  myCode: string | null;
  iConfirmed: boolean;
  canExchange: boolean;
  celebrate: boolean;
  onVerified: () => Promise<void>;
}

/** The 4-digit code exchange at the meeting (RPCs my_confirm_code / confirm_activity_code). */
export function CodeExchange({ card, now, myCode, iConfirmed, canExchange, celebrate, onVerified }: Props) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [streakUp, setStreakUp] = useState<StreakCelebrationData | null>(null);
  const win = codeWindow(card, now);


  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isCompleteCode(code)) {
      setMessage({ kind: "error", text: "Codul are exact 4 cifre." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const ok = await submitCode(getSupabaseBrowserClient(), card.id, code);
      if (!ok) {
        setMessage({ kind: "error", text: "Codul nu se potrivește. Verifică cifrele și mai încearcă." });
        return;
      }
      setCode("");
      setMessage({ kind: "ok", text: "Cod corect! Ai confirmat că ați fost acolo." });
      await onVerified();
      void celebrateStreak();
    } catch (err) {
      setMessage({ kind: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  /** OC75: if this code made the streak go up, play the streak animation (best effort). */
  async function celebrateStreak() {
    try {
      const streak = await loadStreakNow(getSupabaseBrowserClient(), new Date());
      if (streak) setStreakUp(claimStreakCelebration(streak.userId, streak.now));
    } catch {
      // Only the animation is lost; the code is already confirmed.
    }
  }

  const verified = card.status === "verified";

  return (
    <Card labelledBy="code-title" className="relative overflow-hidden">
      {streakUp && <StreakCelebration {...streakUp} onClose={() => setStreakUp(null)} />}
      <CardTitle id="code-title">Codul de la întâlnire</CardTitle>

      {win.state === "before" && (
        <p className="text-sm text-stone-600">
          Codul tău din 4 cifre apare cu 30 de minute înainte de start, adică în{" "}
          <b className="tabular-nums">{formatCountdown(win.opensAt.getTime() - now.getTime())}</b>. La întâlnire îl arăți
          celorlalți și scrii codul unuia dintre ei.
        </p>
      )}

      {win.state === "closed" && (
        <p className="text-sm text-stone-600">
          {iConfirmed ? "✓ Ai confirmat cu codul." : "Fereastra pentru coduri s-a închis (24 de ore după start)."}
        </p>
      )}

      {canExchange && (
        <div className="flex flex-col gap-5">
          <div className="rounded-2xl bg-gradient-to-br from-green-600 to-emerald-700 p-5 text-center text-white shadow-md shadow-emerald-900/20">
            <p className="text-xs font-semibold uppercase tracking-wide text-white/80">Codul tău, arată-l celorlalți</p>
            {myCode ? (
              <p
                className="oc-pop mt-2 font-mono text-6xl font-bold tracking-[0.3em] tabular-nums"
                aria-label={`Codul tău: ${myCode.split("").join(" ")}`}
              >
                {myCode}
              </p>
            ) : (
              <p className="mt-2 text-sm">Nu am putut încărca codul. Reîncarcă pagina.</p>
            )}
          </div>

          {iConfirmed ? (
            <div className="flex items-center gap-3 rounded-2xl border border-green-100 bg-green-50 p-4 text-green-900">
              <span aria-hidden className={`flex h-9 w-9 items-center justify-center rounded-full bg-green-600 text-lg text-white ${celebrate ? "oc-pop" : ""}`}>
                ✓
              </span>
              <p className="text-sm">
                {verified ? "Ai confirmat. Activitatea e verificată." : "Ai confirmat. Așteptăm să mai confirme cineva."}
              </p>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
              <label htmlFor="other-code" className="text-sm font-medium text-stone-700">
                Codul altui participant
              </label>
              <div className="flex gap-2">
                <input
                  id="other-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{4}"
                  maxLength={4}
                  value={code}
                  onChange={(e) => setCode(normalizeCode(e.target.value))}
                  placeholder="····"
                  aria-describedby={message ? "code-message" : undefined}
                  className="w-full min-w-0 rounded-xl border border-stone-200 bg-white px-3 py-3 text-center font-mono text-2xl tracking-[0.3em] outline-none transition focus:border-green-600 focus:ring-4 focus:ring-green-600/15"
                />
                <button type="submit" disabled={busy || code.length !== 4} className={`${primaryButton} w-auto shrink-0 px-5`}>
                  {busy ? "…" : "Confirm"}
                </button>
              </div>
            </form>
          )}

          {message && (
            <p id="code-message" role="status" className={message.kind === "ok" ? "oc-pop text-sm font-medium text-green-800" : alertError}>
              {message.text}
            </p>
          )}

          {win.state === "open" && (
            <p className="text-xs text-stone-500">
              Poți confirma încă {formatCountdown(win.closesAt.getTime() - now.getTime())}. Cine nu confirmă la o activitate care
              a avut loc pierde 15 puncte de încredere (absență neanunțată).
            </p>
          )}
        </div>
      )}

      <DemoCheckIn
        card={card}
        onVerified={onVerified}
        onDone={() => void celebrateStreak()}
        className="mt-5 border-t border-dashed border-stone-200 pt-4"
      />

      {verified && card.i_joined && (iConfirmed || win.state === "closed") && (
        <Link href={`/impressions/${card.id}`} className={`${primaryButton} mt-4`}>
          Lasă impresii
        </Link>
      )}
    </Card>
  );
}
