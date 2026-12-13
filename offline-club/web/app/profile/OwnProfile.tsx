"use client";

import { useEffect, useState } from "react";
import { LockIcon, RepeatIcon } from "@/app/_ui/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { authJson } from "@/lib/auth/fetch";
import { useSession } from "@/lib/auth/useSession";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { STATUS_LABELS, loadMyActivities, type ActivityCard } from "@/lib/activities";
import {
  HABIT_CATEGORY_LABELS,
  buildHabitProfile,
  formatDays,
  formatMinutes,
  formatWindow,
  type Habit,
  type ScreenTimeRow,
} from "@/lib/habits";
import { TRUST_LEVEL_LABELS, TRUST_LEVELS, deriveBadges, type Badge, type TrustLevel } from "@/lib/trust";
import {
  MAX_SCORE_WITHOUT_FACE,
  SOCIAL_STYLE_LABELS,
  extraBadges,
  friendIds,
  hourlyTotals,
  phoneMinutesReplaced,
  pickReinvite,
  profileHobbies,
  questionnaireHabits,
  topImpressionTags,
  trustWithoutFace,
  upcomingActivities,
  verifiedMinutes,
  type HobbyRow,
  type OwnTrust,
  type Reinvite,
  type TagCount,
} from "@/lib/profile";
import type { ImpressionSummary } from "@/app/api/impressions/types";
import { Card, CardTitle, Confetti } from "../_ui/ui";
import { primaryButton } from "../_ui/styles";
import { useInApp } from "@/lib/app/useInApp";
import { unpairAndWait } from "@/lib/app/unpair";
import {
  Avatar,
  BadgeGrid,
  Chips,
  LevelChip,
  Loading,
  ProblemCard,
  TagList,
  formatWhen,
  useCountUp,
  usePrefersReducedMotion,
} from "./parts";
import { PointsCard } from "./PointsCard";
import { ProfileHamster } from "../magazin/ProfileHamster";

interface OwnRow {
  id: string;
  display_name: string;
  birth_date: string | null;
  gender: string | null;
  city: string | null;
  social_style: string;
  same_gender_only: boolean;
  created_at: string;
}

interface Friend {
  id: string;
  display_name: string;
  level: TrustLevel;
}

interface Loaded {
  me: OwnRow;
  age: number | null;
  hobbies: string[];
  habits: Habit[];
  grid: number[][] | null;
  minutesWon: number;
  phoneReplaced: number;
  trust: OwnTrust;
  badges: Badge[];
  tags: TagCount[];
  impressionsCount: number;
  friends: Friend[];
  upcoming: ActivityCard[];
  reinvite: Reinvite | null;
}

type State = { kind: "loading" } | { kind: "needs_onboarding" } | { kind: "error" } | ({ kind: "ready" } & Loaded);

const DAY_MS = 24 * 60 * 60 * 1000;
const pad = (n: number) => String(n).padStart(2, "0");
const localDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function ageFrom(birthDate: string | null, now: Date): number | null {
  if (!birthDate) return null;
  const [y, m, d] = birthDate.split("-").map(Number);
  if (!y) return null;
  const hadBirthday = now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
  return now.getFullYear() - y - (hadBirthday ? 0 : 1);
}

const asLevel = (v: string): TrustLevel => ((TRUST_LEVELS as readonly string[]).includes(v) ? (v as TrustLevel) : "new");

/** Screen time can pass PostgREST's 1000-row page, so read it page by page. */
async function loadScreenTime(supabase: SupabaseClient, userId: string, since: string): Promise<ScreenTimeRow[]> {
  const rows: ScreenTimeRow[] = [];
  const page = 1000;
  for (let from = 0; from < 20 * page; from += page) {
    const { data, error } = await supabase
      .from("screen_time_hourly")
      .select("app_package, app_category, day, hour, minutes")
      .eq("user_id", userId)
      .gte("day", since)
      .order("day")
      .order("hour")
      .order("app_package")
      .range(from, from + page - 1);
    if (error) throw error;
    rows.push(...((data ?? []) as ScreenTimeRow[]));
    if (!data || data.length < page) break;
  }
  return rows;
}

async function loadOwnProfile(userId: string): Promise<State> {
  const supabase = getSupabaseBrowserClient();
  const now = new Date();
  const today = localDay(now);

  const [me, screen, answers, summary, hobbies, requests, mine, noShows, late, attended] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, display_name, birth_date, gender, city, social_style, same_gender_only, created_at")
      .eq("id", userId)
      .maybeSingle<OwnRow>(),
    loadScreenTime(supabase, userId, localDay(new Date(now.getTime() - 13 * DAY_MS))),
    supabase.from("onboarding_answers").select("categories, time_windows").eq("user_id", userId).maybeSingle(),
    authJson<ImpressionSummary>(`/api/impressions/summary?userId=${encodeURIComponent(userId)}`).catch(() => null),
    supabase.from("user_hobbies").select("user_id, hobby_id, hobbies(name_ro)").eq("user_id", userId),
    supabase
      .from("friend_requests")
      .select("from_user, to_user, status")
      .eq("status", "accepted")
      .or(`from_user.eq.${userId},to_user.eq.${userId}`),
    loadMyActivities(supabase),
    supabase.from("activity_participants").select("activity_id").eq("user_id", userId).eq("no_show", true),
    supabase.from("activity_withdrawals").select("activity_id").eq("user_id", userId).eq("late", true),
    // Same rule as private.compute_trust: verified, confirmed with a code, not a no-show.
    supabase
      .from("activity_participants")
      .select("activity_id, activities!inner(status)", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("activities.status", "verified")
      .eq("no_show", false)
      .not("confirmed_at", "is", null),
  ]);
  if (me.error) return { kind: "error" };
  if (!me.data) return { kind: "needs_onboarding" };

  const hobbyRows: HobbyRow[] = (hobbies.data ?? []).map((r) => {
    const hobby = r.hobbies as unknown as { name_ro: string } | { name_ro: string }[] | null;
    const name = Array.isArray(hobby) ? hobby[0]?.name_ro : hobby?.name_ro;
    return { user_id: r.user_id as string, hobby_id: r.hobby_id as string, name: name ?? "" };
  });

  const ids = friendIds(requests.data ?? [], userId);
  const friendRows = ids.length
    ? await supabase.from("public_profiles").select("id, display_name, trust_level").in("id", ids)
    : { data: [] as { id: string; display_name: string; trust_level: string }[] };
  const friends: Friend[] = (friendRows.data ?? []).map((f) => ({
    id: f.id as string,
    display_name: f.display_name as string,
    level: asLevel(f.trust_level as string),
  }));

  // "Joi iar?": look for an open activity like the last verified one.
  let reinvite = pickReinvite(mine, [], userId, now);
  if (reinvite) {
    const last = reinvite.last;
    const similar = await supabase
      .from("activity_cards")
      .select("*")
      .in("status", ["open", "confirmed"])
      .gt("starts_at", now.toISOString())
      .eq("i_joined", false)
      .or(
        [last.template_key && `template_key.eq.${last.template_key}`, last.category && `category.eq.${last.category}`]
          .filter(Boolean)
          .join(",") || "id.is.null",
      )
      .order("starts_at")
      .limit(20);
    reinvite = pickReinvite(mine, (similar.data as ActivityCard[] | null) ?? [], userId, now);
  }

  const verifiedCount = attended.error
    ? Math.max(summary?.verifiedActivitiesCount ?? 0, mine.filter((a) => a.status === "verified").length)
    : (attended.count ?? 0);
  const minutesWon = verifiedMinutes(mine);
  const grid = screen.length > 0 ? hourlyTotals(screen, today) : null;

  return {
    kind: "ready",
    me: me.data,
    age: ageFrom(me.data.birth_date, now),
    hobbies: profileHobbies(hobbyRows.filter((r) => r.name), userId, userId),
    habits: buildHabitProfile(screen, questionnaireHabits(answers.data ?? null), today),
    grid,
    minutesWon,
    phoneReplaced: grid ? phoneMinutesReplaced(mine, grid) : 0,
    trust: trustWithoutFace({
      verifiedActivitiesCount: verifiedCount,
      positiveImpressionsCount: summary?.impressionsCount ?? 0,
      accountAgeDays: Math.floor((now.getTime() - Date.parse(me.data.created_at)) / DAY_MS),
      noShowCount: noShows.data?.length ?? 0,
      lateWithdrawalsCount: late.data?.length ?? 0,
    }),
    badges: [
      ...deriveBadges({
        faceVerified: false,
        verifiedActivitiesCount: verifiedCount,
        impressionTagCounts: summary?.tagCounts,
      }),
      ...extraBadges({ friendsCount: friends.length, minutesWon }),
    ],
    tags: topImpressionTags(summary?.tagCounts ?? {}, 8),
    impressionsCount: summary?.impressionsCount ?? 0,
    friends,
    upcoming: upcomingActivities(mine, now),
    reinvite,
  };
}

export function OwnProfile() {
  const { user } = useSession();
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    loadOwnProfile(userId).then(
      (next) => active && setState(next),
      () => active && setState({ kind: "error" }),
    );
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (state.kind === "needs_onboarding") router.replace("/onboarding");
  }, [router, state.kind]);

  if (state.kind === "loading" || state.kind === "needs_onboarding") return <Loading />;
  if (state.kind === "error") return <ProblemCard title="Nu am putut încărca profilul" />;
  return <OwnProfileView {...state} />;
}

function OwnProfileView(props: Loaded) {
  const { me, age, hobbies, habits, grid, trust, badges, tags, impressionsCount, friends, upcoming, reinvite } = props;
  const facts = [age !== null ? `${age} ani` : null, me.city, SOCIAL_STYLE_LABELS[me.social_style] ?? null].filter(Boolean);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-6">
        <header className="flex flex-wrap items-center gap-4">
          <ProfileHamster userId={me.id} name={me.display_name} own />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">Profilul tău</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{me.display_name}</h1>
            {facts.length > 0 && <p className="mt-1 text-stone-600">{facts.join(" · ")}</p>}
          </div>
          <Link
            href="/onboarding"
            className="rounded-full border border-stone-200 bg-white/80 px-4 py-2 text-sm font-semibold text-stone-800 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
          >
            Editează profilul
          </Link>
        </header>

        {reinvite && <ReinviteCard reinvite={reinvite} />}

        <HabitsCard habits={habits} grid={grid} />

        <Card labelledBy="upcoming-title">
          <CardTitle id="upcoming-title" aside={<Link href="/activity" className="text-xs font-medium text-emerald-700 underline">toate</Link>}>
            Activitățile care urmează
          </CardTitle>
          {upcoming.length === 0 ? (
            <p className="text-sm text-stone-500">
              Nicio activitate deocamdată.{" "}
              <Link href="/feed" className="font-medium text-emerald-700 underline">
                Vezi sugestiile de azi
              </Link>
            </p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {upcoming.slice(0, 6).map((a, i) => (
                <li key={a.id} className="oc-fade-up" style={{ animationDelay: `${i * 60}ms` }}>
                  <Link
                    href={`/activity/${a.id}`}
                    className="oc-lift flex h-full flex-col gap-1 rounded-xl border border-stone-100 bg-white p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700"
                  >
                    <span className="font-semibold">{a.title}</span>
                    <span className="text-sm capitalize text-stone-600">{formatWhen(a.starts_at)}</span>
                    {a.place_name && <span className="text-sm text-stone-500">{a.place_name}</span>}
                    <span className="mt-1 flex items-center gap-2 text-xs">
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${a.status === "confirmed" ? "bg-green-50 text-green-800" : "bg-amber-50 text-amber-800"}`}
                      >
                        {STATUS_LABELS[a.status]}
                      </span>
                      <span className="tabular-nums text-stone-500">
                        {a.joined_count}/{a.max_participants} locuri ocupate
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card labelledBy="impressions-title">
            <CardTitle id="impressions-title" aside={<span className="text-xs tabular-nums text-stone-400">{impressionsCount} primite</span>}>
              Impresii primite
            </CardTitle>
            <TagList tags={tags} showCounts empty="Încă nicio impresie. Apar după prima activitate verificată." />
          </Card>
          <Card labelledBy="hobbies-title">
            <CardTitle id="hobbies-title">Hobby-urile tale</CardTitle>
            <Chips items={hobbies} empty="Nu ți-ai ales încă hobby-uri." />
          </Card>
        </div>
      </div>

      <aside className="flex flex-col gap-6" aria-label="Rezumat">
        <TimeWonCard minutes={props.minutesWon} phoneReplaced={props.phoneReplaced} />
        <PointsCard />
        <TrustCard trust={trust} />
        <Card labelledBy="badges-title">
          <CardTitle id="badges-title">Insigne</CardTitle>
          <BadgeGrid badges={badges} empty="Prima insignă vine după prima activitate verificată." />
        </Card>
        <Card labelledBy="friends-title">
          <CardTitle id="friends-title">Prieteni</CardTitle>
          {friends.length === 0 ? (
            <p className="text-sm text-stone-500">Îi poți adăuga doar după o activitate verificată împreună.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {friends.map((f) => (
                <li key={f.id}>
                  <Link
                    href={`/profile/${f.id}`}
                    className="flex items-center gap-3 rounded-xl p-1.5 transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-green-700"
                  >
                    <Avatar id={f.id} name={f.display_name} size="sm" />
                    <span className="flex-1 text-sm font-medium">{f.display_name}</span>
                    <LevelChip level={f.level} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <SettingsCard me={me} />
      </aside>
    </div>
  );
}

function TimeWonCard({ minutes, phoneReplaced }: { minutes: number; phoneReplaced: number }) {
  const shown = useCountUp(minutes);
  const reduced = usePrefersReducedMotion();
  return (
    <Card className="oc-gradient relative overflow-visible border-0 bg-gradient-to-br from-green-600 via-emerald-700 to-teal-800 text-white shadow-lg shadow-green-900/20">
      {minutes > 0 && !reduced && <Confetti pieces={22} />}
      <p className="text-sm text-white/80">Timp câștigat offline</p>
      <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums" aria-hidden>
        {formatMinutes(Math.round(shown))}
      </p>
      <p className="sr-only">{formatMinutes(minutes)}</p>
      <p className="mt-1 text-sm text-white/85">
        {minutes === 0
          ? "Se adună din activitățile verificate cu codul de 4 cifre."
          : phoneReplaced > 0
            ? `la activități verificate, în loc de ${formatMinutes(phoneReplaced)} pe telefon`
            : "la activități verificate, cu oameni reali"}
      </p>
    </Card>
  );
}

function TrustCard({ trust }: { trust: OwnTrust }) {
  const shown = useCountUp(trust.score, 900);
  const atCap = trust.score >= MAX_SCORE_WITHOUT_FACE;
  return (
    <Card labelledBy="trust-title">
      <CardTitle id="trust-title" aside={<LevelChip level={trust.level} />}>
        Încredere
      </CardTitle>
      <div
        className="h-2.5 rounded-full bg-stone-100"
        role="meter"
        aria-label="Scorul tău de încredere"
        aria-valuemin={0}
        aria-valuemax={MAX_SCORE_WITHOUT_FACE}
        aria-valuenow={trust.score}
      >
        <div
          className="h-2.5 rounded-full bg-gradient-to-r from-green-600 to-emerald-400"
          style={{ width: `${Math.min(100, (shown / MAX_SCORE_WITHOUT_FACE) * 100)}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-stone-500">
        <span className="font-semibold tabular-nums text-stone-700">{trust.score}</span> puncte.{" "}
        {trust.nextLevel && !atCap
          ? `Încă ${trust.pointsToNext} până la „${TRUST_LEVEL_LABELS[trust.nextLevel]}”.`
          : "Ai atins maximul de acum."}{" "}
        Ceilalți văd doar nivelul, nu cifra.
      </p>
      {trust.items.length > 0 && (
        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          {trust.items.map((i) => (
            <li key={i.key} className="flex justify-between gap-2">
              <span>{i.label}</span>
              <span className={`font-mono tabular-nums ${i.points < 0 ? "text-red-700" : "text-green-800"}`}>
                {i.points > 0 ? `+${i.points}` : `−${Math.abs(i.points)}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-stone-400">
        +5 pe activitate verificată (max. 30), +3 pe impresie (max. 20), +10 după 30 de zile. Retragere târzie −5,
        absență −15.
      </p>
    </Card>
  );
}

const DAY_SHORT = ["Lun", "Mar", "Mie", "Joi", "Vin", "Sâm", "Dum"];

function HabitsCard({ habits, grid }: { habits: Habit[]; grid: number[][] | null }) {
  const inApp = useInApp();
  const max = grid ? Math.max(1, ...grid.flat()) : 1;
  return (
    <Card labelledBy="habits-title">
      <CardTitle id="habits-title" aside={<span className="text-xs text-stone-400"><LockIcon /> văzute doar de tine</span>}>
        Obiceiurile tale
      </CardTitle>
      {habits.length === 0 ? (
        <p className="text-sm text-stone-500">
          Încă nu știm când stai pe telefon.{" "}
          {inApp ? (
            "Completează chestionarul din profil."
          ) : (
            <>
              <Link href="/conectare" className="font-medium text-emerald-700 underline">
                Get the app
              </Link>{" "}
              sau completează chestionarul din profil.
            </>
          )}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-3">
          {habits.map((h, i) => (
            <li
              key={`${h.category}-${h.fromHour}`}
              className="oc-pop flex flex-col gap-1 rounded-xl bg-gradient-to-br from-stone-50 to-emerald-50/60 p-4"
              style={{ animationDelay: `${i * 90}ms` }}
            >
              <span className="text-lg font-semibold">{HABIT_CATEGORY_LABELS[h.category]}</span>
              <span className="text-sm">
                {formatDays(h.days)}, {formatWindow(h)}
              </span>
              {h.avgMinutes > 0 && <span className="text-sm text-stone-500">în medie {formatMinutes(h.avgMinutes)}</span>}
              <span
                className={`mt-1 w-fit rounded-full px-2 py-0.5 text-[11px] font-medium ${h.source === "phone" ? "bg-green-100 text-green-800" : "bg-violet-100 text-violet-800"}`}
              >
                {h.source === "phone" ? "din telefon" : "din chestionar"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {grid && (
        <div className="mt-5">
          <p className="mb-2 text-xs text-stone-500">Când stai pe telefon (media ultimelor 14 zile)</p>
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-[3px] text-[10px] text-stone-400">
              <caption className="sr-only">Minute pe telefon, pe zile și ore</caption>
              <thead>
                <tr>
                  <th scope="col" />
                  {Array.from({ length: 24 }, (_, h) => (
                    <th key={h} scope="col" className="font-normal">
                      {h % 3 === 0 ? h : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {grid.map((row, d) => (
                  <tr key={d}>
                    <th scope="row" className="pr-2 text-right font-normal">
                      {DAY_SHORT[d]}
                    </th>
                    {row.map((m, h) => (
                      <td
                        key={h}
                        title={`${DAY_SHORT[d]}, ${h}:00 · ${Math.round(m)} min`}
                        className="oc-pop h-5 min-w-4 rounded-[3px]"
                        style={{
                          animationDelay: `${(d * 24 + h) * 3}ms`,
                          backgroundColor: m < 0.5 ? "#f5f5f4" : `rgba(21, 128, 61, ${0.12 + (m / max) * 0.88})`,
                        }}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  );
}

function ReinviteCard({ reinvite }: { reinvite: Reinvite }) {
  const { title, last, companions, next } = reinvite;
  const names = companions.map((c) => c.display_name);
  const withWho = names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} și ${names[names.length - 1]}`;
  return (
    <Card className="oc-pop relative overflow-hidden border-amber-100 bg-gradient-to-br from-amber-50 via-white to-emerald-50">
      <div className="flex flex-wrap items-center gap-4">
        <span className="oc-bob text-4xl" aria-hidden>
          <RepeatIcon />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
          <p className="text-sm text-stone-600">
            Ultima dată: {last.title}
            {withWho && <>, cu {withWho}</>}. A fost verificată, deci a contat.
          </p>
          {next ? (
            <p className="mt-1 text-sm">
              Următoarea: <span className="font-semibold">{next.title}</span>,{" "}
              <span className="capitalize">{formatWhen(next.starts_at)}</span>
              {next.place_name && <> · {next.place_name}</>}
            </p>
          ) : (
            <p className="mt-1 text-sm text-stone-500">Când apare din nou ceva asemănător, îl găsești în sugestiile de azi.</p>
          )}
        </div>
        <Link href={next ? `/activity/${next.id}` : "/feed"} className={`${primaryButton} w-auto sm:w-auto`}>
          {next ? "Vreau din nou" : "Vezi sugestiile"}
        </Link>
      </div>
    </Card>
  );
}

function SettingsCard({ me }: { me: OwnRow }) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [checked, setChecked] = useState(me.same_gender_only);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canUse = me.gender === "M" || me.gender === "F";

  async function toggle() {
    if (!canUse || saving) return;
    const next = !checked;
    setChecked(next);
    setSaving(true);
    setError(null);
    const { error: err } = await getSupabaseBrowserClient()
      .from("profiles")
      .update({ same_gender_only: next })
      .eq("id", me.id);
    setSaving(false);
    if (err) {
      setChecked(!next);
      setError("Nu am putut salva. Încearcă din nou.");
    }
  }

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    const failed = () => {
      setLoggingOut(false);
      setLogoutError("Nu am putut ieși din cont. Încearcă din nou.");
    };
    try {
      await unpairAndWait();
      const { error: err } = await getSupabaseBrowserClient().auth.signOut();
      if (err) {
        console.error("profile: signOut failed", err);
        failed();
        return;
      }
      router.replace("/login");
    } catch (err) {
      console.error("profile: signOut failed", err);
      failed();
    }
  }

  return (
    <Card labelledBy="settings-title">
      <CardTitle id="settings-title">Setări</CardTitle>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col">
          <span id="same-gender-label" className="text-sm font-medium">
            Doar același gen
          </span>
          <span id="same-gender-hint" className="text-xs text-stone-500">
            {canUse
              ? "Îți propunem doar activități cu oameni de același gen."
              : "Disponibil doar dacă ai ales genul M sau F în profil."}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby="same-gender-label"
          aria-describedby="same-gender-hint"
          disabled={!canUse || saving}
          onClick={toggle}
          className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:cursor-not-allowed disabled:opacity-50 ${checked ? "bg-green-700" : "bg-stone-300"}`}
        >
          <span
            className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`}
          />
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-700">
          {error}
        </p>
      )}
      <div className="mt-5 border-t border-stone-200 pt-4">
        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-2 border-red-700 bg-white px-6 py-3 text-base font-bold text-red-700 transition hover:bg-red-50 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 sm:w-auto"
        >
          {loggingOut ? "Se iese…" : "Logout"}
        </button>
        {logoutError && (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {logoutError}
          </p>
        )}
      </div>
    </Card>
  );
}
