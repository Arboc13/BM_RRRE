import { describe, expect, it } from "vitest";
import { canJoin, formatStart, isLateWithdrawal, missingForMinimum, seatsLeft, type ActivityCard } from ".";

const now = new Date("2026-12-12T12:00:00");
const card = (over: Partial<ActivityCard> = {}): ActivityCard => ({
  id: "a1",
  title: "Seară de board games",
  template_key: "board-games",
  category: "games",
  format: "group",
  status: "open",
  starts_at: new Date("2026-12-12T18:30:00").toISOString(),
  duration_minutes: 120,
  cancel_deadline: new Date("2026-12-12T15:30:00").toISOString(),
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
  i_joined: false,
  participants: [],
  ...over,
});

describe("activity seats", () => {
  it("counts seats left and people missing", () => {
    expect(seatsLeft(card())).toBe(3);
    expect(missingForMinimum(card())).toBe(1);
    expect(missingForMinimum(card({ joined_count: 5 }))).toBe(0);
    expect(seatsLeft(card({ joined_count: 9 }))).toBe(0);
  });
});

describe("canJoin", () => {
  it("allows an open activity with seats in the future", () => {
    expect(canJoin(card(), now)).toBe(true);
  });
  it("refuses when full, joined, cancelled or started", () => {
    expect(canJoin(card({ joined_count: 6 }), now)).toBe(false);
    expect(canJoin(card({ i_joined: true }), now)).toBe(false);
    expect(canJoin(card({ status: "cancelled" }), now)).toBe(false);
    expect(canJoin(card(), new Date("2026-12-12T19:00:00"))).toBe(false);
  });
});

describe("isLateWithdrawal", () => {
  it("is late from 3 h before the start", () => {
    expect(isLateWithdrawal(card(), now)).toBe(false);
    expect(isLateWithdrawal(card(), new Date("2026-12-12T15:30:00"))).toBe(true);
  });
});

describe("formatStart", () => {
  it("says azi / mâine / weekday", () => {
    expect(formatStart(new Date("2026-12-12T18:30:00").toISOString(), now)).toBe("azi, 18:30");
    expect(formatStart(new Date("2026-12-13T09:05:00").toISOString(), now)).toBe("mâine, 09:05");
    expect(formatStart(new Date("2026-12-15T18:00:00").toISOString(), now)).toMatch(/^marți, 18:00$/);
  });
});
