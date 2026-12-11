/**
 * Server-only Supabase helpers for route handlers. Never import this from a client component:
 * it reads SUPABASE_SERVICE_ROLE_KEY.
 *
 * Auth model (no @supabase/ssr): the browser keeps the session via supabase-js and sends
 * `Authorization: Bearer <access_token>` (see lib/auth/fetch.ts). Route handlers turn that
 * token into a user plus an RLS-scoped client with getRequestUser().
 */
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}. Copy offline-club/.env.example to offline-club/web/.env.local and fill it in.`);
  }
  return value;
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } } as const;

/** Bypasses RLS. Use only for trusted server work: scoring, daily_suggestions, trust_score, moderation. */
export function getServiceClient(): SupabaseClient {
  return createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), noSession);
}

/** Acts as the user: every query goes through RLS with their JWT. */
export function getUserClient(accessToken: string): SupabaseClient {
  return createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    ...noSession,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}

export function bearerToken(req: Request): string | null {
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

export interface RequestUser {
  user: User;
  /** RLS-scoped client acting as this user. */
  client: SupabaseClient;
  accessToken: string;
}

/** Resolves the caller from the Bearer token, or null if missing/invalid. */
export async function getRequestUser(req: Request): Promise<RequestUser | null> {
  const accessToken = bearerToken(req);
  if (!accessToken) return null;
  const client = getUserClient(accessToken);
  const { data, error } = await client.auth.getUser(accessToken);
  if (error || !data.user) return null;
  return { user: data.user, client, accessToken };
}
