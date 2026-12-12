"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isUuid } from "@/app/api/impressions/uuid";
import { HashIcon, LockIcon } from "../../_ui/icons";
import { PageTitle } from "../../_ui/ui";
import { alertError, primaryButton, secondaryButton } from "../../_ui/styles";
import { friendshipWith, type Friendship } from "../../activity/social";
import { loadFriendRequests } from "../../activity/socialData";
import { ImpressionForm, type Participant } from "../ImpressionForm";
import { SafetyPanel } from "../SafetyPanel";

interface ActivityRow {
  id: string;
  title: string;
  starts_at: string;
  status: string;
}

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "not_found" }
  | { kind: "not_participant" }
  | { kind: "not_verified"; activity: ActivityRow; safetyPeople: Participant[] }
  | { kind: "not_attended"; activity: ActivityRow; safetyPeople: Participant[] }
  | { kind: "ready"; activity: ActivityRow; people: Participant[]; safetyPeople: Participant[] };

async function loadSafetyPeople(
  supabase: ReturnType<typeof getSupabaseBrowserClient>,
  otherIds: string[],
): Promise<Participant[] | null> {
  if (otherIds.length === 0) return [];
  const profiles = await supabase.from("public_profiles").select("id, display_name").in("id", otherIds);
  if (profiles.error) return null;
  return (profiles.data ?? [])
    .map((p) => ({
      id: p.id as string,
      displayName: p.display_name as string,
      submittedTags: null,
      friendship: { state: "none" } as Friendship,
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "ro"));
}

async function loadState(activityId: string): Promise<State> {
  if (!isUuid(activityId)) return { kind: "not_found" };
  const supabase = getSupabaseBrowserClient();
  const { data: auth } = await supabase.auth.getSession();
  const userId = auth.session?.user.id;
  if (!userId) return { kind: "not_participant" };

  // RLS: an activity is visible to its participants (and, while open, to everyone who may join).
  const activity = await supabase
    .from("activities")
    .select("id, title, starts_at, status")
    .eq("id", activityId)
    .maybeSingle<ActivityRow>();
  if (activity.error) return { kind: "error", message: "Nu am putut încărca activitatea." };
  if (!activity.data) return { kind: "not_found" };

  // Explicit columns: confirm_code is hidden by column privileges.
  const parts = await supabase
    .from("activity_participants")
    .select("user_id, confirmed_at, no_show")
    .eq("activity_id", activityId);
  if (parts.error) return { kind: "error", message: "Nu am putut încărca participanții." };
  const rows = parts.data ?? [];
  const me = rows.find((p) => p.user_id === userId);
  if (!me) return { kind: "not_participant" };

  const allOtherIds = rows.filter((p) => p.user_id !== userId).map((p) => p.user_id as string);
  if (activity.data.status !== "verified") {
    const safetyPeople = await loadSafetyPeople(supabase, allOtherIds);
    if (!safetyPeople) return { kind: "error", message: "Nu am putut încărca participanții." };
    return { kind: "not_verified", activity: activity.data, safetyPeople };
  }

  // RLS (migration 0021): impressions and friend requests only between people who confirmed with a code.
  const attended = (p: { confirmed_at: string | null; no_show: boolean }) => p.confirmed_at !== null && !p.no_show;
  if (!attended(me)) {
    const safetyPeople = await loadSafetyPeople(supabase, allOtherIds);
    if (!safetyPeople) return { kind: "error", message: "Nu am putut încărca participanții." };
    return { kind: "not_attended", activity: activity.data, safetyPeople };
  }

  if (allOtherIds.length === 0) return { kind: "ready", activity: activity.data, people: [], safetyPeople: [] };
  const attendedIds = new Set(rows.filter((p) => p.user_id !== userId && attended(p)).map((p) => p.user_id as string));

  const [profiles, given, requests] = await Promise.all([
    // Blocked and suspended users are not returned by public_profiles.
    supabase.from("public_profiles").select("id, display_name").in("id", allOtherIds),
    supabase.from("impressions").select("to_user, tags").eq("activity_id", activityId).eq("from_user", userId),
    loadFriendRequests(supabase),
  ]);
  if (profiles.error || given.error) {
    return { kind: "error", message: "Nu am putut încărca participanții." };
  }
  const givenBy = new Map((given.data ?? []).map((g) => [g.to_user as string, g.tags as string[]]));
  const allOthers: Participant[] = (profiles.data ?? [])
    .map((p) => ({
      id: p.id as string,
      displayName: p.display_name as string,
      submittedTags: givenBy.get(p.id as string) ?? null,
      friendship: friendshipWith(requests, userId, p.id as string),
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "ro"));
  const people = allOthers.filter((p) => attendedIds.has(p.id));
  return { kind: "ready", activity: activity.data, people, safetyPeople: allOthers };
}

export function ImpressionsClient() {
  const { activityId } = useParams<{ activityId: string }>();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loadState(activityId).then(
      (next) => active && setState(next),
      () => active && setState({ kind: "error", message: "Nu am putut încărca activitatea." }),
    );
    return () => {
      active = false;
    };
  }, [activityId, attempt]);

  // Functional updates: an impression, friend request, or block can finish in any order.
  const update = (id: string, patch: Partial<Participant>) =>
    setState((cur) =>
      cur.kind === "ready" ? { ...cur, people: cur.people.map((p) => (p.id === id ? { ...p, ...patch } : p)) } : cur,
    );
  const removePerson = (id: string) =>
    setState((cur) => {
      if (cur.kind === "ready") {
        return {
          ...cur,
          people: cur.people.filter((p) => p.id !== id),
          safetyPeople: cur.safetyPeople.filter((p) => p.id !== id),
        };
      }
      if (cur.kind === "not_verified" || cur.kind === "not_attended") {
        return { ...cur, safetyPeople: cur.safetyPeople.filter((p) => p.id !== id) };
      }
      return cur;
    });

  if (state.kind === "loading") {
    return <div className="h-96 animate-pulse rounded-3xl bg-white/60 motion-reduce:animate-none" aria-busy="true" aria-label="Se încarcă" />;
  }
  if (state.kind === "error") {
    return (
      <div className={`${alertError} flex flex-wrap items-center justify-between gap-3`} role="alert">
        {state.message}
        <button
          type="button"
          onClick={() => {
            setState({ kind: "loading" });
            setAttempt((n) => n + 1);
          }}
          className={`${secondaryButton} w-auto px-4 py-2 text-sm`}
        >
          Încearcă din nou
        </button>
      </div>
    );
  }
  if (state.kind === "not_found" || state.kind === "not_participant") {
    return (
      <Notice
        icon={<LockIcon />}
        title="Nu poți lăsa impresii aici"
        text="Activitatea nu există sau nu ai participat la ea. Impresiile se lasă doar între participanții aceleiași activități."
        link={{ href: "/activity", label: "Activitățile mele" }}
      />
    );
  }
  if (state.kind === "not_verified") {
    return (
      <div className="flex flex-col gap-6">
        <Notice
          icon={<HashIcon />}
          title="Activitatea nu e încă verificată"
          text="Impresiile se deblochează după ce v-ați văzut și ați schimbat codurile de 4 cifre. Dacă s-a întâmplat ceva, poți raporta sau bloca privat mai jos."
          link={{ href: `/activity/${state.activity.id}`, label: "Mergi la activitate" }}
        />
        <SafetyPanel activityId={state.activity.id} people={state.safetyPeople} onBlocked={removePerson} />
      </div>
    );
  }

  if (state.kind === "not_attended") {
    return (
      <div className="flex flex-col gap-6">
        <Notice
          icon={<LockIcon />}
          title="Nu ai confirmat prezența"
          text="Impresiile și cererile de prietenie sunt doar între oamenii care au fost acolo și au confirmat cu un cod de 4 cifre. Dacă s-a întâmplat ceva, poți raporta sau bloca privat mai jos."
          link={{ href: `/activity/${state.activity.id}`, label: "Mergi la activitate" }}
        />
        <SafetyPanel activityId={state.activity.id} people={state.safetyPeople} onBlocked={removePerson} />
      </div>
    );
  }

  const { activity, people, safetyPeople } = state;
  const done = people.length > 0 && people.every((p) => p.submittedTags);

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/activity/${activity.id}`}
        className="w-fit text-sm font-medium text-emerald-800 underline-offset-4 hover:underline"
      >
        ← Înapoi la activitate
      </Link>
      <PageTitle eyebrow="După activitate" title="Cum a fost?">
        {activity.title} ·{" "}
        {new Date(activity.starts_at).toLocaleString("ro-RO", { dateStyle: "medium", timeStyle: "short" })}. Alege 1–3 lucruri
        bune despre fiecare persoană. Impresiile sunt publice și doar pozitive, fără stele și fără note.
      </PageTitle>

      {people.length === 0 ? (
        <p className="text-stone-600">Nu mai e nimeni căruia să-i lași o impresie.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {people.map((p, i) => (
            <li key={p.id} className="oc-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
              <ImpressionForm
                activityId={activity.id}
                person={p}
                onSubmitted={(id, tags) => update(id, { submittedTags: tags })}
                onFriendship={(id, friendship: Friendship) => update(id, { friendship })}
              />
            </li>
          ))}
        </ul>
      )}

      {done && (
        <p className="oc-pop rounded-xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-900" role="status">
          Gata, ai lăsat impresii tuturor. Mulțumim că ai ieșit offline!
        </p>
      )}

      <SafetyPanel activityId={activity.id} people={safetyPeople} onBlocked={removePerson} />

      <div className="flex flex-wrap gap-2">
        <Link href="/activity" className={`${secondaryButton} w-auto`}>
          Activitățile mele
        </Link>
        <Link href="/feed" className={`${primaryButton} w-auto`}>
          Propunerile de azi
        </Link>
      </div>
    </div>
  );
}

function Notice({ icon, title, text, link }: { icon: ReactNode; title: string; text: string; link: { href: string; label: string } }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-3xl border border-white/70 bg-white/80 p-10 text-center shadow-sm backdrop-blur">
      <span aria-hidden className="oc-bob text-5xl text-emerald-800">
        {icon}
      </span>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-stone-600">{text}</p>
      <Link href={link.href} className={`${primaryButton} w-auto`}>
        {link.label}
      </Link>
    </div>
  );
}
