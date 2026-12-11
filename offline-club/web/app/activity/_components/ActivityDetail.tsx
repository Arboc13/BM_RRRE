"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { authJson } from "@/lib/auth/fetch";
import { RequireAuth } from "@/lib/auth/RequireAuth";
import {
  MY_STATUS_LABELS_RO,
  formatWhenRo,
  hasStarted,
  isValidConfirmCode,
  normalizeConfirmCode,
  shareLinks,
  shareMessage,
} from "@/app/api/activity/_lib/activity";
import type { AcceptResponse, ActivityDetailResponse, ConfirmResponse } from "@/app/api/activity/_lib/types";
import { StatusBadge } from "./StatusBadge";

export function ActivityDetail() {
  const { id } = useParams<{ id: string }>();
  return (
    <RequireAuth>
      <Detail id={id} />
    </RequireAuth>
  );
}

interface Loaded {
  data: ActivityDetailResponse;
  /** Clock read when the data arrived (keeps render pure). */
  loadedAt: number;
}

function Detail({ id }: { id: string }) {
  const [state, setState] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchDetail = useCallback(
    () =>
      authJson<ActivityDetailResponse>(`/api/activity/${id}`).then(
        (data): Loaded => ({ data, loadedAt: Date.now() }),
      ),
    [id],
  );

  /** Refresh after an action (accept / confirm). */
  const load = useCallback(async () => {
    try {
      setState(await fetchDetail());
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [fetchDetail]);

  useEffect(() => {
    let active = true;
    fetchDetail()
      .then((loaded) => active && setState(loaded))
      .catch((err: Error) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, [fetchDetail]);

  if (!state) {
    return (
      <main className="mx-auto w-full max-w-lg px-4 py-8">
        {error ? (
          <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>
        ) : (
          <p className="text-sm text-foreground/60">Se încarcă…</p>
        )}
      </main>
    );
  }

  const { data, loadedAt } = state;
  const { activity, participants, me } = data;
  const startsAt = new Date(activity.startsAt);
  const started = hasStarted(startsAt, new Date(loadedAt));
  const verified = activity.status === "verified";

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-8">
      <Link href="/activity" className="text-sm text-green-700 underline">
        ← Activitățile mele
      </Link>

      <header className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <h1 className="text-2xl font-bold">{activity.title}</h1>
          <StatusBadge status={activity.status} />
        </div>
        {activity.description && <p className="text-foreground/70">{activity.description}</p>}
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-foreground/60">Când</dt>
          <dd className="font-medium">{formatWhenRo(startsAt)}</dd>
          <dt className="text-foreground/60">Unde</dt>
          <dd className="font-medium">{activity.placeName ?? "Stabiliți locul în chat"}</dd>
          {activity.groupName && (
            <>
              <dt className="text-foreground/60">Grup</dt>
              <dd className="font-medium">{activity.groupName}</dd>
            </>
          )}
          <dt className="text-foreground/60">Tu</dt>
          <dd className="font-medium">{MY_STATUS_LABELS_RO[me.status]}</dd>
        </dl>
      </header>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Participanți</h2>
        <ul className="flex flex-col gap-1 text-sm">
          {participants.map((p) => (
            <li key={p.userId} className="flex items-center justify-between gap-2">
              {p.isMe ? (
                <span>{p.displayName}</span>
              ) : (
                <Link href={`/profile/${p.userId}`} className="underline">
                  {p.displayName}
                </Link>
              )}
              <span className="text-foreground/60">
                {p.isCreator && "a propus · "}
                {p.confirmed ? "✓ a confirmat" : "neconfirmat"}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {me.canAccept && <AcceptButton id={activity.id} onDone={load} onError={setError} />}

      {me.isParticipant && !verified && activity.status !== "proposed" && activity.status !== "cancelled" && (
        <CodeSection data={data} onDone={load} />
      )}

      {verified && (
        <section className="flex flex-col gap-3 rounded-2xl bg-green-50 p-4 text-green-900">
          <p className="font-semibold">Activitatea este verificată. Bravo că ați ieșit offline!</p>
          {me.isParticipant && (
            <Link
              href={`/impressions/${activity.id}`}
              className="rounded-full bg-green-700 px-5 py-3 text-center font-semibold text-white hover:bg-green-800"
            >
              Lasă impresii
            </Link>
          )}
        </section>
      )}

      <SafetyBox data={data} started={started} />
    </main>
  );
}

function AcceptButton({ id, onDone, onError }: { id: string; onDone: () => Promise<void>; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  async function accept() {
    setBusy(true);
    try {
      await authJson<AcceptResponse>(`/api/activity/${id}/accept`, { method: "POST" });
      await onDone();
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      onClick={accept}
      disabled={busy}
      className="rounded-full bg-green-700 px-5 py-3 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
    >
      {busy ? "Se trimite…" : "Accept activitatea"}
    </button>
  );
}

function CodeSection({ data, onDone }: { data: ActivityDetailResponse; onDone: () => Promise<void> }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const normalized = normalizeConfirmCode(code);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isValidConfirmCode(normalized)) {
      setMessage({ kind: "error", text: "Codul are exact 4 cifre." });
      return;
    }
    setBusy(true);
    try {
      const res = await authJson<ConfirmResponse>(`/api/activity/${data.activity.id}/confirm`, {
        method: "POST",
        body: JSON.stringify({ code: normalized }),
      });
      setMessage({
        kind: "ok",
        text: res.verified ? "Activitatea este verificată!" : "Cod corect. Așteptăm și confirmarea celuilalt.",
      });
      setCode("");
      await onDone();
    } catch (err) {
      setMessage({ kind: "error", text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-foreground/10 p-4">
      <h2 className="font-semibold">Confirmă că v-ați întâlnit</h2>
      {data.myCode && (
        <div className="flex flex-col items-center gap-1">
          <span className="text-sm text-foreground/60">Codul tău – arată-l celorlalți</span>
          <span className="font-mono text-6xl font-bold tracking-[0.3em]" aria-label={`Codul tău: ${data.myCode.split("").join(" ")}`}>
            {data.myCode}
          </span>
        </div>
      )}
      {data.me.canConfirm ? (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <label htmlFor="other-code" className="text-sm">
            Introdu codul celuilalt participant
          </label>
          <div className="flex gap-2">
            <input
              id="other-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="0000"
              className="w-full rounded-xl border border-foreground/20 px-4 py-3 text-center font-mono text-2xl tracking-[0.3em]"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-green-700 px-4 font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              {busy ? "…" : "Confirmă"}
            </button>
          </div>
        </form>
      ) : (
        data.me.confirmed && <p className="text-sm text-foreground/70">Ai confirmat. Așteptăm și confirmarea celuilalt.</p>
      )}
      {message && (
        <p className={`text-sm ${message.kind === "ok" ? "text-green-800" : "text-red-800"}`} role="status">
          {message.text}
        </p>
      )}
    </section>
  );
}

function SafetyBox({ data, started }: { data: ActivityDetailResponse; started: boolean }) {
  const { activity } = data;
  const message = shareMessage({
    title: activity.title,
    place: activity.placeName,
    startsAt: new Date(activity.startsAt),
  });
  const links = shareLinks(message);
  const [shareNote, setShareNote] = useState<string | null>(null);

  async function share() {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Unde sunt", text: message });
        return;
      } catch {
        // Cancelled or unsupported: fall back to the SMS link.
      }
    }
    window.location.href = links.sms;
    setShareNote("Dacă nu s-a deschis nimic, folosește linkul de e-mail de mai jos.");
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-amber-50 p-4 text-amber-950">
      <h2 className="font-semibold">Siguranță</h2>
      {activity.isPublicPlace ? (
        <p className="text-sm">Prima întâlnire are loc mereu într-un loc public.</p>
      ) : (
        <p className="text-sm">Întâlnește-te acasă doar cu oameni pe care îi cunoști deja.</p>
      )}
      <button
        type="button"
        onClick={share}
        className="rounded-full border border-amber-900/30 bg-white px-5 py-2.5 font-semibold hover:bg-amber-100"
      >
        Trimite unui prieten unde sunt
      </button>
      <p className="text-xs">
        Sau prin{" "}
        <a href={links.sms} className="underline">
          SMS
        </a>{" "}
        ori{" "}
        <a href={links.mailto} className="underline">
          e-mail
        </a>
        .
      </p>
      {shareNote && <p className="text-xs">{shareNote}</p>}
      {(started || data.isPast) && data.me.isParticipant && (
        <div className="flex flex-col gap-1 border-t border-amber-900/20 pt-3">
          <p className="font-semibold">Totul a fost în regulă?</p>
          <p className="text-sm">
            Dacă ceva nu a fost în regulă, poți raporta privat. Raportul ajunge doar la moderare.{" "}
            <Link href={`/impressions/${activity.id}?report=1`} className="font-semibold underline">
              Raportează o problemă
            </Link>
          </p>
        </div>
      )}
    </section>
  );
}
