import { describe, expect, it } from "vitest";
import {
  activeCode,
  formatExpiry,
  formatHourRow,
  formatMinutes,
  hoursSince,
  isPhoneConnected,
  isStale,
  localDay,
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

  it("returns null when every code expired", () => {
    expect(activeCode([code("AAAAAA", new Date(2026, 11, 1), new Date(2026, 11, 8))], NOW)).toBeNull();
    expect(activeCode([], NOW)).toBeNull();
  });
});

describe("isPhoneConnected", () => {
  it("is true once any code was used, even an expired one", () => {
    const used = code("AAAAAA", new Date(2026, 11, 1), new Date(2026, 11, 8), new Date(2026, 11, 2));
    expect(isPhoneConnected([used])).toBe(true);
    expect(isPhoneConnected([code("BBBBBB", NOW, new Date(2026, 11, 19))])).toBe(false);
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
