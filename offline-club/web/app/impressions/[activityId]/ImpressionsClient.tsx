"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useSession } from "@/lib/auth/useSession";
import { isUuid } from "@/app/api/impressions/uuid";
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
  | { kind: "not_verified"; activity: ActivityRow }
  | { kind: "ready"; activity: ActivityRow; people: Participant[] };

async function loadState(activityId: string, userId: string): Promise<State> {
  if (!isUuid(activityId)) return { kind: "not_found" };
  const supabase = getSupabaseBrowserClient();

  // RLS: an activity is only visible to its participants (and group members).
  const activity = await supabase
    .from("activities")
    .select("id, title, starts_at, status")
    .eq("id", activityId)
    .maybeSingle<ActivityRow>();
  if (activity.error) return { kind: "error", message: "Nu am putut încărca activitatea." };
  if (!activity.data) return { kind: "not_found" };

  // Explicit columns: confirm_code is hidden by column privileges.
  const parts = await supabase.from("activity_participants").select("user_id").eq("activity_id", activityId);
  if (parts.error) return { kind: "error", message: "Nu am putut încărca participanții." };
  const ids = (parts.data ?? []).map((p) => p.user_id as string);
  if (!ids.includes(userId)) return { kind: "not_participant" };
  if (activity.data.status !== "verified") return { kind: "not_verified", activity: activity.data };

  const otherIds = ids.filter((id) => id !== userId);
  const [profiles, given] = await Promise.all([
    // Blocked and suspended users are not returned by public_profiles.
    supabase.from("public_profiles").select("id, display_name").in("id", otherIds),
    supabase.from("impressions").select("to_user, tags").eq("activity_id", activityId).eq("from_user", userId),
  ]);
  if (profiles.error || given.error) {
    return { kind: "error", message: "Nu am putut încărca participanții." };
  }
  const givenBy = new Map((given.data ?? []).map((g) => [g.to_user as string, g.tags as string[]]));
  const people: Participant[] = (profiles.data ?? []).map((p) => ({
    id: p.id as string,
    displayName: p.display_name as string,
    submittedTags: givenBy.get(p.id as string) ?? null,
  }));
  return { kind: "ready", activity: activity.data, people };
}

export function ImpressionsClient() {
  const { activityId } = useParams<{ activityId: string }>();
  const { user } = useSession();
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    if (!user) return;
    let active = true;
    loadState(activityId, user.id).then(
      (next) => active && setState(next),
      () => active && setState({ kind: "error", message: "Nu am putut încărca activitatea." }),
    );
    return () => {
      active = false;
    };
  }, [activityId, user]);

  if (state.kind === "loading") return <p className="text-center text-sm text-foreground/60">Se încarcă…</p>;
  if (state.kind === "error") return <Notice title="Ceva n-a mers" text={state.message} />;
  if (state.kind === "not_found" || state.kind === "not_participant") {
    return (
      <Notice
        title="Nu poți lăsa impresii aici"
        text="Activitatea nu există sau nu ai participat la ea. Impresiile se lasă doar între participanții aceleiași activități."
        link={{ href: "/feed", label: "Înapoi la recomandări" }}
      />
    );
  }
  if (state.kind === "not_verified") {
    return (
      <Notice
        title="Activitatea nu e încă verificată"
        text="Impresiile se deblochează după ce v-ați văzut și ați schimbat codurile de 4 cifre."
        link={{ href: `/activity/${state.activity.id}`, label: "Mergi la activitate" }}
      />
    );
  }

  const { activity, people } = state;
  const markSubmitted = (id: string, tags: string[]) =>
    setState({ ...state, people: people.map((p) => (p.id === id ? { ...p, submittedTags: tags } : p)) });
  const removePerson = (id: string) => setState({ ...state, people: people.filter((p) => p.id !== id) });

  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Cum a fost?</h1>
        <p className="text-sm text-foreground/70">
          {activity.title} · {new Date(activity.starts_at).toLocaleString("ro-RO", { dateStyle: "medium", timeStyle: "short" })}
        </p>
        <p className="text-sm text-foreground/70">
          Alege 1–3 lucruri bune despre fiecare persoană. Impresiile sunt publice și doar pozitive.
        </p>
      </header>

      {people.length === 0 ? (
        <p className="text-sm text-foreground/60">Nu mai e nimeni căruia să-i lași o impresie.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {people.map((p) => (
            <li key={p.id}>
              <ImpressionForm activityId={activity.id} person={p} onSubmitted={markSubmitted} />
            </li>
          ))}
        </ul>
      )}

      <SafetyPanel activityId={activity.id} people={people} onBlocked={removePerson} />

      <Link href="/feed" className="text-center text-sm font-medium text-green-700 underline">
        Înapoi la recomandări
      </Link>
    </>
  );
}

function Notice({ title, text, link }: { title: string; text: string; link?: { href: string; label: string } }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-foreground/10 p-6 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-foreground/70">{text}</p>
      {link && (
        <Link href={link.href} className="font-medium text-green-700 underline">
          {link.label}
        </Link>
      )}
    </section>
  );
}
