import { describe, expect, it } from "vitest";
import {
  DEFAULT_WINDOW,
  formatHour,
  parseTimeWindows,
  suggestionSummary,
  toggleCategory,
  toggleDay,
  type QuestionnaireState,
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
