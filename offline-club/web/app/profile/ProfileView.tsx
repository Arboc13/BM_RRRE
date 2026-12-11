"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { authJson } from "@/lib/auth/fetch";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { TRUST_LEVEL_LABELS, TRUST_LEVELS, deriveBadges, type Badge, type TrustLevel } from "@/lib/trust";
import type { ImpressionSummary } from "@/app/api/impressions/types";
import { SOCIAL_STYLE_LABELS, profileHobbies, topImpressionTags, type HobbyRow, type TagCount } from "./profileData";

/** Only safe public_profiles columns: no birth date, exact location, trust score or screen time. */
interface PublicProfile {
  id: string;
  display_name: string;
  age: number | null;
  city: string | null;
  social_style: string;
  face_verified: boolean;
  trust_level: string;
}

interface Loaded {
  profile: PublicProfile;
  level: TrustLevel;
  badges: Badge[];
  tags: TagCount[];
  impressionsCount: number;
  hobbies: string[];
}

type State = { kind: "loading" } | { kind: "missing" } | { kind: "error" } | ({ kind: "ready" } & Loaded);

async function loadProfile(userId: string, viewerId: string): Promise<State> {
  const supabase = getSupabaseBrowserClient();
  const profile = await supabase
    .from("public_profiles")
    .select("id, display_name, age, city, social_style, face_verified, trust_level")
    .eq("id", userId)
    .maybeSingle<PublicProfile>();
  if (profile.error) return { kind: "error" };
  if (!profile.data) return { kind: "missing" };

  const [summary, hobbies] = await Promise.all([
    authJson<ImpressionSummary>(`/api/impressions/summary?userId=${encodeURIComponent(userId)}`),
    supabase
      .from("user_hobbies")
      .select("user_id, hobby_id, hobbies(name_ro)")
      .in("user_id", Array.from(new Set([userId, viewerId]))),
  ]);
  if (hobbies.error) return { kind: "error" };

  const rows: HobbyRow[] = (hobbies.data ?? []).map((r) => {
    const hobby = r.hobbies as unknown as { name_ro: string } | { name_ro: string }[] | null;
    const name = Array.isArray(hobby) ? hobby[0]?.name_ro : hobby?.name_ro;
    return { user_id: r.user_id as string, hobby_id: r.hobby_id as string, name: name ?? "" };
  });

  const p = profile.data;
  const level = (TRUST_LEVELS as readonly string[]).includes(p.trust_level) ? (p.trust_level as TrustLevel) : "new";
  return {
    kind: "ready",
    profile: p,
    level,
    badges: deriveBadges({
      faceVerified: p.face_verified,
      verifiedActivitiesCount: summary.verifiedActivitiesCount,
      impressionTagCounts: summary.tagCounts,
    }),
    tags: topImpressionTags(summary.tagCounts),
    impressionsCount: summary.impressionsCount,
    hobbies: profileHobbies(rows.filter((r) => r.name), userId, viewerId),
  };
}

export function ProfileView({ userId, viewerId }: { userId: string; viewerId: string }) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const isOwn = userId === viewerId;

  useEffect(() => {
    let active = true;
    loadProfile(userId, viewerId).then(
      (next) => active && setState(next),
      () => active && setState({ kind: "error" }),
    );
    return () => {
      active = false;
    };
  }, [userId, viewerId]);

  if (state.kind === "loading") return <p className="text-center text-sm text-foreground/60">Se încarcă…</p>;
  if (state.kind !== "ready") {
    return (
      <section className="flex flex-col gap-3 rounded-2xl border border-foreground/10 p-6 text-center">
        <h1 className="text-xl font-semibold">
          {state.kind === "missing" ? "Profilul nu este disponibil" : "Nu am putut încărca profilul"}
        </h1>
        <Link href="/feed" className="font-medium text-green-700 underline">
          Înapoi la recomandări
        </Link>
      </section>
    );
  }

  const { profile, level, badges, tags, impressionsCount, hobbies } = state;
  const facts = [
    profile.age ? `${profile.age} ani` : null,
    profile.city,
    SOCIAL_STYLE_LABELS[profile.social_style] ?? null,
  ].filter(Boolean);

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold">{profile.display_name}</h1>
        {facts.length > 0 && <p className="text-foreground/70">{facts.join(" · ")}</p>}
        <p>
          <span className="rounded-full bg-green-700 px-3 py-1 text-sm font-semibold text-white">
            {TRUST_LEVEL_LABELS[level]}
          </span>
        </p>
      </header>

      {badges.length > 0 && (
        <Section title="Insigne">
          <ul className="flex flex-wrap gap-2">
            {badges.map((b) => (
              <li key={b.key} className="rounded-full border border-green-700/40 px-3 py-1 text-sm">
                {b.label}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={`Impresii primite (${impressionsCount})`}>
        {tags.length === 0 ? (
          <p className="text-sm text-foreground/60">Încă nicio impresie. Apar după prima activitate verificată.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {tags.map((t) => (
              <li key={t.key} className="rounded-full bg-green-700/10 px-3 py-1 text-sm text-green-800">
                {t.label} <span className="font-semibold">×{t.count}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={isOwn ? "Hobby-urile tale" : "Hobby-uri în comun"}>
        {hobbies.length === 0 ? (
          <p className="text-sm text-foreground/60">
            {isOwn ? "Nu ți-ai ales încă hobby-uri." : "Niciun hobby în comun deocamdată."}
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {hobbies.map((h) => (
              <li key={h} className="rounded-full border border-foreground/20 px-3 py-1 text-sm">
                {h}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {isOwn ? (
        <nav className="flex flex-col gap-2 sm:flex-row">
          <Link
            href="/onboarding"
            className="rounded-full border border-green-700 px-5 py-2 text-center font-semibold text-green-700"
          >
            Editează profilul
          </Link>
          <Link href="/activity" className="rounded-full bg-green-700 px-5 py-2 text-center font-semibold text-white">
            Activitățile mele
          </Link>
        </nav>
      ) : (
        <Link href="/feed" className="text-center text-sm font-medium text-green-700 underline">
          Înapoi la recomandări
        </Link>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
