import { describe, expect, it } from "vitest";
import {
  activeCode,
  formatAgo,
  formatExpiry,
  formatHourRow,
  formatMinutes,
  hoursSince,
  isStale,
  localDay,
  msUntilExpiry,
  pollIntervalMs,
  type PairingCodeRow,
} from "./status";

const NOW = new Date(2026, 11, 12, 16, 20); // Sat 12 Dec 2026, 16:20 local

function code(c: string, created: Date, expires: Date, used: Date | null = null): PairingCodeRow {
  return {
    code: c,
    created_at: created.toISOString(),
    expires_at: expires.toISOString(),
    used_at: used ? used.toISOString() : null,
  };
}

describe("activeCode", () => {
  it("returns the newest code that hasn't expired", () => {
    const codes = [
      code("AAAAAA", new Date(2026, 11, 10), new Date(2026, 11, 17)),
      code("BBBBBB", new Date(2026, 11, 12, 9), new Date(2026, 11, 19)),
      code("CCCCCC", new Date(2026, 11, 12, 10), new Date(2026, 11, 12, 10)), // expired
    ];
    expect(activeCode(codes, NOW)?.code).toBe("BBBBBB");
  });

  it("skips codes a phone already used", () => {
    const used = code("AAAAAA", new Date(2026, 11, 12, 16), new Date(2026, 11, 12, 16, 30), new Date(2026, 11, 12, 16, 5));
    expect(activeCode([used], NOW)).toBeNull();
  });

  it("returns null when every code expired", () => {
    expect(activeCode([code("AAAAAA", new Date(2026, 11, 1), new Date(2026, 11, 8))], NOW)).toBeNull();
    expect(activeCode([], NOW)).toBeNull();
  });
});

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

  it("formats minutes and expiry", () => {
    expect(formatMinutes(45)).toBe("45 min");
    expect(formatMinutes(125)).toBe("2 h 05 min");
    expect(formatExpiry(new Date(2026, 11, 12, 18, 30).toISOString(), NOW)).toBe("expiră azi la 18:30");
    expect(formatExpiry(new Date(2026, 11, 19, 15, 0).toISOString(), NOW)).toBe("expiră pe 19 dec.");
  });

  it("uses the local day, like the phone", () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("pollIntervalMs", () => {
  it("polls every 15 s while waiting for a phone and every 60 s once connected", () => {
    expect(pollIntervalMs(false)).toBe(15_000);
    expect(pollIntervalMs(true)).toBe(60_000);
  });
});

describe("msUntilExpiry", () => {
  it("counts down to the expiry and never goes negative", () => {
    const c = code("AAAAAA", NOW, new Date(NOW.getTime() + 90_000));
    expect(msUntilExpiry(c.expires_at, NOW)).toBe(90_000);
    expect(msUntilExpiry(c.expires_at, new Date(NOW.getTime() + 120_000))).toBe(0);
  });

  it("caps far-away expiries so setTimeout doesn't overflow", () => {
    const c = code("AAAAAA", NOW, new Date(2030, 0, 1));
    expect(msUntilExpiry(c.expires_at, NOW)).toBe(2_147_483_647);
  });
});
