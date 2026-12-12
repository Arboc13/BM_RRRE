/** Client-side fetch that attaches the current Supabase access token as a Bearer header. */
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ApiError } from "@/lib/api/http";

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const { data } = await getSupabaseBrowserClient().auth.getSession();
  const headers = new Headers(init.headers);
  if (data.session) headers.set("Authorization", `Bearer ${data.session.access_token}`);
  // Only JSON strings; FormData/Blob/URLSearchParams get their Content-Type from fetch itself.
  if (typeof init.body === "string" && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(input, { ...init, headers });
}

/** authFetch + JSON. Throws an Error whose message is the API's Romanian message. */
export async function authJson<T>(input: string, init: RequestInit = {}): Promise<T> {
  const res = await authFetch(input, init);
  const body = (await res.json().catch(() => null)) as T | ApiError | null;
  if (!res.ok) {
    const message = (body as ApiError | null)?.error?.message ?? "A apărut o eroare. Încearcă din nou.";
    throw new Error(message);
  }
  return body as T;
}
