/**
 * POST /api/activity/join-group  body { groupId } -> { ok: true }
 * The DB (RLS + private.can_join_group) enforces women-only groups, full groups and
 * suspended users; we pre-check the same rules to return a precise Romanian message.
 */
import { badRequest, jsonError, notFound, readJson, withUser } from "@/lib/api/http";
import { classifyDbError, joinGroupDenial, parseJoinGroup } from "../_lib/activity";
import type { OkResponse } from "../_lib/types";

const ok = () => Response.json({ ok: true } satisfies OkResponse);
const forbidden = (message: string) => jsonError(403, "forbidden", message);

export const POST = withUser(async (req, { user, client }) => {
  const parsed = parseJoinGroup(await readJson(req));
  if (!parsed.ok) return badRequest(parsed.message);
  const { groupId } = parsed.value;

  const { data: group, error: groupError } = await client
    .from("groups")
    .select("id, women_only, max_size")
    .eq("id", groupId)
    .maybeSingle<{ id: string; women_only: boolean; max_size: number }>();
  if (groupError) throw groupError;
  if (!group) return notFound("Grupul nu există.");

  const members = await client.from("group_members").select("user_id").eq("group_id", groupId);
  if (members.error) throw members.error;
  const memberIds = (members.data as { user_id: string }[]).map((m) => m.user_id);
  if (memberIds.includes(user.id)) return ok();

  const { data: me, error: meError } = await client
    .from("profiles")
    .select("gender, suspended")
    .eq("id", user.id)
    .maybeSingle<{ gender: string | null; suspended: boolean }>();
  if (meError) throw meError;
  if (!me) return forbidden("Termină mai întâi înregistrarea.");

  const denial = joinGroupDenial({
    womenOnly: group.women_only,
    myGender: me.gender,
    memberCount: memberIds.length,
    maxSize: group.max_size,
    suspended: me.suspended,
  });
  if (denial) return forbidden(denial);

  const { error } = await client.from("group_members").insert({ group_id: groupId, user_id: user.id });
  if (error) {
    const kind = classifyDbError(error);
    if (kind === "duplicate") return ok();
    // Raced with another join (group just filled up) or a rule changed in between.
    if (kind === "forbidden") {
      return forbidden(group.women_only ? "Acest grup este doar pentru femei." : "Nu poți intra în acest grup.");
    }
    throw error;
  }
  return ok();
});
