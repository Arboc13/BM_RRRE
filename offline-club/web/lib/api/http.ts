/**
 * Shared JSON conventions for route handlers.
 * Success: the payload itself. Failure: `{ error: { code, message } }` with a Romanian message
 * that the UI can show as-is.
 */
import { connection } from "next/server";
import { getRequestUser, type RequestUser } from "@/lib/supabase/server";

export interface ApiError {
  error: { code: string; message: string };
}

export function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } } satisfies ApiError, { status });
}

export const unauthorized = () => jsonError(401, "unauthorized", "Trebuie să fii autentificat.");
export const badRequest = (message: string, code = "bad_request") => jsonError(400, code, message);
export const notFound = (message = "Nu am găsit ce căutai.") => jsonError(404, "not_found", message);

/** Logs the real error server-side and returns a generic 500 (never leaks DB details). */
export function serverError(context: string, err: unknown): Response {
  console.error(`[api] ${context}:`, err);
  return jsonError(500, "server_error", "A apărut o eroare. Încearcă din nou.");
}

/**
 * Wraps a handler that needs a logged-in user:
 *   export const POST = withUser(async (req, { user, client }) => Response.json(...));
 */
export function withUser<Ctx = unknown>(
  handler: (req: Request, auth: RequestUser, ctx: Ctx) => Promise<Response>,
): (req: Request, ctx: Ctx) => Promise<Response> {
  return async (req, ctx) => {
    // Mark the route as dynamic before anything can throw: under Cache Components, Next's
    // prerender bail-out must propagate, not be caught (and logged) by the try blocks below.
    await connection();
    let auth: RequestUser | null;
    try {
      auth = await getRequestUser(req);
    } catch (err) {
      return serverError("auth", err);
    }
    if (!auth) return unauthorized();
    try {
      return await handler(req, auth, ctx);
    } catch (err) {
      return serverError(new URL(req.url).pathname, err);
    }
  };
}

/** Parses a JSON body; returns null when it is missing or invalid. */
export async function readJson<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}
