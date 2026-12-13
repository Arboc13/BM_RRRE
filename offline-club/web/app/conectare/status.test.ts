import { describe, expect, it } from "vitest";
import {
  appStep,
  formatAgo,
  formatHourRow,
  formatMinutes,
  hoursSince,
  isStale,
  localDay,
} from "./status";

const NOW = new Date(2026, 11, 12, 16, 20); // Sat 12 Dec 2026, 16:20 local

describe("formatAgo", () => {
  it("says how long ago the phone was last seen", () => {
    expect(formatAgo(null, NOW)).toBe("niciodată");
    expect(formatAgo(new Date(2026, 11, 12, 16, 20).toISOString(), NOW)).toBe("chiar acum");
    expect(formatAgo(new Date(2026, 11, 12, 16, 5).toISOString(), NOW)).toBe("acum 15 min");
    expect(formatAgo(new Date(2026, 11, 12, 13, 20).toISOString(), NOW)).toBe("acum 3 h");
    expect(formatAgo(new Date(2026, 11, 9, 16, 20).toISOString(), NOW)).toBe("acum 3 zile");
  });
});

describe("formatting", () => {
  it("formats the newest hour relative to today", () => {
    expect(formatHourRow({ day: "2026-12-12", hour: 15 }, NOW)).toBe("azi, ora 15");
    expect(formatHourRow({ day: "2026-12-11", hour: 22 }, NOW)).toBe("ieri, ora 22");
    expect(formatHourRow({ day: "2026-12-09", hour: 8 }, NOW)).toBe("9 dec., ora 8");
  });

  it("counts hours since the start of that hour and flags stale data", () => {
    expect(hoursSince({ day: "2026-12-12", hour: 16 }, NOW)).toBe(0);
    expect(hoursSince({ day: "2026-12-12", hour: 13 }, NOW)).toBe(3);
    expect(isStale({ day: "2026-12-12", hour: 14 }, NOW)).toBe(false);
    expect(isStale({ day: "2026-12-12", hour: 13 }, NOW)).toBe(true);
    expect(isStale({ day: "2026-12-11", hour: 23 }, NOW)).toBe(true);
  });

  it("formats minutes", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(125)).toBe("2 h 05 min");
  });

  it("uses the local day, like the phone", () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("appStep", () => {
  it("asks for usage access first, then waits for the automatic pairing", () => {
    expect(appStep(false, false)).toBe("needs-access");
    expect(appStep(true, false)).toBe("needs-access");
    expect(appStep(false, true)).toBe("connecting");
    expect(appStep(true, true)).toBe("ready");
  });
});
