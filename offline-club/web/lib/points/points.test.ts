import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  REWARDS,
  dayKey,
  daysWord,
  describeEvent,
  isMilestone,
  nextMilestone,
  roPlural,
  streakBonus,
  streakTrail,
  formatDay,
  formatWeek,
  isoWeek,
  metUpPerson,
  parseDay,
  streakDays,
  streakLengths,
  streakWeeks,
  summarizePoints,
  weekStart,
  type PointEvent,
} from ".";

let seq = 0;
const ev = (over: Partial<PointEvent> = {}): PointEvent => ({
  id: `e${++seq}`,
  reason: "verified_activity",
  amount: 30,
  ref: "a1",
  activity_id: "a1",
  created_at: "2026-12-10T19:00:00Z",
  ...over,
});

describe("REWARDS", () => {
  it("has the lowered values from OC75 (and the migration)", () => {
    expect(REWARDS.verified_activity.points).toBe(20);
    expect(REWARDS.first_meeting.points).toBe(5);
    expect(REWARDS.impression_received.points).toBe(5);
    expect(REWARDS.offline_week.points).toBe(10);
    expect(REWARDS.screen_time_drop.points).toBe(10);
  });

  it("pays about 50 for a first outing of the week with 3 new people (it was 100)", () => {
    const total =
      REWARDS.verified_activity.points +
      REWARDS.offline_week.points +
      3 * (REWARDS.first_meeting.points + REWARDS.met_up.points) +
      REWARDS.streak_day.points;
    expect(total).toBe(53);
  });

  it("matches the amounts the migrations award", () => {
    const sql = (file: string) =>
      readFileSync(new URL(`../../../supabase/migrations/${file}`, import.meta.url), "utf8");
    // 0027 replaces every function that pays, so it holds all the current amounts.
    const oc75 = sql("20261212000027_meetups_streak.sql");
    for (const reason of ["verified_activity", "first_meeting", "impression_received", "offline_week", "screen_time_drop", "met_up"] as const) {
      expect(oc75, reason).toMatch(new RegExp(`'${reason}', ${REWARDS[reason].points}\\b`));
    }
    expect(oc75).toMatch(
      new RegExp(`'streak_day', least\\(${REWARDS.streak_day.points} \\* [\\w.]+\\([^)]*\\), ${REWARDS.streak_day.upTo}\\)`),
    );
    expect(sql("20261212000028_challenge_points.sql")).toMatch(
      new RegExp(`'challenge_won', ${REWARDS.challenge_won.points}\\b`),
    );
  });

  it("allows the new reasons in the database", () => {
    // The latest migration that rewrites point_events_reason_check.
    const sql = readFileSync(
      new URL("../../../supabase/migrations/20261212000028_challenge_points.sql", import.meta.url),
      "utf8",
    );
    const check = /add constraint point_events_reason_check\s+check \(reason in \(([^)]*)\)\)/.exec(sql)?.[1] ?? "";
    for (const reason of Object.keys(REWARDS)) expect(check, reason).toContain(`'${reason}'`);
    expect(check).toContain("'shop_purchase'");
  });

  it("pays nothing for opening the app", () => {
    expect(Object.keys(REWARDS)).not.toContain("app_open");
    expect(Object.keys(REWARDS)).toHaveLength(8);
  });

  it("pays more for meeting up with people and for days in a row", () => {
    expect(REWARDS.met_up.points).toBe(2);
    expect(REWARDS.streak_day.points).toBe(2);
    expect(REWARDS.streak_day.upTo).toBe(10);
  });
});

describe("day keys", () => {
  it("formats a local day like the database (YYYY-MM-DD)", () => {
    expect(dayKey(new Date(2026, 11, 13, 23, 59))).toBe("2026-12-13");
    expect(dayKey(new Date(2027, 0, 1))).toBe("2027-01-01");
  });

  it("parses only real days", () => {
    const d = parseDay("2026-12-13");
    expect(d && [d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 11, 13]);
    expect(parseDay("2026-02-30")).toBeNull();
    expect(parseDay("2026-W50")).toBeNull();
    expect(parseDay("junk")).toBeNull();
  });

  it("formats a day in Romanian", () => {
    expect(formatDay("2026-12-13")).toBe("13 dec.");
    expect(formatDay("2026-05-01")).toBe("1 mai");
    expect(formatDay("junk")).toBe("junk");
  });
});

describe("streakDays", () => {
  const today = new Date(2026, 11, 13, 18, 30); // Sunday

  it("counts consecutive days up to today", () => {
    expect(streakDays(["2026-12-13", "2026-12-12", "2026-12-11", "2026-12-09"], today)).toBe(3);
  });

  it("keeps yesterday's streak alive until today is over", () => {
    expect(streakDays(["2026-12-12", "2026-12-11"], today)).toBe(2);
  });

  it("is 0 when the last outing was two days ago or never", () => {
    expect(streakDays(["2026-12-11", "2026-12-10"], today)).toBe(0);
    expect(streakDays([], today)).toBe(0);
  });

  it("crosses months and years", () => {
    expect(streakDays(["2027-01-01", "2026-12-31", "2026-12-30"], new Date(2027, 0, 1))).toBe(3);
    expect(streakDays(["2026-03-01", "2026-02-28"], new Date(2026, 2, 1))).toBe(2);
  });

  it("ignores duplicates and junk refs", () => {
    expect(streakDays(["2026-12-13", "2026-12-13", "junk", "2026-12-12"], today)).toBe(2);
  });
});

describe("streakLengths", () => {
  it("gives each day the length of the run it closes", () => {
    expect(streakLengths(["2026-12-13", "2026-12-09", "2026-12-11", "2026-12-12", "2026-12-08"])).toEqual({
      "2026-12-08": 1,
      "2026-12-09": 2,
      "2026-12-11": 1,
      "2026-12-12": 2,
      "2026-12-13": 3,
    });
  });

  it("is empty with no days", () => {
    expect(streakLengths([])).toEqual({});
  });
});

describe("streakBonus", () => {
  it("pays like streak_day in the migration: +2 a day in a row, at most +10", () => {
    expect([1, 2, 3, 4, 5, 6, 40].map(streakBonus)).toEqual([2, 4, 6, 8, 10, 10, 10]);
    expect(streakBonus(0)).toBe(2);
  });
});

describe("streak milestones", () => {
  it("finds the next goal and the days left to it", () => {
    expect(nextMilestone(0)).toEqual({ target: 3, left: 3 });
    expect(nextMilestone(2)).toEqual({ target: 3, left: 1 });
    expect(nextMilestone(3)).toEqual({ target: 7, left: 4 });
    expect(nextMilestone(13)).toEqual({ target: 14, left: 1 });
    expect(nextMilestone(60)).toEqual({ target: 100, left: 40 });
    expect(nextMilestone(100)).toEqual({ target: 200, left: 100 });
    expect(nextMilestone(250)).toEqual({ target: 300, left: 50 });
  });

  it("knows when the streak is exactly on a goal", () => {
    expect([3, 7, 14, 30, 50, 100, 200].every(isMilestone)).toBe(true);
    expect([0, 1, 2, 4, 8, 99, 150].some(isMilestone)).toBe(false);
  });
});

describe("streakTrail", () => {
  it("shows the last 7 days, oldest first, with the chain between days in a row", () => {
    const trail = streakTrail(["2026-12-13", "2026-12-12", "2026-12-10", "2026-12-06"], new Date(2026, 11, 13, 20));
    expect(trail.map((d) => d.key)).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
    expect(trail.map((d) => d.weekday)).toEqual(["L", "Ma", "Mi", "J", "V", "S", "D"]);
    expect(trail.map((d) => d.out)).toEqual([false, false, false, true, false, true, true]);
    expect(trail.map((d) => d.joined)).toEqual([false, false, false, false, false, false, true]);
    expect(trail.filter((d) => d.isToday).map((d) => d.key)).toEqual(["2026-12-13"]);
  });

  it("joins the first day to an outing just before the trail", () => {
    const trail = streakTrail(["2026-12-07", "2026-12-06"], new Date(2026, 11, 13));
    expect(trail[0]).toMatchObject({ key: "2026-12-07", out: true, joined: true });
  });
});

describe("roPlural", () => {
  it("adds 'de' from 20 on, but not for 101-119", () => {
    expect(roPlural(1, "întâlnire", "întâlniri")).toBe("întâlnire");
    expect(roPlural(3, "întâlnire", "întâlniri")).toBe("întâlniri");
    expect(roPlural(25, "întâlnire", "întâlniri")).toBe("de întâlniri");
    expect(roPlural(112, "întâlnire", "întâlniri")).toBe("întâlniri");
  });
});

describe("daysWord", () => {
  it("says zi, zile or de zile", () => {
    expect(daysWord(1)).toBe("zi");
    expect([0, 2, 5, 19, 101, 119].map(daysWord)).toEqual(["zile", "zile", "zile", "zile", "zile", "zile"]);
    expect([20, 21, 45, 100, 120, 200].map(daysWord)).toEqual(Array(6).fill("de zile"));
  });
});

describe("isoWeek", () => {
  it("formats like Postgres to_char(day, 'IYYY-\"W\"IW')", () => {
    expect(isoWeek(new Date(2026, 11, 12))).toBe("2026-W50");
    expect(isoWeek(new Date(2026, 0, 5))).toBe("2026-W02");
  });

  it("handles year ends", () => {
    expect(isoWeek(new Date(2026, 11, 28))).toBe("2026-W53");
    expect(isoWeek(new Date(2027, 0, 3))).toBe("2026-W53");
    expect(isoWeek(new Date(2027, 0, 4))).toBe("2027-W01");
    expect(isoWeek(new Date(2025, 11, 29))).toBe("2026-W01");
  });
});

describe("weekStart and formatWeek", () => {
  it("finds the Monday of an ISO week", () => {
    const monday = weekStart("2026-W50");
    expect(monday && [monday.getFullYear(), monday.getMonth(), monday.getDate()]).toEqual([2026, 11, 7]);
    expect(weekStart("2026-W01")?.getDate()).toBe(29);
    expect(weekStart("not a week")).toBeNull();
  });

  it("formats the week in Romanian", () => {
    expect(formatWeek("2026-W50")).toBe("7–13 dec.");
    expect(formatWeek("2026-W53")).toBe("28 dec. – 3 ian.");
    expect(formatWeek("2026-W19")).toBe("4–10 mai");
    expect(formatWeek("junk")).toBe("junk");
  });

  it("round-trips with isoWeek", () => {
    for (const ref of ["2026-W01", "2026-W27", "2026-W53", "2027-W01"]) {
      expect(isoWeek(weekStart(ref)!)).toBe(ref);
    }
  });
});

describe("streakWeeks", () => {
  const today = new Date(2026, 11, 12); // Saturday, 2026-W50

  it("counts consecutive weeks up to this week", () => {
    expect(streakWeeks(["2026-W50", "2026-W49", "2026-W48", "2026-W46"], today)).toBe(3);
  });

  it("keeps last week's streak alive until this week is over", () => {
    expect(streakWeeks(["2026-W49", "2026-W48"], today)).toBe(2);
  });

  it("is 0 when the last outing was two weeks ago or never", () => {
    expect(streakWeeks(["2026-W48"], today)).toBe(0);
    expect(streakWeeks([], today)).toBe(0);
  });

  it("crosses the year end", () => {
    expect(streakWeeks(["2027-W01", "2026-W53", "2026-W52"], new Date(2027, 0, 6))).toBe(3);
  });
});

describe("summarizePoints", () => {
  it("adds up the balance, counts per reason and the streak", () => {
    const s = summarizePoints(
      [
        ev(),
        ev({ reason: "offline_week", amount: 20, ref: "2026-W50" }),
        ev({ reason: "offline_week", amount: 20, ref: "2026-W49" }),
        ev({ reason: "first_meeting", amount: 10, ref: "u2" }),
        ev({ reason: "first_meeting", amount: 10, ref: "u3" }),
        ev({ reason: "screen_time_drop", amount: 15, ref: "2026-W49", activity_id: null }),
      ],
      new Date(2026, 11, 12),
    );
    expect(s.balance).toBe(105);
    expect(s.earned).toBe(105);
    expect(s.byReason.first_meeting).toEqual({ count: 2, points: 20 });
    expect(s.byReason.impression_received).toEqual({ count: 0, points: 0 });
    expect(s.streakWeeks).toBe(2);
    expect(s.peopleMet).toBe(2);
  });

  it("takes purchases off the balance but not off what was earned", () => {
    const s = summarizePoints(
      [ev(), ev({ reason: "shop_purchase", amount: -25, ref: "neck-scarf", activity_id: null })],
      new Date(2026, 11, 12),
    );
    expect(s).toMatchObject({ balance: 5, earned: 30, spent: 25 });
  });

  it("is all zeros with no events", () => {
    const s = summarizePoints([], new Date(2026, 11, 12));
    expect(s.balance).toBe(0);
    expect(s.streakWeeks).toBe(0);
    expect(s).toMatchObject({ streakDays: 0, bestStreakDays: 0, outingToday: false, meetups: 0 });
  });

  it("counts meetups and the streak of days, with the record", () => {
    const day = (ref: string, amount: number) => ev({ reason: "streak_day", amount, ref });
    const s = summarizePoints(
      [
        ev({ reason: "met_up", amount: 2, ref: "a1:u2" }),
        ev({ reason: "met_up", amount: 2, ref: "a1:u3" }),
        ev({ reason: "met_up", amount: 2, ref: "a2:u2" }),
        ev({ reason: "first_meeting", amount: 5, ref: "u2" }),
        day("2026-12-01", 2),
        day("2026-12-02", 4),
        day("2026-12-03", 6),
        day("2026-12-11", 2),
        day("2026-12-12", 4),
      ],
      new Date(2026, 11, 13),
    );
    expect(s.byReason.met_up).toEqual({ count: 3, points: 6 });
    expect(s.byReason.streak_day).toEqual({ count: 5, points: 18 });
    expect(s.balance).toBe(6 + 5 + 18);
    expect(s).toMatchObject({ meetups: 3, peopleMet: 1, streakDays: 2, bestStreakDays: 3, outingToday: false });
  });

  it("knows when today already has an outing", () => {
    const s = summarizePoints([ev({ reason: "streak_day", amount: 5, ref: "2026-12-13" })], new Date(2026, 11, 13, 21));
    expect(s).toMatchObject({ streakDays: 1, bestStreakDays: 1, outingToday: true });
  });
});

describe("metUpPerson", () => {
  it("takes the person out of '<activity>:<person>'", () => {
    expect(metUpPerson("a1:u2")).toBe("u2");
    expect(metUpPerson("a1")).toBeUndefined();
    expect(metUpPerson("a1:")).toBeUndefined();
    expect(metUpPerson(":u2")).toBeUndefined();
  });
});

describe("describeEvent", () => {
  const ctx = { titles: { a1: "Board games la Ludic" }, names: { u2: "Diana" } };

  it("names the activity and the person when known", () => {
    expect(describeEvent(ev(), ctx)).toEqual({ title: "Activitate verificată cu codul", detail: "Board games la Ludic" });
    expect(describeEvent(ev({ reason: "first_meeting", amount: 10, ref: "u2" }), ctx)).toEqual({
      title: "Ai cunoscut pe cineva nou",
      detail: "Diana",
    });
    expect(describeEvent(ev({ reason: "impression_received", amount: 10, ref: "a1:u2" }), ctx).detail).toBe(
      "Board games la Ludic",
    );
  });

  it("falls back when the activity or person is not visible", () => {
    expect(describeEvent(ev({ activity_id: "zz", ref: "zz" }), ctx).detail).toBeUndefined();
    expect(describeEvent(ev({ reason: "first_meeting", ref: "blocked" }), ctx).detail).toBeUndefined();
  });

  it("shows the week for weekly rewards", () => {
    expect(describeEvent(ev({ reason: "offline_week", amount: 20, ref: "2026-W50" }), ctx)).toEqual({
      title: "Săptămână cu cel puțin o ieșire",
      detail: "7–13 dec.",
    });
    expect(describeEvent(ev({ reason: "screen_time_drop", amount: 15, ref: "2026-W50", activity_id: null }), ctx).detail).toBe(
      "7–13 dec., față de săptămâna dinainte",
    );
  });

  it("names the item for a purchase", () => {
    const e = ev({ reason: "shop_purchase", amount: -60, ref: "hat-beanie", activity_id: null });
    expect(describeEvent(e, { ...ctx, items: { "hat-beanie": "Căciulă" } })).toEqual({
      title: "Cumpărat din magazin",
      detail: "Căciulă",
    });
    expect(describeEvent(e, ctx).detail).toBeUndefined();
  });

  it("names the person and the activity for a meetup", () => {
    expect(describeEvent(ev({ reason: "met_up", amount: 5, ref: "a1:u2" }), ctx)).toEqual({
      title: "Te-ai văzut cu Diana",
      detail: "Board games la Ludic",
    });
    expect(describeEvent(ev({ reason: "met_up", amount: 5, ref: "a1:hidden" }), ctx).title).toBe("Te-ai văzut cu cineva");
  });

  it("says which day of the streak it was", () => {
    const streaks = { "2026-12-12": 1, "2026-12-13": 2 };
    expect(describeEvent(ev({ reason: "streak_day", amount: 10, ref: "2026-12-13" }), { ...ctx, streaks })).toEqual({
      title: "Ziua 2 la rând cu o ieșire",
      detail: "Board games la Ludic",
    });
    expect(
      describeEvent(ev({ reason: "streak_day", amount: 10, ref: "2026-12-13", activity_id: "zz" }), { ...ctx, streaks }).detail,
    ).toBe("13 dec.");
    expect(describeEvent(ev({ reason: "streak_day", amount: 5, ref: "2026-12-12" }), { ...ctx, streaks }).title).toBe(
      "Zi cu o ieșire, începe streak-ul",
    );
    expect(describeEvent(ev({ reason: "streak_day", amount: 5, ref: "2026-12-12" }), ctx).title).toBe("Zi cu o ieșire");
  });

  it("does not crash on a reason it does not know", () => {
    expect(describeEvent(ev({ reason: "something_new" }), ctx).title).toBe("Bănuți");
  });
});
