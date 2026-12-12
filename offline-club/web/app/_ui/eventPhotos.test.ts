import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TEMPLATES } from "@/lib/templates/catalog";
import { EVENT_PHOTOS, eventPhoto } from "./eventPhotos";

describe("eventPhoto", () => {
  it("has a photo file for every entry", () => {
    for (const p of Object.values(EVENT_PHOTOS)) expect(existsSync(join("public", p.src)), p.src).toBe(true);
  });

  it("maps every catalog template to its own photo, not the fallback", () => {
    for (const t of TEMPLATES) {
      const p = eventPhoto({ template_key: t.key, category: null });
      expect(p === EVENT_PHOTOS.board && !/board|card/.test(t.key), t.key).toBe(false);
    }
  });

  it("falls back to the habit, then to board games", () => {
    expect(eventPhoto({ template_key: "unknown", category: "music" })).toBe(EVENT_PHOTOS.concert);
    expect(eventPhoto({ template_key: null, category: null })).toBe(EVENT_PHOTOS.board);
  });
});
