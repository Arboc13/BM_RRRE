"use client";

import Link from "next/link";
import { useState } from "react";
import { useReducedMotion } from "../_ui/useReducedMotion";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { IMPRESSION_TAGS, MAX_TAGS_PER_IMPRESSION, validateImpressionTags, type ImpressionTagKey } from "@/lib/trust";
import { Card, Confetti } from "../_ui/ui";
import { alertError, primaryButton, secondaryButton } from "../_ui/styles";
import type { Friendship } from "../activity/social";
import { answerFriendRequest, sendFriendRequest } from "../activity/socialData";
import { friendRequestError, impressionError, tagLabels, toggleTag } from "./logic";

export interface Participant {
  id: string;
  displayName: string;
  /** Tags already given by the viewer for this activity, or null if none yet. */
  submittedTags: string[] | null;
  friendship: Friendship;
}

interface Props {
  activityId: string;
  person: Participant;
  onSubmitted: (personId: string, tags: string[]) => void;
  onFriendship: (personId: string, friendship: Friendship) => void;
}

/** One person after the activity: 1–3 positive tags and "Adaugă ca prieten". */
export function ImpressionForm({ activityId, person, onSubmitted, onFriendship }: Props) {
  const [selected, setSelected] = useState<ImpressionTagKey[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const reducedMotion = useReducedMotion();
  const groupId = `tags-${person.id}`;

  const submit = async () => {
    const check = validateImpressionTags(selected);
    if (!check.ok) return setError(check.message);
    setBusy(true);
    setError(null);
    try {
      // Direct insert with the user's session: RLS (impressions_insert_participant) allows it only
      // between participants of a verified activity. Trust is recomputed by database triggers.
      const { error: dbError } = await getSupabaseBrowserClient()
        .from("impressions")
        .insert({ activity_id: activityId, to_user: person.id, tags: check.tags });
      // 23505: already given (e.g. from another tab), which counts as done.
      if (dbError && dbError.code !== "23505") return setError(impressionError(dbError.code));
      setCelebrate(true);
      onSubmitted(person.id, check.tags);
    } catch {
      setError("Nu am putut trimite impresia. Verifică internetul și încearcă din nou.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="relative flex flex-col gap-4" labelledBy={`${groupId}-name`}>
      {celebrate && !reducedMotion && <Confetti />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={`${groupId}-name`} className="flex items-center gap-3 text-lg font-semibold">
          <span
            aria-hidden
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-base font-semibold text-emerald-900"
          >
            {person.displayName.charAt(0).toUpperCase()}
          </span>
          <Link href={`/profile/${person.id}`} className="underline-offset-4 hover:underline">
            {person.displayName}
          </Link>
        </h2>
        <FriendButton person={person} onFriendship={onFriendship} />
      </div>

      {person.submittedTags ? (
        <div className="oc-pop flex flex-col gap-2">
          <p className="text-sm font-medium text-green-700" role="status">
            ✓ Impresie trimisă, mulțumim!
          </p>
          <TagList tags={person.submittedTags} />
        </div>
      ) : (
        <>
          <p className="text-sm text-stone-600" id={`${groupId}-hint`}>
            Ce ți-a plăcut? Alege până la {MAX_TAGS_PER_IMPRESSION}.{" "}
            <span className="tabular-nums text-stone-500">
              ({selected.length}/{MAX_TAGS_PER_IMPRESSION})
            </span>
          </p>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={`Impresii pentru ${person.displayName}`}
            aria-describedby={`${groupId}-hint`}
          >
            {IMPRESSION_TAGS.map((t) => {
              const on = selected.includes(t.key);
              const full = !on && selected.length >= MAX_TAGS_PER_IMPRESSION;
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={on}
                  disabled={busy || full}
                  onClick={() => {
                    setError(null);
                    setSelected((cur) => toggleTag(cur, t.key));
                  }}
                  className={`rounded-full border px-3 py-1.5 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:opacity-40 ${
                    on
                      ? "border-transparent bg-gradient-to-r from-green-600 to-emerald-700 text-white shadow-sm"
                      : "border-stone-200 bg-white/90 text-stone-800 hover:border-green-600"
                  }`}
                >
                  {on && <span aria-hidden>✓ </span>}
                  {t.label}
                </button>
              );
            })}
          </div>
          {error && (
            <p role="alert" className={alertError}>
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={submit}
            disabled={busy || selected.length === 0}
            className={`${primaryButton} w-auto self-start`}
          >
            {busy ? "Se trimite…" : "Trimite impresia"}
          </button>
        </>
      )}
    </Card>
  );
}

function FriendButton({
  person,
  onFriendship,
}: {
  person: Participant;
  onFriendship: (personId: string, friendship: Friendship) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const f = person.friendship;

  const add = async () => {
    setBusy(true);
    setError(null);
    try {
      const supabase = getSupabaseBrowserClient();
      if (f.state === "incoming") {
        await answerFriendRequest(supabase, f.requestId, true);
        onFriendship(person.id, { state: "friends" });
      } else {
        const { error: dbError } = await sendFriendRequest(supabase, person.id);
        const message = dbError ? friendRequestError(dbError.code) : null;
        if (message) setError(message);
        else onFriendship(person.id, { state: "outgoing" });
      }
    } catch {
      setError(f.state === "incoming" ? "Nu am putut accepta cererea. Încearcă din nou." : "Nu am putut trimite cererea. Încearcă din nou.");
    } finally {
      setBusy(false);
    }
  };

  if (f.state === "friends") {
    return <span className="oc-pop rounded-full bg-green-50 px-3 py-1 text-sm font-medium text-green-800">✓ Sunteți prieteni</span>;
  }
  if (f.state === "outgoing") {
    return <span className="oc-pop rounded-full bg-stone-100 px-3 py-1 text-sm font-medium text-stone-700">Cerere trimisă</span>;
  }
  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" onClick={add} disabled={busy} className={`${secondaryButton} w-auto px-4 py-2 text-sm`}>
        {busy ? "Se trimite…" : f.state === "incoming" ? "Acceptă prietenia" : "Adaugă ca prieten"}
      </button>
      {error && (
        <span role="alert" className="max-w-xs text-right text-xs text-red-700">
          {error}
        </span>
      )}
    </span>
  );
}

export function TagList({ tags }: { tags: string[] }) {
  const labels = tagLabels(tags);
  if (labels.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {labels.map((label) => (
        <li key={label} className="rounded-full bg-green-50 px-3 py-1 text-sm text-green-800">
          {label}
        </li>
      ))}
    </ul>
  );
}
