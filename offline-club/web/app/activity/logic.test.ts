import { describe, expect, it } from "vitest";
import type { ActivityCard } from "@/lib/activities";
import {
  activityEnd,
  activityPhase,
  canExchangeCodes,
  codeWindow,
  formatCountdown,
  formatDuration,
  isCompleteCode,
  mapsUrl,
  normalizeCode,
  phaseLine,
  seatBar,
  shareMessage,
  splitMyActivities,
} from "./logic";

const START = "2026-12-12T18:00:00.000Z";
const card = (over: Partial<ActivityCard> = {}): ActivityCard => ({
  id: "a1",
  title: "Seară de board games",
  template_key: "board-games",
  category: "games",
  format: "group",
  status: "open",
  starts_at: START,
  duration_minutes: 120,
  cancel_deadline: "2026-12-12T15:00:00.000Z",
  min_participants: 4,
  max_participants: 6,
  women_only: false,
  place_id: null,
  place_name: null,
  place_kind: null,
  place_neighborhood: null,
  place_address: null,
  place_lat: null,
  place_lng: null,
  place_is_partner: null,
  joined_count: 3,
  i_joined: true,
  participants: [],
  ...over,
});
const at = (iso: string) => new Date(iso);

describe("formatCountdown", () => {
  it("formats days, hours and minutes", () => {
    expect(formatCountdown(0)).toBe("acum");
    expect(formatCountdown(-5)).toBe("acum");
    expect(formatCountdown(30_000)).toBe("sub un minut");
    expect(formatCountdown(12 * 60_000)).toBe("12 min");
    expect(formatCountdown((3 * 60 + 5) * 60_000)).toBe("3 h 05 min");
    expect(formatCountdown((2 * 24 * 60 + 3 * 60 + 7) * 60_000)).toBe("2 z 3 h");
    expect(formatCountdown(24 * 60 * 60_000)).toBe("1 z");
  });
});

describe("codeWindow", () => {
  it("opens 30 min before the start and closes 24 h after", () => {
    expect(codeWindow(card(), at("2026-12-12T17:29:00Z")).state).toBe("before");
    expect(codeWindow(card(), at("2026-12-12T17:30:00Z")).state).toBe("open");
    expect(codeWindow(card(), at("2026-12-13T17:59:00Z")).state).toBe("open");
    expect(codeWindow(card(), at("2026-12-13T18:00:00Z")).state).toBe("closed");
  });
  it("reports when it opens", () => {
    const w = codeWindow(card(), at("2026-12-12T12:00:00Z"));
    expect(w.state === "before" && w.opensAt.toISOString()).toBe("2026-12-12T17:30:00.000Z");
  });
});

describe("canExchangeCodes", () => {
  const inWindow = at("2026-12-12T18:10:00Z");
  it("needs a joined, confirmed or verified activity in the window", () => {
    expect(canExchangeCodes(card({ status: "confirmed" }), inWindow)).toBe(true);
    expect(canExchangeCodes(card({ status: "verified" }), inWindow)).toBe(true);
    expect(canExchangeCodes(card({ status: "open" }), inWindow)).toBe(false);
    expect(canExchangeCodes(card({ status: "cancelled" }), inWindow)).toBe(false);
    expect(canExchangeCodes(card({ status: "confirmed", i_joined: false }), inWindow)).toBe(false);
    expect(canExchangeCodes(card({ status: "confirmed" }), at("2026-12-12T12:00:00Z"))).toBe(false);
  });
});

describe("codes", () => {
  it("keeps only 4 digits", () => {
    expect(normalizeCode(" 12-34 5")).toBe("1234");
    expect(isCompleteCode("1234")).toBe(true);
    expect(isCompleteCode("123")).toBe(false);
  });
});

describe("seatBar", () => {
  it("places the fill and the minimum marker", () => {
    expect(seatBar(3, 4, 6)).toEqual({ joinedPct: 50, minPct: (4 / 6) * 100, minReached: false, full: false });
    expect(seatBar(6, 4, 6)).toMatchObject({ joinedPct: 100, minReached: true, full: true });
  });
  it("is safe for bad inputs", () => {
    expect(seatBar(9, 2, 6).joinedPct).toBe(100);
    expect(seatBar(1, 2, 0).joinedPct).toBe(100);
    expect(seatBar(-1, 2, 4).joinedPct).toBe(0);
  });
});

describe("splitMyActivities", () => {
  it("splits by end time, soonest first and newest past first", () => {
    const now = at("2026-12-12T19:00:00Z");
    const running = card({ id: "running" });
    const later = card({ id: "later", starts_at: "2026-12-14T18:00:00Z" });
    const soon = card({ id: "soon", starts_at: "2026-12-13T10:00:00Z" });
    const old = card({ id: "old", starts_at: "2026-12-10T18:00:00Z" });
    const older = card({ id: "older", starts_at: "2026-12-01T18:00:00Z" });
    const cancelledFuture = card({ id: "cf", status: "cancelled", starts_at: "2026-12-12T20:00:00Z" });
    const cancelledPast = card({ id: "cp", status: "cancelled", starts_at: "2026-12-12T18:30:00Z" });
    const { upcoming, past } = splitMyActivities([later, old, running, older, soon, cancelledFuture, cancelledPast], now);
    expect(upcoming.map((c) => c.id)).toEqual(["running", "cf", "soon", "later"]);
    expect(past.map((c) => c.id)).toEqual(["cp", "old", "older"]);
  });
});

describe("activityPhase", () => {
  it("walks gathering -> waiting -> now -> ended", () => {
    const c = card();
    expect(activityPhase(c, at("2026-12-12T12:00:00Z")).kind).toBe("gathering");
    expect(activityPhase(c, at("2026-12-12T16:00:00Z")).kind).toBe("waiting");
    expect(activityPhase(card({ status: "confirmed" }), at("2026-12-12T12:00:00Z")).kind).toBe("waiting");
    expect(activityPhase(c, at("2026-12-12T18:30:00Z")).kind).toBe("now");
    expect(activityPhase(c, at("2026-12-12T20:00:00Z")).kind).toBe("ended");
    expect(activityPhase(card({ status: "cancelled" }), at("2026-12-12T12:00:00Z")).kind).toBe("cancelled");
  });
  it("describes the phase in Romanian", () => {
    const now = at("2026-12-12T12:00:00Z");
    expect(phaseLine(activityPhase(card(), now), now)).toBe("Se confirmă sau se anulează în 3 h 00 min");
    expect(phaseLine(activityPhase(card({ status: "confirmed" }), now), now)).toBe("Începe în 6 h 00 min");
  });
});

describe("small formatters", () => {
  it("computes the end", () => {
    expect(activityEnd(card()).toISOString()).toBe("2026-12-12T20:00:00.000Z");
  });
  it("formats durations", () => {
    expect(formatDuration(45)).toBe("45 min");
    expect(formatDuration(120)).toBe("2 h");
    expect(formatDuration(90)).toBe("1 h 30 min");
  });
  it("builds a maps link only with coordinates", () => {
    expect(mapsUrl(46.77, 23.59)).toBe("https://www.google.com/maps/search/?api=1&query=46.77,23.59");
    expect(mapsUrl(null, 23.59)).toBeNull();
  });
  it("builds the share message", () => {
    const msg = shareMessage(card({ place_name: "Cafeneaua X", place_address: "Str. Y 1" }), "azi, 20:00", "https://m");
    expect(msg).toBe("Sunt la „Seară de board games” la Cafeneaua X (Str. Y 1), azi, 20:00. Îți trimit ca să știi unde sunt. (Offline Club) https://m");
  });
});
