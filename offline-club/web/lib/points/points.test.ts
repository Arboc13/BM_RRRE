import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  REWARDS,
  describeEvent,
  formatWeek,
  isoWeek,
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
  it("has the values from the demo model (and the migration)", () => {
    expect(REWARDS.verified_activity.points).toBe(30);
    expect(REWARDS.first_meeting.points).toBe(10);
    expect(REWARDS.impression_received.points).toBe(10);
    expect(REWARDS.offline_week.points).toBe(20);
    expect(REWARDS.screen_time_drop.points).toBe(15);
  });

  it("matches the amounts the migration awards", () => {
    const sql = readFileSync(new URL("../../../supabase/migrations/20261212000014_points.sql", import.meta.url), "utf8");
    for (const [reason, r] of Object.entries(REWARDS)) {
      expect(sql, reason).toMatch(new RegExp(`'${reason}', ${r.points}\\b`));
    }
  });

  it("pays nothing for opening the app", () => {
    expect(Object.keys(REWARDS)).not.toContain("app_open");
    expect(Object.keys(REWARDS)).toHaveLength(5);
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

  it("does not crash on a reason it does not know", () => {
    expect(describeEvent(ev({ reason: "something_new" }), ctx).title).toBe("Bănuți");
  });
});
