import { describe, expect, it } from "vitest";
import {
  appLabel,
  averageDailyMinutes,
  categoryTotals,
  compareToAverage,
  dayLabel,
  localDay,
  dayGrid,
  hourlyTotals,
  lastDays,
  questionnaireHabits,
  topApps,
  type UsageRow,
} from "./index";

const row = (app_package: string, day: string, hour: number, minutes: number, app_category: string | null = null): UsageRow => ({
  app_package,
  app_category,
  day,
  hour,
  minutes,
});

describe("lastDays", () => {
  it("lists n days ending on today, oldest first, across a month edge", () => {
    expect(lastDays("2026-12-02", 4)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02"]);
  });
});

describe("hourlyTotals", () => {
  it("sums one day per hour and caps an hour at 60 minutes", () => {
    const rows = [
      row("a", "2026-12-12", 9, 20),
      row("b", "2026-12-12", 9, 15),
      row("a", "2026-12-12", 22, 50),
      row("b", "2026-12-12", 22, 30),
      row("a", "2026-12-11", 9, 40),
    ];
    const hours = hourlyTotals(rows, "2026-12-12");
    expect(hours).toHaveLength(24);
    expect(hours[9]).toBe(35);
    expect(hours[22]).toBe(60);
    expect(hours.reduce((s, m) => s + m, 0)).toBe(95);
  });

  it("ignores bad hours and negative minutes", () => {
    const hours = hourlyTotals([row("a", "2026-12-12", 24, 10), row("a", "2026-12-12", 3, -5)], "2026-12-12");
    expect(hours.every((m) => m === 0)).toBe(true);
  });
});

describe("dayGrid", () => {
  it("returns one 24-hour row per day", () => {
    const days = lastDays("2026-12-12", 7);
    const grid = dayGrid([row("a", "2026-12-06", 1, 7), row("a", "2026-12-12", 23, 9)], days);
    expect(grid).toHaveLength(7);
    expect(grid[0][1]).toBe(7);
    expect(grid[6][23]).toBe(9);
  });
});

describe("averageDailyMinutes", () => {
  it("averages the 7 days before today, counting only days with data", () => {
    const rows = [row("a", "2026-12-12", 9, 50), row("a", "2026-12-11", 9, 60), row("a", "2026-12-09", 9, 30), row("a", "2026-12-01", 9, 60)];
    expect(averageDailyMinutes(rows, "2026-12-12")).toBe(45);
  });

  it("is null without earlier data", () => {
    expect(averageDailyMinutes([row("a", "2026-12-12", 9, 50)], "2026-12-12")).toBeNull();
  });
});

describe("compareToAverage", () => {
  it("gives a rounded percent difference", () => {
    expect(compareToAverage(90, 60)).toBe(50);
    expect(compareToAverage(30, 60)).toBe(-50);
    expect(compareToAverage(30, null)).toBeNull();
    expect(compareToAverage(30, 0)).toBeNull();
  });
});

describe("categoryTotals", () => {
  it("groups by habit category, other Android categories and unknown, biggest first", () => {
    const rows = [
      row("com.instagram.android", "2026-12-12", 9, 30),
      row("_other.social", "2026-12-12", 10, 10, "social"),
      row("com.king.candy", "2026-12-12", 11, 25, "game"),
      row("com.google.maps", "2026-12-12", 12, 5, "maps"),
      row("com.foo", "2026-12-12", 13, 4),
      row("com.king.candy", "2026-12-01", 11, 50, "game"),
    ];
    expect(categoryTotals(rows, ["2026-12-12"])).toEqual([
      { key: "social", label: "Social media", minutes: 40 },
      { key: "games", label: "Jocuri", minutes: 25 },
      { key: "maps", label: "Hărți", minutes: 5 },
      { key: "other", label: "Altele", minutes: 4 },
    ]);
  });
});

describe("topApps", () => {
  it("ranks apps, labels aggregated rows by category and never by name", () => {
    const rows = [
      row("com.zhiliaoapp.musically", "2026-12-12", 20, 40),
      row("com.zhiliaoapp.musically", "2026-12-11", 20, 30),
      row("_other.game", "2026-12-12", 21, 50, "game"),
      row("com.example.notes", "2026-12-12", 8, 5, "productivity"),
    ];
    const top = topApps(rows, lastDays("2026-12-12", 7), 2);
    expect(top).toEqual([
      { key: "com.zhiliaoapp.musically", name: "TikTok", category: "Video scurt", minutes: 70, aggregated: false },
      { key: "_other.game", name: "Alte aplicații · Jocuri", category: "Jocuri", minutes: 50, aggregated: true },
    ]);
  });

  it("makes a readable name from an unknown package", () => {
    expect(appLabel("com.example.super_notes")).toBe("Super notes");
    expect(appLabel("_other.unknown")).toBe("Alte aplicații · Altele");
  });
});

describe("questionnaireHabits", () => {
  it("turns onboarding time windows (1 = Monday) into habits (0 = Monday)", () => {
    const habits = questionnaireHabits({
      categories: ["games"],
      time_windows: [
        { category: "games", from_hour: 18, to_hour: 20, days: [5, 1, 2] },
        { category: "bogus", from_hour: 1, to_hour: 2, days: [1] },
        { category: "music", from_hour: 22, to_hour: 21, days: [1] },
      ],
      want_less: [],
    });
    expect(habits).toEqual([{ category: "games", fromHour: 18, toHour: 20, days: [0, 1, 4] }]);
  });

  it("handles a missing answer", () => {
    expect(questionnaireHabits(null)).toEqual([]);
  });
});

describe("dayLabel / localDay", () => {
  it("names today, yesterday and older days", () => {
    expect(dayLabel("2026-12-12", "2026-12-12")).toBe("Azi");
    expect(dayLabel("2026-12-11", "2026-12-12")).toBe("Ieri");
    expect(dayLabel("2026-12-09", "2026-12-12")).toBe("Mie 9");
    expect(localDay(new Date(2026, 0, 5, 23, 30))).toBe("2026-01-05");
  });
});
