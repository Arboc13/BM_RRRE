import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { claimStreakCelebration, streakToCelebrate, streakTrail, type StreakNow } from ".";

const today = new Date(2026, 11, 13, 20);
const now = (days: string[], streak: number, outingToday: boolean): StreakNow => ({
  streakDays: streak,
  outingToday,
  trail: streakTrail(days, today),
});
const threeToday = now(["2026-12-11", "2026-12-12", "2026-12-13"], 3, true);

describe("streakToCelebrate", () => {
  it("celebrates a streak that went up today, from one less", () => {
    expect(streakToCelebrate(null, threeToday)).toMatchObject({ from: 2, to: 3 });
    expect(streakToCelebrate({ day: "2026-12-12", streak: 2 }, threeToday)).toMatchObject({ from: 2, to: 3 });
    expect(streakToCelebrate(null, now(["2026-12-13"], 1, true))).toMatchObject({ from: 0, to: 1 });
  });

  it("celebrates when the streak was seen earlier today, before the outing", () => {
    expect(streakToCelebrate({ day: "2026-12-13", streak: 2 }, threeToday)).toMatchObject({ to: 3 });
  });

  it("does not replay what was already shown today", () => {
    expect(streakToCelebrate({ day: "2026-12-13", streak: 3 }, threeToday)).toBeNull();
  });

  it("does nothing without an outing today", () => {
    expect(streakToCelebrate(null, now(["2026-12-11", "2026-12-12"], 2, false))).toBeNull();
    expect(streakToCelebrate(null, now([], 0, false))).toBeNull();
  });
});

describe("claimStreakCelebration", () => {
  let store: Record<string, string>;
  beforeEach(() => {
    store = {};
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => void (store[k] = v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("plays once per account, then remembers it", () => {
    expect(claimStreakCelebration("u1", threeToday)).toMatchObject({ to: 3 });
    expect(claimStreakCelebration("u1", threeToday)).toBeNull();
    expect(claimStreakCelebration("u2", threeToday)).toMatchObject({ to: 3 });
    expect(JSON.parse(store["outthere:streak-seen:u1"])).toEqual({ day: "2026-12-13", streak: 3 });
  });

  it("remembers a day without an outing, and plays when the outing comes", () => {
    const morning = now(["2026-12-11", "2026-12-12"], 2, false);
    expect(claimStreakCelebration("u1", morning)).toBeNull();
    expect(claimStreakCelebration("u1", threeToday)).toMatchObject({ from: 2, to: 3 });
  });

  it("survives broken storage", () => {
    store["outthere:streak-seen:u1"] = "{not json";
    expect(claimStreakCelebration("u1", threeToday)).toMatchObject({ to: 3 });
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(claimStreakCelebration("u1", threeToday)).toMatchObject({ to: 3 });
  });
});
