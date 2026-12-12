import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { submitCode } from "./data";

function mockRpc(result: { data?: unknown; error: { code?: string; message: string } | null }): SupabaseClient {
  return { rpc: async () => result } as unknown as SupabaseClient;
}

describe("submitCode", () => {
  it("returns true on a matching code and false otherwise", async () => {
    expect(await submitCode(mockRpc({ data: true, error: null }), "a1", "1234")).toBe(true);
    expect(await submitCode(mockRpc({ data: false, error: null }), "a1", "9999")).toBe(false);
  });

  it("shows the database Romanian message for P0001 (code window) and P0429 (rate limit)", async () => {
    const windowMsg = "Codul se poate introduce cu cel mult 30 de minute înainte de începerea activității.";
    const rateMsg = "Prea multe încercări greșite. Încearcă mai târziu.";
    await expect(submitCode(mockRpc({ error: { code: "P0001", message: windowMsg } }), "a1", "1234")).rejects.toThrow(windowMsg);
    await expect(submitCode(mockRpc({ error: { code: "P0429", message: rateMsg } }), "a1", "1234")).rejects.toThrow(rateMsg);
  });

  it("maps known SQL errors and falls back to a generic message", async () => {
    await expect(submitCode(mockRpc({ error: { code: "42501", message: "forbidden" } }), "a1", "1234")).rejects.toThrow(
      "Nu ești înscris la această activitate.",
    );
    await expect(submitCode(mockRpc({ error: { code: "22023", message: "cancelled" } }), "a1", "1234")).rejects.toThrow(
      "Activitatea a fost anulată.",
    );
    await expect(submitCode(mockRpc({ error: { code: "XX000", message: "internal" } }), "a1", "1234")).rejects.toThrow(
      "Nu am putut verifica codul. Încearcă din nou.",
    );
  });
});
