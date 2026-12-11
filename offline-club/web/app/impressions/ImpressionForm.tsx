"use client";

import { useState } from "react";
import Link from "next/link";
import { authJson } from "@/lib/auth/fetch";
import {
  IMPRESSION_TAGS,
  MAX_TAGS_PER_IMPRESSION,
  impressionTagLabel,
  isImpressionTagKey,
  validateImpressionTags,
  type ImpressionTagKey,
} from "@/lib/trust";
import type { ImpressionCreated } from "@/app/api/impressions/types";

export interface Participant {
  id: string;
  displayName: string;
  /** Tags already given by the viewer for this activity, or null if none yet. */
  submittedTags: string[] | null;
}

interface Props {
  activityId: string;
  person: Participant;
  onSubmitted: (personId: string, tags: string[]) => void;
}

export function ImpressionForm({ activityId, person, onSubmitted }: Props) {
  const [selected, setSelected] = useState<ImpressionTagKey[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const name = (
    <Link href={`/profile/${person.id}`} className="font-semibold underline-offset-2 hover:underline">
      {person.displayName}
    </Link>
  );

  if (person.submittedTags) {
    return (
      <div className="flex flex-col gap-2 rounded-2xl border border-foreground/10 p-4">
        <p>
          {name} <span className="text-sm text-green-700">· impresie trimisă, mulțumim!</span>
        </p>
        <TagList tags={person.submittedTags} />
      </div>
    );
  }

  const toggle = (key: ImpressionTagKey) => {
    setError(null);
    setSelected((cur) =>
      cur.includes(key) ? cur.filter((k) => k !== key) : cur.length < MAX_TAGS_PER_IMPRESSION ? [...cur, key] : cur,
    );
  };

  const submit = async () => {
    const check = validateImpressionTags(selected);
    if (!check.ok) return setError(check.message);
    setBusy(true);
    setError(null);
    try {
      const res = await authJson<ImpressionCreated>("/api/impressions", {
        method: "POST",
        body: JSON.stringify({ activityId, toUserId: person.id, tags: check.tags }),
      });
      onSubmitted(person.id, res.tags);
    } catch (err) {
      setError(err instanceof Error ? err.message : "A apărut o eroare. Încearcă din nou.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-foreground/10 p-4">
      <p>
        {name}{" "}
        <span className="text-sm text-foreground/60">
          ({selected.length}/{MAX_TAGS_PER_IMPRESSION})
        </span>
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={`Impresii pentru ${person.displayName}`}>
        {IMPRESSION_TAGS.map((t) => {
          const on = selected.includes(t.key);
          const full = !on && selected.length >= MAX_TAGS_PER_IMPRESSION;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={on}
              disabled={busy || full}
              onClick={() => toggle(t.key)}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors disabled:opacity-40 ${
                on ? "border-green-700 bg-green-700 text-white" : "border-foreground/20 hover:border-green-700"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={busy || selected.length === 0}
        className="self-start rounded-full bg-green-700 px-5 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-40"
      >
        {busy ? "Se trimite…" : "Trimite impresia"}
      </button>
    </div>
  );
}

export function TagList({ tags }: { tags: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {tags.filter(isImpressionTagKey).map((t) => (
        <li key={t} className="rounded-full bg-green-700/10 px-3 py-1 text-sm text-green-800">
          {impressionTagLabel(t)}
        </li>
      ))}
    </ul>
  );
}
