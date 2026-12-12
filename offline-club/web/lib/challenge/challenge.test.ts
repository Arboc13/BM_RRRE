import { describe, expect, it } from "vitest";
import {
  NIGHT_END_HOUR,
  challengeTrigger,
  challengeWindow,
  countdown,
  countdownAnnouncement,
  dayLabel,
  formatCountdown,
  formatUntil,
  isBonusSuggestion,
  splitMinutes,
} from "./logic";

// 12 Dec 2026 is a Saturday (weekday 5 with 0 = Monday).
const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);
const games = { category: "games" as const, days: [0, 1, 2, 3, 4, 5, 6], fromHour: 15, toHour: 17 };

describe("challengeWindow", () => {
  it("lasts until 07:00 next morning after the max hour", () => {
    const w = challengeWindow({ now: at(12, 22, 30), maxActivityHour: 22, habits: [] });
    expect(w.kind).toBe("night");
    expect(w.endsAt).toEqual(at(13, NIGHT_END_HOUR));
  });

  it("after midnight it lasts until 07:00 the same morning", () => {
    const w = challengeWindow({ now: at(13, 1, 15), maxActivityHour: 24, habits: [] });
    expect(w.kind).toBe("night");
    expect(w.endsAt).toEqual(at(13, 7));
  });

  it("during a habit window it lasts until the end of the window", () => {
    const w = challengeWindow({ now: at(12, 15, 40), maxActivityHour: 22, habits: [games] });
    expect(w.kind).toBe("window");
    expect(w.endsAt).toEqual(at(12, 17));
    expect(w.habit?.category).toBe("games");
  });

  it("ignores habit windows on other weekdays", () => {
    const weekdays = { ...games, days: [0, 1, 2, 3, 4] };
    const w = challengeWindow({ now: at(12, 15, 40), maxActivityHour: 22, habits: [weekdays] });
    expect(w.kind).toBe("default");
  });

  it("caps a habit window at the max hour", () => {
    const late = { ...games, fromHour: 19, toHour: 21 };
    const w = challengeWindow({ now: at(12, 19, 10), maxActivityHour: 20, habits: [late] });
    expect(w.endsAt).toEqual(at(12, 20));
  });

  it("without a habit window falls back to the end of the next full hour", () => {
    const w = challengeWindow({ now: at(12, 10, 20), maxActivityHour: 22, habits: [] });
    expect(w.kind).toBe("default");
    expect(w.endsAt).toEqual(at(12, 12));
  });

  it("the fallback never goes past the max hour", () => {
    const w = challengeWindow({ now: at(12, 19, 50), maxActivityHour: 20, habits: [] });
    expect(w.endsAt).toEqual(at(12, 20));
  });
});

describe("challengeTrigger", () => {
  it("is after_max_hour late in the evening", () => {
    expect(challengeTrigger({ now: at(12, 23), maxActivityHour: 22, habits: [games], suggestionStarts: [] })).toBe(
      "after_max_hour",
    );
  });

  it("is no_activity when today's habit window has no activity in it", () => {
    const starts = [at(12, 19).toISOString()];
    expect(challengeTrigger({ now: at(12, 15, 30), maxActivityHour: 22, habits: [games], suggestionStarts: starts })).toBe(
      "no_activity",
    );
  });

  it("is null when an activity covers the habit window", () => {
    const starts = [at(12, 16).toISOString()];
    expect(
      challengeTrigger({ now: at(12, 15, 30), maxActivityHour: 22, habits: [games], suggestionStarts: starts }),
    ).toBeNull();
  });

  it("is null outside habit windows during the day", () => {
    expect(challengeTrigger({ now: at(12, 10), maxActivityHour: 22, habits: [games], suggestionStarts: [] })).toBeNull();
  });
});

describe("countdown", () => {
  it("splits the time left", () => {
    const c = countdown(at(12, 17), new Date(at(12, 15, 30).getTime() + 15_000));
    expect(c).toEqual({ done: false, totalSeconds: 5385, hours: 1, minutes: 29, seconds: 45 });
    expect(formatCountdown(c)).toBe("1:29:45");
  });

  it("is done at or after the end", () => {
    expect(countdown(at(12, 17), at(12, 17, 1))).toEqual({ done: true, totalSeconds: 0, hours: 0, minutes: 0, seconds: 0 });
    expect(formatCountdown(countdown(at(12, 17), at(12, 18)))).toBe("0:00:00");
  });

  it("announces at a coarse granularity", () => {
    const say = (end: Date, now: Date) => countdownAnnouncement(countdown(end, now));
    expect(say(at(12, 17), at(12, 14, 47))).toBe("Mai sunt 2 h 15 min");
    expect(say(at(12, 17), at(12, 14, 46))).toBe("Mai sunt 2 h 15 min");
    expect(say(at(12, 17), at(12, 16, 52))).toBe("Mai sunt 8 min");
    expect(say(at(12, 17), new Date(at(12, 16, 59).getTime() + 30_000))).toBe("Mai e mai puțin de un minut");
    expect(say(at(12, 17), at(12, 17))).toBe("Provocarea s-a încheiat");
  });
});

describe("formatUntil", () => {
  it("says tomorrow for a night window", () => {
    expect(formatUntil(at(13, 7), at(12, 22))).toBe("mâine la 07:00");
  });
  it("says only the hour for the same day", () => {
    expect(formatUntil(at(12, 17), at(12, 15))).toBe("ora 17:00");
  });
});

describe("time won", () => {
  it("splits minutes into hours and minutes", () => {
    expect(splitMinutes(150)).toEqual({ hours: 2, minutes: 30 });
    expect(splitMinutes(45)).toEqual({ hours: 0, minutes: 45 });
    expect(splitMinutes(89.6)).toEqual({ hours: 1, minutes: 30 });
  });
});

describe("isBonusSuggestion", () => {
  it("recognises the challenge bonus by rank or reason", () => {
    expect(isBonusSuggestion({ rank: 6, reason: {} })).toBe(true);
    expect(isBonusSuggestion({ rank: 2, reason: { bonus: "challenge" } })).toBe(true);
    expect(isBonusSuggestion({ rank: 5, reason: { note: "x" } })).toBe(false);
  });
});

describe("dayLabel", () => {
  it("names today, tomorrow or the date", () => {
    expect(dayLabel("2026-12-12", at(12, 23))).toBe("azi");
    expect(dayLabel("2026-12-13", at(12, 23))).toBe("mâine");
    expect(dayLabel("2026-12-14", at(12, 23))).toBe("pe 14.12");
  });
});
