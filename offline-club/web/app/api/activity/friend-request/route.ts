/**
 * POST /api/activity/friend-request  body { toUserId } -> { ok: true }
 * Idempotent: an existing pending request or friendship is also { ok: true }. If the other
 * person already sent me a request, sending one back accepts theirs.
 */
import { badRequest, jsonError, notFound, readJson, withUser } from "@/lib/api/http";
import { classifyDbError, parseFriendRequest } from "../_lib/activity";
import { loadPublicProfiles } from "../_lib/db";
import type { OkResponse } from "../_lib/types";

const ok = () => Response.json({ ok: true } satisfies OkResponse);

interface FriendRequestRow {
  id: string;
  from_user: string;
  to_user: string;
  status: "pending" | "accepted" | "declined";
}

export const POST = withUser(async (req, { user, client }) => {
  const parsed = parseFriendRequest(await readJson(req), user.id);
  if (!parsed.ok) return badRequest(parsed.message);
  const { toUserId } = parsed.value;

  // public_profiles hides suspended users and anyone blocked in either direction.
  const profiles = await loadPublicProfiles(client, [toUserId]);
  if (!profiles.has(toUserId)) return notFound("Persoana nu este disponibilă.");

  const { data, error } = await client
    .from("friend_requests")
    .select("id, from_user, to_user, status")
    .or(
      `and(from_user.eq.${user.id},to_user.eq.${toUserId}),and(from_user.eq.${toUserId},to_user.eq.${user.id})`,
    );
  if (error) throw error;
  const existing = data as FriendRequestRow[];

  if (existing.some((r) => r.status === "accepted")) return ok();
  if (existing.some((r) => r.from_user === user.id && r.status === "pending")) return ok();

  const incoming = existing.find((r) => r.from_user === toUserId && r.status === "pending");
  if (incoming) {
    const { error: updateError } = await client
      .from("friend_requests")
      .update({ status: "accepted" })
      .eq("id", incoming.id);
    if (updateError) throw updateError;
    return ok();
  }

  const { error: insertError } = await client
    .from("friend_requests")
    .insert({ from_user: user.id, to_user: toUserId, status: "pending" });
  if (insertError) {
    const kind = classifyDbError(insertError);
    if (kind === "duplicate") return ok();
    if (kind === "forbidden") return jsonError(403, "forbidden", "Nu poți trimite o cerere acestei persoane.");
    throw insertError;
  }
  return ok();
});
