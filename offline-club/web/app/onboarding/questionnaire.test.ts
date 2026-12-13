import { describe, expect, it } from "vitest";
import { splitName } from "./data";
import { APP_OVERRIDES, HABIT_CATEGORIES } from "@/lib/habits";
import {
  DEFAULT_WINDOW,
  formatCurfew,
  formatHour,
  MAX_ACTIVITY_HOURS,
  NO_CURFEW,
  parseFreeWindows,
  parseTimeWindows,
  suggestionSummary,
  TARGET_APPS,
  toggleApp,
  toggleCategory,
  toggleDay,
  type QuestionnaireState,
  type TargetAppId,
} from "./questionnaire";

const empty: QuestionnaireState = { categories: [], timeWindows: [], wantLess: [] };

describe("toggleCategory", () => {
  it("adds the category with a default window", () => {
    const s = toggleCategory(empty, "games");
    expect(s.categories).toEqual(["games"]);
    expect(s.timeWindows).toEqual([{ category: "games", ...DEFAULT_WINDOW }]);
  });

  it("removes the category, its window and its want-less mark", () => {
    const s = toggleCategory({ ...toggleCategory(empty, "games"), wantLess: ["games"] }, "games");
    expect(s).toEqual(empty);
  });

  it("keeps the other categories untouched", () => {
    const s = toggleCategory(toggleCategory(toggleCategory(empty, "games"), "music"), "games");
    expect(s.categories).toEqual(["music"]);
    expect(s.timeWindows.map((w) => w.category)).toEqual(["music"]);
  });
});

describe("TARGET_APPS", () => {
  it("has unique ids and categories that match APP_OVERRIDES", () => {
    expect(new Set(TARGET_APPS.map((a) => a.id)).size).toBe(TARGET_APPS.length);
    expect(TARGET_APPS.every((a) => (HABIT_CATEGORIES as readonly string[]).includes(a.category))).toBe(true);
    const byId = Object.fromEntries(TARGET_APPS.map((a) => [a.id, a.category]));
    expect(byId.instagram).toBe(APP_OVERRIDES["com.instagram.android"]);
    expect(byId.tiktok).toBe(APP_OVERRIDES["com.zhiliaoapp.musically"]);
    expect(byId.youtube).toBe(APP_OVERRIDES["com.google.android.youtube"]);
    expect(byId.netflix).toBe(APP_OVERRIDES["com.netflix.mediaclient"]);
  });
});

describe("toggleApp", () => {
  const start = { ...empty, targetApps: [] as TargetAppId[] };

  it("keeps categories, windows and want-less in step with the chosen apps", () => {
    const one = toggleApp(start, "instagram");
    expect(one).toEqual({
      targetApps: ["instagram"],
      categories: ["social"],
      timeWindows: [{ category: "social", ...DEFAULT_WINDOW }],
      wantLess: ["social"],
    });

    // A second app of the same category keeps the existing (possibly edited) window.
    const edited = { ...one, timeWindows: [{ category: "social" as const, fromHour: 21, toHour: 23, days: [6, 7] }] };
    const two = toggleApp(edited, "reddit");
    expect(two.targetApps).toEqual(["instagram", "reddit"]);
    expect(two.categories).toEqual(["social"]);
    expect(two.timeWindows).toEqual(edited.timeWindows);

    // Removing one of them keeps the category; removing the last one drops it and its window.
    const back = toggleApp(two, "instagram");
    expect(back).toMatchObject({ targetApps: ["reddit"], categories: ["social"], wantLess: ["social"] });
    expect(back.timeWindows).toEqual(edited.timeWindows);
    expect(toggleApp(back, "reddit")).toEqual(start);
  });

  it("orders categories by first selection", () => {
    const s = toggleApp(toggleApp(toggleApp(start, "tiktok"), "games"), "instagram");
    expect(s.categories).toEqual(["short-video", "games", "social"]);
    expect(s.wantLess).toEqual(s.categories);
    expect(s.timeWindows.map((w) => w.category)).toEqual(s.categories);
    const removed = toggleApp(s, "games");
    expect(removed.categories).toEqual(["short-video", "social"]);
    expect(removed.timeWindows.map((w) => w.category)).toEqual(["short-video", "social"]);
  });

  it("keeps categories saved before the apps step (no target_apps) and their windows", () => {
    const legacy = {
      targetApps: [] as TargetAppId[],
      categories: ["games" as const],
      timeWindows: [{ category: "games" as const, fromHour: 21, toHour: 23, days: [1, 2] }],
      wantLess: [],
    };
    const s = toggleApp(legacy, "instagram");
    expect(s.categories).toEqual(["games", "social"]);
    expect(s.timeWindows[0]).toEqual(legacy.timeWindows[0]);
    expect(s.wantLess).toEqual(["social"]);
  });
});

describe("splitName", () => {
  it("puts only the first word in the public first name", () => {
    expect(splitName(" Ion  Popescu Ionescu ")).toEqual(["Ion", "Popescu Ionescu"]);
    expect(splitName("Ana")).toEqual(["Ana", ""]);
    expect(splitName("")).toEqual(["", ""]);
  });
});

describe("curfew", () => {
  it("offers 18..24 where 24 means no curfew", () => {
    expect(MAX_ACTIVITY_HOURS).toEqual([18, 19, 20, 21, 22, 23, 24]);
    expect(NO_CURFEW).toBe(24);
    expect(formatCurfew(21)).toBe("21:00");
    expect(formatCurfew(NO_CURFEW)).toBe("Fără oră limită");
  });
});

describe("toggleDay", () => {
  it("adds and removes a day, keeping days sorted", () => {
    expect(toggleDay([1, 5], 3)).toEqual([1, 3, 5]);
    expect(toggleDay([1, 3, 5], 3)).toEqual([1, 5]);
  });
});

describe("parseTimeWindows", () => {
  it("reads valid rows from the jsonb column", () => {
    expect(parseTimeWindows([{ category: "games", from_hour: 18, to_hour: 20, days: [4, 1, 2] }])).toEqual([
      { category: "games", fromHour: 18, toHour: 20, days: [1, 2, 4] },
    ]);
  });

  it("drops malformed rows and non-arrays", () => {
    expect(parseTimeWindows(null)).toEqual([]);
    expect(parseTimeWindows({})).toEqual([]);
    expect(
      parseTimeWindows([
        { category: "tv", from_hour: 18, to_hour: 20, days: [1] },
        { category: "games", from_hour: 20, to_hour: 18, days: [1] },
        { category: "music", from_hour: 8, to_hour: 9, days: [0, 9] },
        "x",
      ]),
    ).toEqual([]);
  });
});

describe("parseFreeWindows", () => {
  it("reads valid rows and drops malformed ones", () => {
    expect(
      parseFreeWindows([
        { from_hour: 18, to_hour: 22, days: [5, 1, 1] },
        { from_hour: 22, to_hour: 18, days: [1] },
        { from_hour: 8, to_hour: 9, days: [] },
        { from_hour: 8, to_hour: 25, days: [1] },
        null,
        "x",
      ]),
    ).toEqual([{ fromHour: 18, toHour: 22, days: [1, 5] }]);
    expect(parseFreeWindows({})).toEqual([]);
  });
});

describe("formatHour", () => {
  it("pads and shows 24 as 00:00", () => {
    expect(formatHour(8)).toBe("08:00");
    expect(formatHour(24)).toBe("00:00");
  });
});

describe("suggestionSummary", () => {
  it("is null without any window", () => {
    expect(suggestionSummary(empty, 22)).toBeNull();
  });

  it("names the hour and the days", () => {
    const s: QuestionnaireState = {
      categories: ["games"],
      timeWindows: [{ category: "games", fromHour: 18, toHour: 20, days: [1, 2, 3, 4] }],
      wantLess: [],
    };
    expect(suggestionSummary(s, 22)).toBe("Îți vom propune activități în jurul orei 18:00, luni–joi.");
  });

  it("puts want-less categories first and lists at most two windows", () => {
    const s: QuestionnaireState = {
      categories: ["games", "short-video", "music"],
      timeWindows: [
        { category: "games", fromHour: 18, toHour: 20, days: [1, 2, 3, 4, 5] },
        { category: "short-video", fromHour: 12, toHour: 14, days: [6, 7] },
        { category: "music", fromHour: 8, toHour: 9, days: [1, 2, 3, 4, 5, 6, 7] },
      ],
      wantLess: ["short-video"],
    };
    expect(suggestionSummary(s, 24)).toBe(
      "Îți vom propune activități în jurul orei 12:00, sâmbătă și duminică, și în jurul orei 18:00, luni–vineri.",
    );
  });

  it("moves late windows earlier so activities end by the max hour", () => {
    const s: QuestionnaireState = {
      categories: ["social"],
      timeWindows: [{ category: "social", fromHour: 22, toHour: 24, days: [1, 2, 3, 4, 5, 6, 7] }],
      wantLess: [],
    };
    expect(suggestionSummary(s, 22)).toBe("Îți vom propune activități în jurul orei 20:00, zilnic.");
  });

  it("merges windows that end up at the same hour and days", () => {
    const s: QuestionnaireState = {
      categories: ["games", "social"],
      timeWindows: [
        { category: "games", fromHour: 18, toHour: 20, days: [1, 2] },
        { category: "social", fromHour: 18, toHour: 19, days: [1, 2] },
      ],
      wantLess: [],
    };
    expect(suggestionSummary(s, 22)).toBe("Îți vom propune activități în jurul orei 18:00, luni și marți.");
  });
});
