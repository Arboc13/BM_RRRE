"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatStart } from "@/lib/activities";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Card, CardTitle } from "../_ui/ui";
import { alertError, alertInfo, primaryButton, secondaryButton } from "../_ui/styles";
import { incomingRequests, pendingInvitesForMe, type Friend, type FriendRequestRow, type PendingInvite } from "./social";
import { SocialError, answerFriendRequest, loadFriendRequests, loadMyInvites, loadPeople, respondInvite } from "./socialData";
import { useNow } from "./useNow";

interface Loaded {
  requests: FriendRequestRow[];
  invites: PendingInvite[];
  people: Map<string, Friend>;
}

async function loadSocial(): Promise<Loaded | null> {
  const supabase = getSupabaseBrowserClient();
  const { data: auth } = await supabase.auth.getSession();
  const me = auth.session?.user.id;
  if (!me) return null;
  const [rows, mine] = await Promise.all([
    loadFriendRequests(supabase),
    loadMyInvites(supabase, me),
  ]);
  const requests = incomingRequests(rows, me);
  const invites = pendingInvitesForMe(mine.invites, mine.cards, me, new Date());
  const people = await loadPeople(supabase, [...requests.map((r) => r.from_user), ...invites.flatMap((i) => i.fromUserIds)]);
  // public_profiles hides blocked and suspended people: drop their requests and invites too.
  return {
    requests: requests.filter((r) => people.has(r.from_user)),
    invites: invites.filter((i) => i.fromUserIds.some((id) => people.has(id))),
    people,
  };
}

/** "Cereri de prietenie" and "Invitații" on /activity. */
export function SocialCards() {
  // undefined = loading, null = signed out.
  const [data, setData] = useState<Loaded | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loadSocial()
      .then((loaded) => active && setData(loaded))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [attempt]);

  if (failed) {
    return (
      <div className={`${alertError} flex flex-wrap items-center justify-between gap-3`} role="alert">
        Nu am putut încărca invitațiile și cererile de prietenie.
        <button
          type="button"
          onClick={() => {
            setFailed(false);
            setData(undefined);
            setAttempt((n) => n + 1);
          }}
          className={`${secondaryButton} w-auto px-4 py-2 text-sm`}
        >
          Încearcă din nou
        </button>
      </div>
    );
  }
  if (data === null) return null;
  if (!data) return <div className="h-28 animate-pulse rounded-2xl bg-white/60 motion-reduce:animate-none" aria-hidden />;

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <InvitesCard invites={data.invites} people={data.people} />
      <FriendRequestsCard requests={data.requests} people={data.people} />
    </div>
  );
}

function InvitesCard({ invites, people }: { invites: PendingInvite[]; people: Map<string, Friend> }) {
  const router = useRouter();
  const now = useNow();
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<{ id: string; accept: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const visible = invites.filter((i) => !hidden.has(i.inviteId));

  async function answer(invite: PendingInvite, accept: boolean) {
    setBusy({ id: invite.inviteId, accept });
    setError(null);
    try {
      await respondInvite(getSupabaseBrowserClient(), invite.inviteId, accept);
      if (accept) {
        router.push(`/activity/${invite.card.id}`);
        return;
      }
      setHidden((cur) => new Set(cur).add(invite.inviteId));
    } catch (err) {
      setError(err instanceof SocialError ? err.message : "Nu am reușit. Încearcă din nou.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card labelledBy="invites-title">
      <CardTitle id="invites-title" aside={<span className="text-sm text-stone-500 tabular-nums">{visible.length}</span>}>
        Invitații
      </CardTitle>
      {visible.length === 0 ? (
        <p className="text-sm text-stone-600">Nicio invitație nouă. Când un prieten te cheamă la o activitate, o vezi aici.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visible.map((inv) => {
            const names = inv.fromUserIds.map((id) => people.get(id)?.display_name).filter(Boolean).join(", ");
            return (
              <li key={inv.inviteId} className="oc-pop flex flex-col gap-3 rounded-2xl border border-stone-200/70 bg-white/90 p-4">
                <div>
                  <p className="font-semibold">{inv.card.title}</p>
                  <p className="text-sm text-stone-600">
                    {formatStart(inv.card.starts_at, now)}
                    {inv.card.place_name && ` · ${inv.card.place_name}`}
                  </p>
                  {names && <p className="mt-1 text-sm text-stone-700">Te invită {names}.</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => answer(inv, true)}
                    disabled={busy !== null}
                    className={`${primaryButton} w-auto px-5 py-2 text-sm`}
                  >
                    {busy?.id === inv.inviteId && busy.accept ? "Se trimite…" : "Accept"}
                  </button>
                  <button
                    type="button"
                    onClick={() => answer(inv, false)}
                    disabled={busy !== null}
                    className={`${secondaryButton} w-auto px-5 py-2 text-sm`}
                  >
                    {busy?.id === inv.inviteId && !busy.accept ? "…" : "Refuz"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p className={`${alertError} mt-3`} role="alert">
          {error}
        </p>
      )}
    </Card>
  );
}

function FriendRequestsCard({ requests, people }: { requests: FriendRequestRow[]; people: Map<string, Friend> }) {
  const [answered, setAnswered] = useState<Map<string, boolean>>(new Map());
  const [busy, setBusy] = useState<{ id: string; accept: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = requests.filter((r) => !answered.has(r.id));
  const accepted = requests.filter((r) => answered.get(r.id) === true);

  async function answer(id: string, accept: boolean) {
    setBusy({ id, accept });
    setError(null);
    try {
      await answerFriendRequest(getSupabaseBrowserClient(), id, accept);
      setAnswered((cur) => new Map(cur).set(id, accept));
    } catch (err) {
      setError(err instanceof SocialError ? err.message : "Nu am reușit. Încearcă din nou.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card labelledBy="friend-requests-title">
      <CardTitle id="friend-requests-title" aside={<span className="text-sm text-stone-500 tabular-nums">{pending.length}</span>}>
        Cereri de prietenie
      </CardTitle>
      {pending.length === 0 && accepted.length === 0 && (
        <p className="text-sm text-stone-600">Nicio cerere nouă. După o activitate verificată poți adăuga oamenii pe care i-ai cunoscut.</p>
      )}
      {pending.length > 0 && (
        <ul className="flex flex-col divide-y divide-stone-100">
          {pending.map((r) => {
            const name = people.get(r.from_user)?.display_name ?? "Cineva";
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-semibold text-emerald-900"
                  >
                    {name.charAt(0).toUpperCase()}
                  </span>
                  <span className="font-medium">{name}</span>
                </span>
                <span className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => answer(r.id, true)}
                    disabled={busy !== null}
                    aria-label={`Acceptă cererea de la ${name}`}
                    className={`${primaryButton} w-auto px-4 py-2 text-sm`}
                  >
                    {busy?.id === r.id && busy.accept ? "…" : "Acceptă"}
                  </button>
                  <button
                    type="button"
                    onClick={() => answer(r.id, false)}
                    disabled={busy !== null}
                    aria-label={`Refuză cererea de la ${name}`}
                    className={`${secondaryButton} w-auto px-4 py-2 text-sm`}
                  >
                    {busy?.id === r.id && !busy.accept ? "…" : "Refuz"}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {accepted.length > 0 && (
        <p className={`${alertInfo} oc-pop mt-3`} role="status">
          Acum ești prieten cu {accepted.map((r) => people.get(r.from_user)?.display_name ?? "cineva").join(", ")}. Îi poți invita la
          activitățile tale.
        </p>
      )}
      {error && (
        <p className={`${alertError} mt-3`} role="alert">
          {error}
        </p>
      )}
    </Card>
  );
}
