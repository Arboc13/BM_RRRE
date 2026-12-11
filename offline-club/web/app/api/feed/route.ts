/**
 * GET /api/feed: today's 10 suggestions (Europe/Bucharest day), persisted in daily_suggestions so
 * the feed stays the same all day. Response: FeedResponse (see cards.ts). Never returns
 * screen-time numbers, exact coordinates or the numeric trust score.
 */
import { connection } from 'next/server';
import { jsonError, withUser } from '@/lib/api/http';
import { getServiceClient } from '@/lib/supabase/server';
import { buildCards, picksFromRows, selectPicks, toSuggestionRows, type FeedContext, type FeedResponse } from './cards';
import { loadFeedContext, loadSuggestionRows } from './load';

const UNIQUE_VIOLATION = '23505';

const respond = (ctx: FeedContext, cards: FeedResponse['cards']) =>
  Response.json({ day: ctx.day, cards, done: false } satisfies FeedResponse, {
    headers: { 'Cache-Control': 'private, no-store' },
  });

const handler = withUser(async (_req, { user }) => {
  const db = getServiceClient();
  const ctx = await loadFeedContext(db, user.id, new Date());
  if (ctx === 'incomplete') {
    return jsonError(409, 'profile_incomplete', 'Completează-ți profilul ca să primești sugestii.');
  }
  if (ctx === 'suspended') {
    return jsonError(403, 'suspended', 'Contul tău este suspendat. Scrie-ne dacă crezi că e o greșeală.');
  }

  const stored = await loadSuggestionRows(db, user.id, ctx.day);
  if (stored.length) return respond(ctx, buildCards(ctx, picksFromRows(ctx, stored)));

  const cards = buildCards(ctx, selectPicks(ctx));
  if (cards.length) {
    const { error } = await db.from('daily_suggestions').insert(toSuggestionRows(user.id, ctx.day, cards));
    if (error) {
      // Another request (e.g. a second tab) saved today's feed first: serve that one.
      if ((error as { code?: string }).code !== UNIQUE_VIOLATION) throw error;
      const winner = await loadSuggestionRows(db, user.id, ctx.day);
      return respond(ctx, buildCards(ctx, picksFromRows(ctx, winner)));
    }
  }
  return respond(ctx, cards);
});

/** Per-request only: wait for a real request before withUser reads headers (Cache Components). */
export async function GET(req: Request, ctx: unknown): Promise<Response> {
  await connection();
  return handler(req, ctx);
}
