import { describe, expect, it } from "vitest";
import type { ActivityCard } from "@/lib/activities";
import {
  MAX_SCORE_WITHOUT_FACE,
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
} from "./index";

/** Local-time ISO string, so the tests don't depend on the machine's time zone. */
const local = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min).toISOString();

function card(over: Partial<ActivityCard>): ActivityCard {
  return {
    id: "a1",
    title: "Seară de board games",
    template_key: "board-games-night",
    category: "games",
    format: "group",
    status: "open",
    starts_at: local(2026, 12, 17, 18, 30),
    duration_minutes: 120,
    cancel_deadline: local(2026, 12, 17, 15, 30),
    min_participants: 3,
    max_participants: 6,
    women_only: false,
    place_id: null,
    place_name: "Joben Bistro",
    place_kind: "cafe",
    place_neighborhood: "Centru",
    place_address: null,
    place_lat: null,
    place_lng: null,
    place_is_partner: true,
    joined_count: 2,
    i_joined: false,
    participants: [],
    ...over,
  };
}

describe("trustWithoutFace", () => {
  it("never gives points for face verification", () => {
    const t = trustWithoutFace({ verifiedActivitiesCount: 0, positiveImpressionsCount: 0, accountAgeDays: 0 });
    expect(t.score).toBe(0);
    expect(t.level).toBe("new");
    expect(t.items).toEqual([]);
  });

  it("adds activities, impressions and account age, capped as in the spec", () => {
    const t = trustWithoutFace({ verifiedActivitiesCount: 3, positiveImpressionsCount: 2, accountAgeDays: 45 });
    expect(t.score).toBe(15 + 6 + 10);
    expect(t.level).toBe("verified");
    expect(t.nextLevel).toBe("trusted");
    expect(t.pointsToNext).toBe(35 - 31);
  });

  it("reaches at most 60 without face verification", () => {
    const t = trustWithoutFace({ verifiedActivitiesCount: 50, positiveImpressionsCount: 50, accountAgeDays: 400 });
    expect(t.score).toBe(MAX_SCORE_WITHOUT_FACE);
    expect(t.level).toBe("core");
    expect(t.items.some((i) => i.key === "faceVerified")).toBe(false);
  });

  it("subtracts no-shows (-15), late withdrawals (-5) and confirmed reports (-25), never below 0", () => {
    const t = trustWithoutFace({ verifiedActivitiesCount: 4, noShowCount: 1, lateWithdrawalsCount: 1 });
    expect(t.score).toBe(20 - 15 - 5);
    expect(t.items.find((i) => i.key === "lateWithdrawals")?.points).toBe(-5);
    const reported = trustWithoutFace({ verifiedActivitiesCount: 6, positiveImpressionsCount: 7, confirmedReportsCount: 1 });
    expect(reported.score).toBe(30 + 20 - 25);
    expect(reported.items.find((i) => i.key === "confirmedReports")?.points).toBe(-25);
    expect(trustWithoutFace({ verifiedActivitiesCount: 6, confirmedReportsCount: 1 }).score).toBe(5);
    expect(trustWithoutFace({ noShowCount: 3 }).score).toBe(0);
  });
});

describe("time won", () => {
  const acts = [
    card({ id: "v1", status: "verified", duration_minutes: 90, starts_at: local(2026, 12, 7, 18) }), // Monday
    card({ id: "v2", status: "verified", duration_minutes: 60, starts_at: local(2026, 12, 8, 20, 30) }), // Tuesday
    card({ id: "o1", status: "confirmed", duration_minutes: 120 }),
    card({ id: "c1", status: "cancelled", duration_minutes: 120 }),
  ];

  it("sums the duration of verified activities only", () => {
    expect(verifiedMinutes(acts)).toBe(150);
    expect(verifiedMinutes([])).toBe(0);
  });

  it("estimates the phone minutes the activities replaced from the hourly averages", () => {
    const grid = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
    grid[0][18] = 40; // Monday 18:00
    grid[0][19] = 20; // Monday 19:00 (half of it is covered)
    grid[1][20] = 30; // Tuesday 20:00 (half covered)
    grid[1][21] = 50; // Tuesday 21:00 (half covered)
    expect(phoneMinutesReplaced(acts, grid)).toBe(40 + 10 + 15 + 25);
  });

  it("is 0 without phone data", () => {
    const empty = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
    expect(phoneMinutesReplaced(acts, empty)).toBe(0);
  });

  it("sums every category into one weekday x hour grid", () => {
    const rows = [
      { app_package: "com.google.android.gm", app_category: "productivity", day: "2026-11-30", hour: 9, minutes: 10 },
      { app_package: "com.zhiliaoapp.musically", day: "2026-12-07", hour: 22, minutes: 28 },
      { app_package: "com.roblox.client", app_category: "game", day: "2026-12-07", hour: 22, minutes: 14 },
      { app_package: "com.google.android.gm", app_category: "productivity", day: "2026-12-07", hour: 9, minutes: 30 },
    ];
    const grid = hourlyTotals(rows, "2026-12-12");
    // Data spans two Mondays (2026-11-30 and 2026-12-07), so the Monday average halves.
    expect(grid[0][22]).toBe(21);
    expect(grid[0][9]).toBe(0);
  });
});

describe("questionnaireHabits", () => {
  it("maps onboarding windows to habits (days 1 = Monday -> 0)", () => {
    const habits = questionnaireHabits({
      categories: ["games", "music"],
      time_windows: [{ category: "games", from_hour: 18, to_hour: 20, days: [1, 2, 3, 4] }],
    });
    expect(habits).toEqual([{ category: "games", fromHour: 18, toHour: 20, days: [0, 1, 2, 3] }]);
  });

  it("uses every day when days are missing and skips bad windows", () => {
    const habits = questionnaireHabits({
      categories: [],
      time_windows: [
        { category: "streaming", from_hour: 21, to_hour: 23 },
        { category: "cooking", from_hour: 10, to_hour: 12 },
        { category: "music", from_hour: 20, to_hour: 18 },
        "nonsense",
      ],
    });
    expect(habits).toEqual([{ category: "streaming", fromHour: 21, toHour: 23, days: [0, 1, 2, 3, 4, 5, 6] }]);
  });

  it("accepts overnight windows like 22–02 and 22–00", () => {
    const habits = questionnaireHabits({
      categories: ["short-video", "games"],
      time_windows: [
        { category: "short-video", from_hour: 22, to_hour: 2, days: [1, 2, 3, 4] },
        { category: "games", from_hour: 22, to_hour: 0, days: [5, 6] },
      ],
    });
    expect(habits).toEqual([
      { category: "short-video", fromHour: 22, toHour: 26, days: [0, 1, 2, 3] },
      { category: "games", fromHour: 22, toHour: 24, days: [4, 5] },
    ]);
  });

  it("is empty without answers", () => {
    expect(questionnaireHabits(null)).toEqual([]);
    expect(questionnaireHabits({ categories: ["games"], time_windows: null })).toEqual([]);
  });
});

describe("upcoming activities and the re-invite card", () => {
  const now = new Date(local(2026, 12, 12, 12));
  const viewer = { id: "me", display_name: "Eu", trust_level: "new" as const };
  const bogdan = { id: "bogdan", display_name: "Bogdan", trust_level: "verified" as const };

  it("lists open/confirmed activities that haven't started, soonest first", () => {
    const list = upcomingActivities(
      [
        card({ id: "late", status: "open", starts_at: local(2026, 12, 15, 19) }),
        card({ id: "soon", status: "confirmed", starts_at: local(2026, 12, 13, 18) }),
        card({ id: "past", status: "confirmed", starts_at: local(2026, 12, 11, 18) }),
        card({ id: "gone", status: "cancelled", starts_at: local(2026, 12, 14, 18) }),
      ],
      now,
    );
    expect(list.map((a) => a.id)).toEqual(["soon", "late"]);
  });

  it("re-invites to the latest verified activity, named after its weekday", () => {
    const last = card({
      id: "v",
      status: "verified",
      starts_at: local(2026, 12, 10, 18), // Thursday
      participants: [viewer, bogdan],
    });
    const older = card({ id: "old", status: "verified", starts_at: local(2026, 12, 3, 18), participants: [viewer, bogdan] });
    const next = card({ id: "n", starts_at: local(2026, 12, 17, 18, 30) });
    const r = pickReinvite([older, last], [next, card({ id: "full", joined_count: 6, starts_at: local(2026, 12, 14, 18) })], "me", now);
    expect(r?.title).toBe("Joi iar?");
    expect(r?.last.id).toBe("v");
    expect(r?.companions.map((p) => p.id)).toEqual(["bogdan"]);
    expect(r?.next?.id).toBe("n");
  });

  it("falls back to the same category, and to no suggestion", () => {
    const last = card({ id: "v", status: "verified", starts_at: local(2026, 12, 10, 18), participants: [viewer, bogdan] });
    const sameCategory = card({ id: "chess", template_key: "chess-cafe", category: "games", starts_at: local(2026, 12, 13, 18) });
    expect(pickReinvite([last], [sameCategory], "me", now)?.next?.id).toBe("chess");
    expect(pickReinvite([last], [], "me", now)?.next).toBeNull();
  });

  it("does nothing without a recent verified activity with someone else", () => {
    expect(pickReinvite([card({ status: "confirmed" })], [], "me", now)).toBeNull();
    const alone = card({ status: "verified", starts_at: local(2026, 12, 10, 18), participants: [viewer] });
    expect(pickReinvite([alone], [], "me", now)).toBeNull();
    const old = card({ status: "verified", starts_at: local(2026, 11, 1, 18), participants: [viewer, bogdan] });
    expect(pickReinvite([old], [], "me", now)).toBeNull();
  });
});

describe("friends and extra badges", () => {
  it("returns the other side of every accepted request, once", () => {
    const rows = [
      { from_user: "me", to_user: "a", status: "accepted" },
      { from_user: "b", to_user: "me", status: "accepted" },
      { from_user: "c", to_user: "me", status: "pending" },
      { from_user: "a", to_user: "me", status: "accepted" },
    ];
    expect(friendIds(rows, "me")).toEqual(["a", "b"]);
  });

  it("adds the first-friend and 5-hours badges", () => {
    expect(extraBadges({ friendsCount: 0, minutesWon: 0 })).toEqual([]);
    expect(extraBadges({ friendsCount: 1, minutesWon: 300 }).map((b) => b.key)).toEqual(["first_friend", "hours_5"]);
  });
});

describe("display helpers", () => {
  it("sorts impression tags by count, then by tag order, skipping zeros", () => {
    const tags = topImpressionTags({ funny: 2, punctual: 2, friendly: 5, organized: 0 });
    expect(tags.map((t) => [t.key, t.count])).toEqual([
      ["friendly", 5],
      ["punctual", 2],
      ["funny", 2],
    ]);
    expect(topImpressionTags({ funny: 1, punctual: 1, friendly: 1 }, 2)).toHaveLength(2);
  });

  const rows: HobbyRow[] = [
    { user_id: "ana", hobby_id: "h1", name: "Șah" },
    { user_id: "ana", hobby_id: "h2", name: "Alergare" },
    { user_id: "bogdan", hobby_id: "h1", name: "Șah" },
    { user_id: "bogdan", hobby_id: "h4", name: "Gătit" },
  ];

  it("shows only shared hobbies on someone else's profile", () => {
    expect(profileHobbies(rows, "bogdan", "ana")).toEqual(["Șah"]);
    expect(profileHobbies(rows, "ana", "ana")).toEqual(["Alergare", "Șah"]);
    expect(profileHobbies(rows, "bogdan", "cristi")).toEqual([]);
  });
});
