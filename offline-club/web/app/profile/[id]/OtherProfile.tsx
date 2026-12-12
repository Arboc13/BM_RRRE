"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { authJson } from "@/lib/auth/fetch";
import { useSession } from "@/lib/auth/useSession";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { TRUST_LEVELS, deriveBadges, type Badge, type TrustLevel } from "@/lib/trust";
import { SOCIAL_STYLE_LABELS, profileHobbies, topImpressionTags, type HobbyRow, type TagCount } from "@/lib/profile";
import type { ImpressionSummary } from "@/app/api/impressions/types";
import { Card, CardTitle } from "../../_ui/ui";
import { BadgeGrid, Chips, LevelChip, Loading, ProblemCard, TagList } from "../parts";
import { ProfileHamster } from "../../magazin/ProfileHamster";

/**
 * Someone else's profile, from public_profiles only: level, badges, impressions and shared
 * hobbies. Never their trust score, screen time, habits or time won.
 */
interface PublicProfile {
  id: string;
  display_name: string;
  age: number | null;
  city: string | null;
  social_style: string;
  trust_level: string;
}

interface Loaded {
  profile: PublicProfile;
  level: TrustLevel;
  badges: Badge[];
  tags: TagCount[];
  shared: string[];
}

type State = { kind: "loading" } | { kind: "missing" } | { kind: "error" } | ({ kind: "ready" } & Loaded);

async function loadOther(userId: string, viewerId: string): Promise<State> {
  const supabase = getSupabaseBrowserClient();
  const profile = await supabase
    .from("public_profiles")
    .select("id, display_name, age, city, social_style, trust_level")
    .eq("id", userId)
    .maybeSingle<PublicProfile>();
  if (profile.error) return { kind: "error" };
  if (!profile.data) return { kind: "missing" };

  const [summary, hobbies] = await Promise.all([
    authJson<ImpressionSummary>(`/api/impressions/summary?userId=${encodeURIComponent(userId)}`).catch(() => null),
    supabase.from("user_hobbies").select("user_id, hobby_id, hobbies(name_ro)").in("user_id", [userId, viewerId]),
  ]);

  const rows: HobbyRow[] = (hobbies.data ?? []).map((r) => {
    const hobby = r.hobbies as unknown as { name_ro: string } | { name_ro: string }[] | null;
    const name = Array.isArray(hobby) ? hobby[0]?.name_ro : hobby?.name_ro;
    return { user_id: r.user_id as string, hobby_id: r.hobby_id as string, name: name ?? "" };
  });
  const p = profile.data;
  return {
    kind: "ready",
    profile: p,
    level: (TRUST_LEVELS as readonly string[]).includes(p.trust_level) ? (p.trust_level as TrustLevel) : "new",
    // No face verification in v2, so no face badge for anyone.
    badges: deriveBadges({
      faceVerified: false,
      verifiedActivitiesCount: summary?.verifiedActivitiesCount ?? 0,
      impressionTagCounts: summary?.tagCounts,
    }),
    tags: topImpressionTags(summary?.tagCounts ?? {}, 8),
    shared: profileHobbies(rows.filter((r) => r.name), userId, viewerId),
  };
}

export function OtherProfile() {
  const { id } = useParams<{ id: string }>();
  const { user } = useSession();
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const viewerId = user?.id;
  const isMe = Boolean(viewerId && id === viewerId);

  useEffect(() => {
    if (!viewerId || !id) return;
    if (isMe) {
      router.replace("/profile");
      return;
    }
    let active = true;
    loadOther(id, viewerId).then(
      (next) => active && setState(next),
      () => active && setState({ kind: "error" }),
    );
    return () => {
      active = false;
    };
  }, [id, viewerId, isMe, router]);

  if (state.kind === "loading") return <Loading />;
  if (state.kind === "missing") return <ProblemCard title="Profilul nu este disponibil" />;
  if (state.kind === "error") return <ProblemCard title="Nu am putut încărca profilul" />;

  const { profile, level, badges, tags, shared } = state;
  const facts = [
    profile.age ? `${profile.age} ani` : null,
    profile.city,
    SOCIAL_STYLE_LABELS[profile.social_style] ?? null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center gap-4">
        <ProfileHamster userId={profile.id} name={profile.display_name} />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{profile.display_name}</h1>
          {facts.length > 0 && <p className="mt-1 text-stone-600">{facts.join(" · ")}</p>}
          <p className="mt-2 flex items-center gap-2 text-sm text-stone-500">
            <LevelChip level={level} /> nivel de încredere
          </p>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card labelledBy="other-impressions">
          <CardTitle id="other-impressions">Ce spun alții</CardTitle>
          <TagList tags={tags} showCounts={false} empty="Încă nicio impresie." />
        </Card>
        <Card labelledBy="other-hobbies">
          <CardTitle id="other-hobbies">Hobby-uri în comun</CardTitle>
          <Chips items={shared} empty="Niciun hobby în comun deocamdată." />
        </Card>
        <Card labelledBy="other-badges" className="md:col-span-2">
          <CardTitle id="other-badges">Insigne</CardTitle>
          <BadgeGrid badges={badges} empty="Nicio insignă încă." />
        </Card>
      </div>

      <p className="text-xs text-stone-400">
        Pe profilul altcuiva vezi doar nivelul, insignele, impresiile și hobby-urile comune. Obiceiurile și timpul
        petrecut pe telefon rămân private.
      </p>
      <Link href="/feed" className="text-sm font-medium text-emerald-700 underline">
        Înapoi la sugestiile de azi
      </Link>
    </div>
  );
}
