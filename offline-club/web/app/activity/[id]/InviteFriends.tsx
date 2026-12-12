"use client";

import { useEffect, useState } from "react";
import { seatsLeft, type ActivityCard } from "@/lib/activities";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardTitle } from "../../_ui/ui";
import { alertError, secondaryButton } from "../../_ui/styles";
import { inviteRows, type Friend, type InviteRow, type InviteState } from "../social";
import { SocialError, inviteFriend, loadFriends, loadSentInvites } from "../socialData";

const STATE_TEXT: Record<Exclude<InviteState, "invitable">, string> = {
  sent: "Invitație trimisă",
  joined: "E înscris",
  not_allowed: "Doar pentru femei",
};

/** "Invită prieteni": shown on a joined, upcoming activity with seats left. */
export function InviteFriends({ card, userId }: { card: ActivityCard; userId: string }) {
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [sent, setSent] = useState<InviteRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justSent, setJustSent] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();
    Promise.all([loadFriends(supabase, userId), loadSentInvites(supabase, card.id, userId)])
      .then(([f, s]) => {
        if (!active) return;
        setFriends(f);
        setSent(s);
      })
      .catch(() => active && setLoadFailed(true));
    return () => {
      active = false;
    };
  }, [card.id, userId, attempt]);

  async function invite(friend: Friend) {
    setBusy(friend.id);
    setError(null);
    setJustSent(null);
    try {
      await inviteFriend(getSupabaseBrowserClient(), card.id, friend.id);
      const row: InviteRow = {
        id: `local-${friend.id}`,
        activity_id: card.id,
        from_user: userId,
        to_user: friend.id,
        status: "pending",
        created_at: new Date().toISOString(),
      };
      setSent((cur) => [...cur, row]);
      setJustSent(friend.display_name);
    } catch (err) {
      setError(err instanceof SocialError ? err.message : "Nu am reușit. Încearcă din nou.");
    } finally {
      setBusy(null);
    }
  }

  const left = seatsLeft(card);
  const rows = friends ? inviteRows(friends, card, sent, userId) : [];

  return (
    <Card labelledBy="invite-title">
      <CardTitle
        id="invite-title"
        aside={<span className="text-sm text-stone-500">{left === 1 ? "1 loc liber" : `${left} locuri libere`}</span>}
      >
        Invită prieteni
      </CardTitle>
      {loadFailed && (
        <div className={`${alertError} flex flex-wrap items-center justify-between gap-3`} role="alert">
          Nu am putut încărca lista de prieteni.
          <button
            type="button"
            onClick={() => {
              setLoadFailed(false);
              setAttempt((n) => n + 1);
            }}
            className={`${secondaryButton} w-auto px-4 py-1.5 text-sm`}
          >
            Încearcă din nou
          </button>
        </div>
      )}
      {!friends && !loadFailed && <div className="h-16 animate-pulse rounded-xl bg-stone-100 motion-reduce:animate-none" aria-hidden />}
      {friends && friends.length === 0 && (
        <p className="text-sm text-stone-600">
          Încă nu ai prieteni în Offline Club. După o activitate verificată, apasă „Adaugă ca prieten” când lași impresii.
        </p>
      )}
      {rows.length > 0 && (
        <ul className="flex flex-col divide-y divide-stone-100">
          {rows.map(({ friend, state }) => (
            <li key={friend.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-900"
                >
                  {friend.display_name.charAt(0).toUpperCase()}
                </span>
                <span className="truncate text-sm font-medium">{friend.display_name}</span>
              </span>
              {state === "invitable" ? (
                <button
                  type="button"
                  onClick={() => invite(friend)}
                  disabled={busy !== null}
                  aria-label={`Invită pe ${friend.display_name}`}
                  className={`${secondaryButton} w-auto px-4 py-1.5 text-sm`}
                >
                  {busy === friend.id ? "Se trimite…" : "Invită"}
                </button>
              ) : (
                <span className={`text-xs font-medium ${state === "sent" ? "oc-pop text-green-700" : "text-stone-500"}`}>
                  {state === "sent" && "✓ "}
                  {STATE_TEXT[state]}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="sr-only" role="status" aria-live="polite">
        {justSent ? `Invitație trimisă lui ${justSent}.` : ""}
      </p>
      {error && (
        <p className={`${alertError} mt-3`} role="alert">
          {error}
        </p>
      )}
    </Card>
  );
}
