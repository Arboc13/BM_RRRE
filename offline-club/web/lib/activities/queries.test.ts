import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { loadSuggestions } from "./queries";

/** Minimal client: rpc results by name, and an empty activity_suggestions table. */
function client(rpcErrors: Record<string, { code: string; message: string } | null>) {
  const query = {
    select: () => query,
    eq: () => query,
    order: () => Promise.resolve({ data: [], error: null }),
  };
  return {
    rpc: (name: string) => Promise.resolve({ data: null, error: rpcErrors[name] ?? null }),
    from: () => query,
  } as unknown as SupabaseClient;
}

describe("loadSuggestions", () => {
  it("throws when ensure_my_suggestions fails", async () => {
    const error = { code: "57014", message: "canceling statement due to statement timeout" };
    await expect(loadSuggestions(client({ ensure_my_suggestions: error }), "2026-12-12")).rejects.toBe(error);
  });

  it("continues when ensure_my_suggestions does not exist (PGRST202)", async () => {
    const error = { code: "PGRST202", message: "Could not find the function" };
    await expect(loadSuggestions(client({ ensure_my_suggestions: error }), "2026-12-12")).resolves.toEqual([]);
  });
});
