import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { chatWindow, loadMessages, sendMessage } from ".";

const base = { id: "a", starts_at: "2026-12-13T18:00:00Z", chat_closes_at: null };

describe("chatWindow", () => {
  it("is open for a confirmed activity until 24 h after the start", () => {
    const w = chatWindow({ ...base, status: "confirmed" }, new Date("2026-12-14T17:59:00Z"));
    expect(w).toEqual({ open: true, closesAt: new Date("2026-12-14T18:00:00Z") });
    expect(chatWindow({ ...base, status: "confirmed" }, new Date("2026-12-14T18:00:00Z")).open).toBe(false);
  });

  it("uses chat_closes_at when set", () => {
    const w = chatWindow({ ...base, status: "verified", chat_closes_at: "2026-12-13T20:00:00Z" }, new Date("2026-12-13T21:00:00Z"));
    expect(w.open).toBe(false);
    expect(w.closesAt.toISOString()).toBe("2026-12-13T20:00:00.000Z");
  });

  it("is closed before confirmation and after cancellation", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    expect(chatWindow({ ...base, status: "open" }, now).open).toBe(false);
    expect(chatWindow({ ...base, status: "cancelled" }, now).open).toBe(false);
    expect(chatWindow({ ...base, status: "accepted" }, now).open).toBe(true);
  });
});

describe("queries", () => {
  it("loadMessages returns null when the table is missing (PGRST205)", async () => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      order: () => chain,
      limit: async () => ({ data: null, error: { code: "PGRST205", message: "no table" } }),
    };
    const supabase = { from: () => chain } as unknown as SupabaseClient;
    expect(await loadMessages(supabase, "a")).toBeNull();
  });

  it("sendMessage rejects empty and too long messages without calling the database", async () => {
    const supabase = {} as SupabaseClient;
    await expect(sendMessage(supabase, "a", "   ")).rejects.toThrow("Scrie un mesaj.");
    await expect(sendMessage(supabase, "a", "x".repeat(1001))).rejects.toThrow(/cel mult 1000/);
  });
});
