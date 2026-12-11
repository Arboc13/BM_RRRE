"use client";

import { useState, type FormEvent } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Participant } from "./ImpressionForm";

const REASONS = [
  "Comportament nepotrivit",
  "M-am simțit în nesiguranță",
  "Nu a venit și nu a anunțat",
  "Profil fals sau altă persoană",
  "Altceva",
] as const;

const MAX_DETAILS = 1500;

interface Props {
  activityId: string;
  people: Participant[];
  /** Called after a block succeeds, so the page can hide that person. */
  onBlocked: (personId: string) => void;
}

/** Private report + block. Nothing here is ever shown to the reported person. */
export function SafetyPanel({ activityId, people, onBlocked }: Props) {
  const [personId, setPersonId] = useState("");
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const target = people.find((p) => p.id === personId) ?? null;

  const report = async (e: FormEvent) => {
    e.preventDefault();
    if (!target) return setMessage({ ok: false, text: "Alege persoana." });
    setBusy(true);
    setMessage(null);
    const text = details.trim() ? `${reason}: ${details.trim()}` : reason;
    const { error } = await getSupabaseBrowserClient()
      .from("reports")
      .insert({ activity_id: activityId, reported: target.id, reason: text });
    setBusy(false);
    if (error) return setMessage({ ok: false, text: "Nu am putut trimite raportul. Încearcă din nou." });
    setDetails("");
    setMessage({
      ok: true,
      text: `Raportul despre ${target.displayName} a fost trimis moderării. Persoana nu va afla cine a raportat.`,
    });
  };

  const block = async () => {
    if (!target) return setMessage({ ok: false, text: "Alege persoana." });
    setBusy(true);
    setMessage(null);
    const { error } = await getSupabaseBrowserClient().from("blocks").insert({ blocked: target.id });
    setBusy(false);
    setConfirmBlock(false);
    // 23505 = already blocked, which is fine.
    if (error && error.code !== "23505") {
      return setMessage({ ok: false, text: "Nu am putut bloca persoana. Încearcă din nou." });
    }
    setPersonId("");
    onBlocked(target.id);
    setMessage({ ok: true, text: `L-ai blocat pe ${target.displayName}. Nu vă veți mai vedea în recomandări.` });
  };

  if (people.length === 0 && !message) return null;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-dashed border-foreground/20 bg-foreground/[0.03] p-4">
      <h2 className="font-semibold">Raportează o problemă (privat)</h2>
      <p className="text-sm text-foreground/70">
        Raportul ajunge doar la moderare și nu apare nicăieri public. Persoana raportată nu vede cine a raportat.
        Încrederea cuiva scade doar dacă moderarea confirmă problema.
      </p>

      {people.length > 0 && (
        <form onSubmit={report} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Persoana
            <select
              value={personId}
              onChange={(e) => {
                setPersonId(e.target.value);
                setConfirmBlock(false);
              }}
              className="rounded-lg border border-foreground/20 bg-background p-2"
            >
              <option value="">Alege…</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Motiv
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="rounded-lg border border-foreground/20 bg-background p-2"
            >
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Detalii (opțional)
            <textarea
              value={details}
              maxLength={MAX_DETAILS}
              rows={3}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Ce s-a întâmplat?"
              className="rounded-lg border border-foreground/20 bg-background p-2"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={busy || !target}
              className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background disabled:opacity-40"
            >
              Trimite raportul privat
            </button>
            {confirmBlock ? (
              <button
                type="button"
                onClick={block}
                disabled={busy || !target}
                className="rounded-full bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                Confirmă blocarea
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBlock(true)}
                disabled={busy || !target}
                className="rounded-full border border-red-700 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-40"
              >
                Blochează
              </button>
            )}
          </div>
          {confirmBlock && target && (
            <p className="text-sm text-foreground/70">
              După blocare, tu și {target.displayName} nu vă mai vedeți profilurile și nu mai apăreți în recomandări.
            </p>
          )}
        </form>
      )}

      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-green-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
