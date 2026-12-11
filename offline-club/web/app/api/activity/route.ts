/**
 * GET  /api/activity  -> MyActivitiesResponse (my activities, upcoming / past)
 * POST /api/activity  body { kind, targetUserId?, groupId?, templateKey, startsAt, placeName? } -> 201 { id }
 */
import { badRequest, jsonError, notFound, readJson, withUser } from "@/lib/api/http";
import {
  chatClosesAt,
  classifyDbError,
  isPastActivity,
  parseCreateActivity,
  safetyViolation,
} from "./_lib/activity";
import {
  ACTIVITY_COLUMNS,
  UNKNOWN_NAME,
  isFirstMeeting,
  kindOf,
  loadPublicProfiles,
  type ActivityRow,
} from "./_lib/db";
import type { ActivitySummary, CreateActivityResponse, MyActivitiesResponse } from "./_lib/types";

const forbidden = (message: string) => jsonError(403, "forbidden", message);

export const GET = withUser(async (_req, { user, client }) => {
  const mine = await client.from("activity_participants").select("activity_id").eq("user_id", user.id);
  if (mine.error) throw mine.error;
  const ids = (mine.data as { activity_id: string }[]).map((r) => r.activity_id);
  if (ids.length === 0) return Response.json({ upcoming: [], past: [] } satisfies MyActivitiesResponse);

  const { data, error } = await client
    .from("activities")
    .select(ACTIVITY_COLUMNS)
    .in("id", ids)
    .neq("status", "cancelled")
    .order("starts_at", { ascending: true });
  if (error) throw error;
  const activities = data as ActivityRow[];

  const parts = await client.from("activity_participants").select("activity_id, user_id").in("activity_id", ids);
  if (parts.error) throw parts.error;
  const participantRows = parts.data as { activity_id: string; user_id: string }[];
  const profiles = await loadPublicProfiles(
    client,
    participantRows.map((p) => p.user_id).filter((id) => id !== user.id),
  );

  const now = new Date();
  const result: MyActivitiesResponse = { upcoming: [], past: [] };
  for (const a of activities) {
    const summary: ActivitySummary = {
      id: a.id,
      title: a.title,
      templateKey: a.template_key,
      kind: kindOf(a),
      startsAt: a.starts_at,
      placeName: a.place_name,
      status: a.status,
      groupId: a.group_id,
      isCreator: a.created_by === user.id,
      withNames: participantRows
        .filter((p) => p.activity_id === a.id && p.user_id !== user.id)
        .map((p) => profiles.get(p.user_id)?.display_name ?? UNKNOWN_NAME),
    };
    if (isPastActivity(new Date(a.starts_at), now)) result.past.push(summary);
    else result.upcoming.push(summary);
  }
  result.past.reverse(); // most recent first
  return Response.json(result);
});

export const POST = withUser(async (req, { user, client }) => {
  const parsed = parseCreateActivity(await readJson(req), user.id, new Date());
  if (!parsed.ok) return badRequest(parsed.message);
  const input = parsed.value;

  const { data: me, error: meError } = await client
    .from("profiles")
    .select("suspended")
    .eq("id", user.id)
    .maybeSingle<{ suspended: boolean }>();
  if (meError) throw meError;
  if (!me) return forbidden("Termină mai întâi înregistrarea.");
  if (me.suspended) return forbidden("Contul tău este suspendat.");

  if (input.kind === "person") {
    // public_profiles hides suspended users and anyone blocked in either direction.
    const profiles = await loadPublicProfiles(client, [input.targetUserId!]);
    if (!profiles.has(input.targetUserId!)) return notFound("Persoana nu este disponibilă.");

    const violation = safetyViolation({
      kind: "person",
      template: input.template,
      startsAt: input.startsAt,
      isFirstMeeting: await isFirstMeeting(client, user.id, input.targetUserId!),
    });
    if (violation) return badRequest(violation, "safety_rule");
  } else {
    const group = await client.from("groups").select("id").eq("id", input.groupId!).maybeSingle();
    if (group.error) throw group.error;
    if (!group.data) return notFound("Grupul nu există.");
    const member = await client
      .from("group_members")
      .select("user_id")
      .eq("group_id", input.groupId!)
      .eq("user_id", user.id)
      .maybeSingle();
    if (member.error) throw member.error;
    if (!member.data) return forbidden("Intră mai întâi în grup ca să propui o activitate.");
  }

  const { data: created, error: insertError } = await client
    .from("activities")
    .insert({
      title: input.template.title_ro,
      template_key: input.template.key,
      starts_at: input.startsAt.toISOString(),
      place_name: input.placeName,
      is_public_place: input.template.isPublicPlace,
      group_id: input.groupId,
      created_by: user.id,
      status: "proposed",
      chat_closes_at: chatClosesAt(input.startsAt).toISOString(),
    })
    .select("id")
    .single<{ id: string }>();
  if (insertError) {
    if (classifyDbError(insertError) === "forbidden") return forbidden("Nu poți propune această activitate.");
    throw insertError;
  }
  // The creator is added as a participant by a DB trigger. For 1:1, invite the target.
  if (input.kind === "person") {
    const { error } = await client
      .from("activity_participants")
      .insert({ activity_id: created.id, user_id: input.targetUserId });
    if (error) {
      await client.from("activities").delete().eq("id", created.id);
      if (classifyDbError(error) === "forbidden") return forbidden("Nu poți propune o activitate acestei persoane.");
      throw error;
    }
  }

  return Response.json({ id: created.id } satisfies CreateActivityResponse, { status: 201 });
});
