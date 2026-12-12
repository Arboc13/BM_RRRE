import { describe, expect, it } from "vitest";
import { AUTO_PAIR_INTERVAL_MS, parseLastAttempt, shouldAutoPair, type AutoPairInput } from "./autoPair";

const NOW = 1_800_000_000_000;
const input = (over: Partial<AutoPairInput> = {}): AutoPairInput => ({
  inApp: true,
  signedIn: true,
  paired: false,
  inFlight: false,
  lastAttemptAt: null,
  now: NOW,
  ...over,
});

describe("shouldAutoPair", () => {
  it("tries in the app, signed in, not paired, never tried", () => {
    expect(shouldAutoPair(input())).toBe(true);
  });

  it("does nothing in a normal browser, signed out, already paired or while an attempt runs", () => {
    expect(shouldAutoPair(input({ inApp: false }))).toBe(false);
    expect(shouldAutoPair(input({ signedIn: false }))).toBe(false);
    expect(shouldAutoPair(input({ paired: true }))).toBe(false);
    expect(shouldAutoPair(input({ inFlight: true }))).toBe(false);
  });

  it("waits a full interval after the last attempt", () => {
    expect(shouldAutoPair(input({ lastAttemptAt: NOW - 1_000 }))).toBe(false);
    expect(shouldAutoPair(input({ lastAttemptAt: NOW - AUTO_PAIR_INTERVAL_MS + 1 }))).toBe(false);
    expect(shouldAutoPair(input({ lastAttemptAt: NOW - AUTO_PAIR_INTERVAL_MS }))).toBe(true);
  });

  it("is not blocked by a timestamp from the future", () => {
    expect(shouldAutoPair(input({ lastAttemptAt: NOW + 10_000 }))).toBe(true);
  });
});

describe("parseLastAttempt", () => {
  it("reads a stored timestamp", () => {
    expect(parseLastAttempt(String(NOW))).toBe(NOW);
  });

  it("treats missing or broken values as never", () => {
    expect(parseLastAttempt(null)).toBeNull();
    expect(parseLastAttempt("")).toBeNull();
    expect(parseLastAttempt("abc")).toBeNull();
    expect(parseLastAttempt("-5")).toBeNull();
    expect(parseLastAttempt("Infinity")).toBeNull();
  });
});
