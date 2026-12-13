"use client";

import { useEffect, useState } from "react";
import type { ActivityCard } from "@/lib/activities";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { alertError, secondaryButton } from "../../_ui/styles";
import { loadDemoMode, simulateActivityCheck } from "../data";

/**
 * OC81, demo only: "Simulează check-in" does what the 4-digit code exchange does at the meeting
 * (simulate_activity_check), then refreshes the page like a real confirmation. Renders nothing
 * unless demo_mode() is on in the DB, I joined, and the activity is neither verified nor cancelled.
 */
export function DemoCheckIn({
  card,
  onVerified,
  onDone,
  className = "",
}: {
  card: ActivityCard;
  onVerified: () => Promise<void>;
  /** Extra work after a successful simulation (e.g. the streak animation). */
  onDone?: () => void;
  className?: string;
}) {
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    loadDemoMode(getSupabaseBrowserClient())
      .then((on) => active && setDemo(on))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!demo || !card.i_joined || card.status === "verified" || card.status === "cancelled") return null;

  async function simulate() {
    setBusy(true);
    setError(null);
    try {
      await simulateActivityCheck(getSupabaseBrowserClient(), card.id);
      await onVerified();
      onDone?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <span className="self-start rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
        Demo
      </span>
      <button type="button" onClick={() => void simulate()} disabled={busy} className={`${secondaryButton} min-h-11`}>
        {busy ? "Se simulează…" : "Simulează check-in"}
      </button>
      <p className="text-xs text-stone-500">Doar pentru demo: face ce face schimbul de coduri la întâlnire.</p>
      {error && (
        <p role="alert" className={alertError}>
          {error}
        </p>
      )}
    </div>
  );
}
