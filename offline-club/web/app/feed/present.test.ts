import { describe, expect, it } from "vitest";
import type { ActivityCard } from "@/lib/activities";
import {
  clampIndex,
  formatKm,
  habitWindow,
  insteadOfText,
  missingText,
  optimisticJoin,
  seatsText,
  slideAnnouncement,
  trustGroups,
  whyLines,
} from "./present";

const card = (over: Partial<ActivityCard> = {}): ActivityCard => ({
  id: "a1",
  title: "Seară de board games",
  template_key: "board-games",
  category: "games",
  format: "group",
  status: "open",
  starts_at: "2026-12-12T18:30:00Z",
  duration_minutes: 120,
  cancel_deadline: "2026-12-12T15:30:00Z",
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
  joined_count: 2,
  i_joined: false,
  participants: [],
  ...over,
});

describe("insteadOfText", () => {
  it("names minutes and habit", () => {
    expect(insteadOfText({ habit: "games", habit_minutes: 80 })).toBe("În loc de 1 h 20 min de jocuri pe telefon");
    expect(insteadOfText({ habit: "short-video", habit_minutes: 45 })).toBe("În loc de 45 min de video scurt pe telefon");
  });
  it("works without minutes and is null without or with an unknown habit", () => {
    expect(insteadOfText({ habit: "social" })).toBe("În loc de social media pe telefon");
    expect(insteadOfText({})).toBeNull();
    expect(insteadOfText({ habit: "unknown" as never })).toBeNull();
  });
});

describe("habitWindow", () => {
  it("pads hours and wraps 24", () => {
    expect(habitWindow({ from_hour: 8, to_hour: 10 })).toBe("08:00–10:00");
    expect(habitWindow({ from_hour: 22, to_hour: 24 })).toBe("22:00–00:00");
    expect(habitWindow({ from_hour: 22 })).toBeNull();
  });
});

describe("seats", () => {
  it("shows taken seats and what is missing", () => {
    expect(seatsText(card())).toBe("2 din 6 locuri ocupate");
    expect(missingText(card())).toBe("Mai lipsesc 2 pentru minim");
    expect(missingText(card({ joined_count: 3 }))).toBe("Mai lipsește 1 pentru minim");
    expect(missingText(card({ joined_count: 4 }))).toBe("Minim atins · mai sunt 2 locuri libere");
    expect(missingText(card({ joined_count: 5 }))).toBe("Minim atins · mai e 1 loc liber");
    expect(missingText(card({ joined_count: 6 }))).toBe("Toate locurile sunt ocupate");
  });
});

describe("formatKm", () => {
  it("uses metres under 1 km and a Romanian comma", () => {
    expect(formatKm(0.42)).toBe("400 m");
    expect(formatKm(1.25)).toBe("1,3 km");
    expect(formatKm(3)).toBe("3 km");
  });
});

describe("whyLines", () => {
  it("explains habit window, distance, partner and last seat", () => {
    const lines = whyLines(
      { habit: "games", habit_minutes: 90, from_hour: 18, to_hour: 20, km: 1.2, note: "Ai bifat jocurile de societate." },
      card({ joined_count: 3, place_is_partner: true }),
    );
    expect(lines).toEqual([
      "De obicei stai pe jocuri între 18:00 și 20:00, în medie 1 h 30 min pe zi. Activitatea e exact atunci.",
      "E la 1,2 km de tine.",
      "Locul e partener OutThere.",
      "Mai lipsește un singur om ca să se confirme.",
      "Ai bifat jocurile de societate.",
    ]);
  });
  it("has a fallback line and ignores an unknown habit", () => {
    expect(whyLines({}, card())).toEqual(["Se potrivește cu programul și interesele tale."]);
    expect(whyLines({ habit: "unknown" as never }, card())).toEqual(["Se potrivește cu programul și interesele tale."]);
  });
});

describe("optimisticJoin", () => {
  it("adds the viewer and confirms at the minimum", () => {
    const after = optimisticJoin(card({ joined_count: 3 }));
    expect(after).toMatchObject({ i_joined: true, joined_count: 4, status: "confirmed" });
    expect(optimisticJoin(card()).status).toBe("open");
  });
});

describe("trustGroups", () => {
  it("groups by level, highest first, labels only", () => {
    const groups = trustGroups([
      { id: "1", display_name: "Ana", trust_level: "new" },
      { id: "2", display_name: "Ion", trust_level: "core" },
      { id: "3", display_name: "Mara", trust_level: "new" },
    ]);
    expect(groups).toEqual([
      { level: "core", label: "Membru de bază", count: 1 },
      { level: "new", label: "Nou", count: 2 },
    ]);
  });
});

describe("navigation helpers", () => {
  it("clamps and announces", () => {
    expect(clampIndex(-1, 5)).toBe(0);
    expect(clampIndex(9, 5)).toBe(4);
    expect(clampIndex(3, 0)).toBe(0);
    expect(slideAnnouncement(1, 5, "Tenis")).toBe("Activitatea 2 din 5: Tenis");
  });
});
