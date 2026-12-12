import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { submitCode } from "./data";

const rpcError = (code: string, message: string) =>
  ({ rpc: async () => ({ data: null, error: { code, message } }) }) as unknown as SupabaseClient;

describe("submitCode", () => {
  it("shows the database's code-window message (P0001) as is", async () => {
    const msg = "Codul se poate introduce cu cel mult 30 de minute înainte de începerea activității.";
    await expect(submitCode(rpcError("P0001", msg), "a", "1234")).rejects.toThrow(msg);
  });

  it("keeps the generic message for other errors", async () => {
    await expect(submitCode(rpcError("XX000", "internal detail"), "a", "1234")).rejects.toThrow(
      "Nu am putut verifica codul. Încearcă din nou.",
    );
  });
});
