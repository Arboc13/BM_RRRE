"use client";

import { useState, type FormEvent } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardTitle } from "../_ui/ui";
import { alertError, alertInfo, inputClass, secondaryButton } from "../_ui/styles";
import type { Participant } from "./ImpressionForm";
import { REPORT_DETAILS_MAX, reportReason } from "./logic";

const REASONS = [
  "Comportament nepotrivit",
  "M-am simțit în nesiguranță",
  "Nu a venit și nu a anunțat",
  "Profil fals sau altă persoană",
  "Altceva",
] as const;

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
    try {
      const { error } = await getSupabaseBrowserClient()
        .from("reports")
        .insert({ activity_id: activityId, reported: target.id, reason: reportReason(reason, details) });
      if (error) return setMessage({ ok: false, text: "Nu am putut trimite raportul. Încearcă din nou." });
      setDetails("");
      setMessage({
        ok: true,
        text: `Raportul despre ${target.displayName} a fost trimis moderării. Persoana nu va afla cine a raportat.`,
      });
    } catch {
      setMessage({ ok: false, text: "Nu am putut trimite raportul. Încearcă din nou." });
    } finally {
      setBusy(false);
    }
  };

  const block = async () => {
    if (!target) return setMessage({ ok: false, text: "Alege persoana." });
    setBusy(true);
    setMessage(null);
    try {
      const { error } = await getSupabaseBrowserClient().from("blocks").insert({ blocked: target.id });
      // 23505 = already blocked, which is fine.
      if (error && error.code !== "23505") {
        return setMessage({ ok: false, text: "Nu am putut bloca persoana. Încearcă din nou." });
      }
      setPersonId("");
      onBlocked(target.id);
      setMessage({ ok: true, text: `L-ai blocat pe ${target.displayName}. Nu vă veți mai vedea în recomandări.` });
    } catch {
      setMessage({ ok: false, text: "Nu am putut bloca persoana. Încearcă din nou." });
    } finally {
      setConfirmBlock(false);
      setBusy(false);
    }
  };

  if (people.length === 0 && !message) return null;

  return (
    <Card labelledBy="safety-title" className="border-dashed">
      <CardTitle id="safety-title">Raportează o problemă (privat)</CardTitle>
      <p className="text-sm text-stone-600">
        Raportul ajunge doar la moderare și nu apare nicăieri public. Persoana raportată nu vede cine a raportat. Încrederea
        cuiva scade doar dacă moderarea confirmă problema.
      </p>

      {people.length > 0 && (
        <form onSubmit={report} className="mt-4 flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
              Persoana
              <select
                value={personId}
                onChange={(e) => {
                  setPersonId(e.target.value);
                  setConfirmBlock(false);
                }}
                className={inputClass}
              >
                <option value="">Alege…</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.displayName}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
              Motiv
              <select value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass}>
                {REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm font-medium text-stone-700">
            Pe scurt, ce s-a întâmplat? (opțional)
            <textarea
              value={details}
              maxLength={REPORT_DETAILS_MAX}
              rows={3}
              onChange={(e) => setDetails(e.target.value)}
              className={inputClass}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy || !target} className={`${secondaryButton} w-auto`}>
              Trimite raportul privat
            </button>
            {confirmBlock ? (
              <button
                type="button"
                onClick={block}
                disabled={busy || !target}
                className="inline-flex items-center justify-center rounded-full bg-red-700 px-6 py-3 text-base font-semibold text-white transition hover:bg-red-800 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
              >
                Confirmă blocarea
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBlock(true)}
                disabled={busy || !target}
                className="inline-flex items-center justify-center rounded-full border border-red-200 bg-white/80 px-6 py-3 text-base font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
              >
                Blochează
              </button>
            )}
          </div>
          {confirmBlock && target && (
            <p className="text-sm text-stone-600">
              După blocare, tu și {target.displayName} nu vă mai vedeți profilurile și nu mai apăreți în recomandări.
            </p>
          )}
        </form>
      )}

      {message && (
        <p role="status" className={`${message.ok ? alertInfo : alertError} oc-pop mt-3`}>
          {message.text}
        </p>
      )}
    </Card>
  );
}
