/**
 * Pure helpers for the activity API and pages (OC11): request validation, status
 * transitions, 4-digit code format, safety rules and the "send to a friend" link.
 * No I/O and no real clock: `now` is always passed in.
 */
import { getTemplate, isLateNightHour, type ActivityTemplate } from "@/lib/templates";

export type ActivityStatus = "proposed" | "accepted" | "verified" | "cancelled";
export type ActivityKind = "person" | "group";

/** Local time zone of the pilot; used for the late-night rule and for display. */
export const TIME_ZONE = "Europe/Bucharest";
export const CHAT_OPEN_HOURS = 24;
/** An activity counts as "upcoming" until this long after it starts. */
export const ACTIVITY_DURATION_HOURS = 3;
/** How far ahead an activity may be scheduled. */
export const MAX_DAYS_AHEAD = 60;
/** Small tolerance for clocks / the time it takes to fill the form. */
const PAST_TOLERANCE_MS = 15 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; message: string };

const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------
// POST /api/activity
// ---------------------------------------------------------------------------

export interface CreateActivityInput {
  kind: ActivityKind;
  targetUserId: string | null;
  groupId: string | null;
  template: ActivityTemplate;
  startsAt: Date;
  placeName: string | null;
}

/** Validates the body of POST /api/activity. */
export function parseCreateActivity(body: unknown, userId: string, now: Date): Parsed<CreateActivityInput> {
  if (!isObject(body)) return fail("Cererea nu este validă.");
  const { kind, targetUserId, groupId, templateKey, startsAt, placeName } = body;

  if (kind !== "person" && kind !== "group") return fail("Tipul activității trebuie să fie „person” sau „group”.");

  let target: string | null = null;
  let group: string | null = null;
  if (kind === "person") {
    if (!isUuid(targetUserId)) return fail("Lipsește persoana cu care propui activitatea.");
    if (targetUserId.toLowerCase() === userId.toLowerCase()) return fail("Nu poți propune o activitate doar cu tine.");
    target = targetUserId;
  } else {
    if (!isUuid(groupId)) return fail("Lipsește grupul pentru activitate.");
    group = groupId;
  }

  if (typeof templateKey !== "string" || templateKey.length === 0) return fail("Lipsește tipul de activitate.");
  let template: ActivityTemplate;
  try {
    template = getTemplate(templateKey);
  } catch {
    return fail("Tipul de activitate nu există.");
  }

  const start = parseIsoDate(startsAt);
  if (!start) return fail("Data și ora activității nu sunt valide.");
  if (start.getTime() < now.getTime() - PAST_TOLERANCE_MS) return fail("Activitatea nu poate fi în trecut.");
  if (start.getTime() > now.getTime() + MAX_DAYS_AHEAD * 24 * HOUR_MS) {
    return fail(`Activitatea poate fi programată cel mult cu ${MAX_DAYS_AHEAD} de zile înainte.`);
  }

  let place: string | null = null;
  if (placeName !== undefined && placeName !== null) {
    if (typeof placeName !== "string" || placeName.trim().length > 120) return fail("Numele locului este prea lung.");
    place = placeName.trim() || null;
  }

  return { ok: true, value: { kind, targetUserId: target, groupId: group, template, startsAt: start, placeName: place } };
}

/**
 * Accepts ISO 8601 strings with a date, a time and an explicit offset ("Z" or "±HH:MM"),
 * e.g. "2026-12-17T19:00:00+02:00" or Date#toISOString(). Without an offset `new Date()`
 * would read the time in the server's zone (UTC), shifting the activity by 2-3 hours.
 */
export function parseIsoDate(value: unknown): Date | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function chatClosesAt(startsAt: Date): Date {
  return new Date(startsAt.getTime() + CHAT_OPEN_HOURS * HOUR_MS);
}

/** Hour (0-23) of `date` in `timeZone`. */
export function hourInZone(date: Date, timeZone = TIME_ZONE): number {
  const text = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone }).format(date);
  return Number(text) % 24;
}

/**
 * Safety rules from the spec for a 1:1 activity with someone new:
 * only public places, and after 22:00 only online-friendly activities.
 * Returns a Romanian message when the proposal breaks a rule, else null.
 */
export function safetyViolation(input: {
  kind: ActivityKind;
  template: ActivityTemplate;
  startsAt: Date;
  isFirstMeeting: boolean;
}): string | null {
  if (input.kind !== "person" || !input.isFirstMeeting) return null;
  if (!input.template.isPublicPlace && !input.template.onlineFriendly) {
    return "Prima activitate cu cineva nou are loc doar într-un loc public.";
  }
  if (isLateNightHour(hourInZone(input.startsAt)) && !input.template.onlineFriendly) {
    return "După ora 22:00, cu cineva nou poți propune doar activități de grup sau online.";
  }
  return null;
}

// ---------------------------------------------------------------------------
// Other bodies
// ---------------------------------------------------------------------------

export function parseFriendRequest(body: unknown, userId: string): Parsed<{ toUserId: string }> {
  if (!isObject(body) || !isUuid(body.toUserId)) return fail("Lipsește persoana căreia îi trimiți cererea.");
  if (body.toUserId.toLowerCase() === userId.toLowerCase()) return fail("Nu îți poți trimite o cerere ție.");
  return { ok: true, value: { toUserId: body.toUserId } };
}

export function parseJoinGroup(body: unknown): Parsed<{ groupId: string }> {
  if (!isObject(body) || !isUuid(body.groupId)) return fail("Lipsește grupul.");
  return { ok: true, value: { groupId: body.groupId } };
}

/** Removes spaces/dashes the user may type ("12 34"). */
export function normalizeConfirmCode(value: unknown): string {
  return typeof value === "string" ? value.replace(/[\s-]/g, "") : "";
}

export function isValidConfirmCode(value: string): boolean {
  return /^[0-9]{4}$/.test(value);
}

export function parseConfirmCode(body: unknown): Parsed<{ code: string }> {
  const code = normalizeConfirmCode(isObject(body) ? body.code : undefined);
  if (!isValidConfirmCode(code)) return fail("Codul are exact 4 cifre.");
  return { ok: true, value: { code } };
}

// ---------------------------------------------------------------------------
// Status transitions
// ---------------------------------------------------------------------------

export interface ViewerContext {
  status: ActivityStatus;
  kind: ActivityKind;
  isCreator: boolean;
  isParticipant: boolean;
  /** For group activities: the viewer belongs to the group. */
  isGroupMember: boolean;
}

/**
 * Who may accept: the invited person (1:1) or any group member other than the
 * creator (group; accepting also adds them as a participant).
 * Returns the new status, or a Romanian error message.
 */
export function acceptTransition(ctx: ViewerContext): Parsed<{ status: ActivityStatus; joins: boolean }> {
  if (ctx.status === "cancelled") return fail("Activitatea a fost anulată.");
  if (ctx.status === "verified") return fail("Activitatea a avut deja loc și a fost confirmată.");
  if (ctx.isCreator) return fail("Tu ai propus activitatea; așteaptă să o accepte ceilalți.");
  if (ctx.kind === "person") {
    if (!ctx.isParticipant) return fail("Nu ești invitat la această activitate.");
    return { ok: true, value: { status: "accepted", joins: false } };
  }
  if (!ctx.isParticipant && !ctx.isGroupMember) return fail("Intră mai întâi în grup.");
  return { ok: true, value: { status: "accepted", joins: !ctx.isParticipant } };
}

export function canConfirm(ctx: Pick<ViewerContext, "status" | "isParticipant">): Parsed<null> {
  if (!ctx.isParticipant) return fail("Nu participi la această activitate.");
  if (ctx.status === "cancelled") return fail("Activitatea a fost anulată.");
  if (ctx.status === "proposed") return fail("Activitatea trebuie acceptată înainte de confirmare.");
  return { ok: true, value: null };
}

/** Per-viewer status shown in the UI. */
export type MyStatus = "proposer" | "invited" | "going" | "confirmed" | "not_participant";

export function myStatus(ctx: ViewerContext & { confirmed: boolean }): MyStatus {
  if (!ctx.isParticipant) return "not_participant";
  if (ctx.confirmed) return "confirmed";
  if (ctx.isCreator) return "proposer";
  return ctx.status === "proposed" ? "invited" : "going";
}

export const STATUS_LABELS_RO: Record<ActivityStatus, string> = {
  proposed: "Propusă",
  accepted: "Acceptată",
  verified: "Verificată",
  cancelled: "Anulată",
};

export const MY_STATUS_LABELS_RO: Record<MyStatus, string> = {
  proposer: "Ai propus-o tu",
  invited: "Ești invitat",
  going: "Participi",
  confirmed: "Ai confirmat codul",
  not_participant: "Nu participi încă",
};

export function isPastActivity(startsAt: Date, now: Date): boolean {
  return now.getTime() >= startsAt.getTime() + ACTIVITY_DURATION_HOURS * HOUR_MS;
}

export function hasStarted(startsAt: Date, now: Date): boolean {
  return now.getTime() >= startsAt.getTime();
}

// ---------------------------------------------------------------------------
// Group join and DB errors
// ---------------------------------------------------------------------------

/** Mirrors private.can_join_group so the user gets a precise Romanian reason. */
export function joinGroupDenial(input: {
  womenOnly: boolean;
  myGender: string | null;
  memberCount: number;
  maxSize: number;
  suspended: boolean;
}): string | null {
  if (input.suspended) return "Contul tău este suspendat.";
  if (input.womenOnly && input.myGender !== "F") return "Acest grup este doar pentru femei.";
  if (input.memberCount >= input.maxSize) return "Grupul este plin.";
  return null;
}

export type DbErrorKind = "forbidden" | "duplicate" | "other";

/** Postgres error codes as returned by PostgREST. */
export function classifyDbError(error: { code?: string } | null | undefined): DbErrorKind {
  if (!error) return "other";
  if (error.code === "42501") return "forbidden"; // RLS / privilege violation
  if (error.code === "23505") return "duplicate";
  return "other";
}

// ---------------------------------------------------------------------------
// Display and the "send to a friend" link
// ---------------------------------------------------------------------------

export function formatWhenRo(date: Date, timeZone = TIME_ZONE): string {
  return new Intl.DateTimeFormat("ro-RO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(date);
}

export function shareMessage(input: { title: string; place: string | null; startsAt: Date }): string {
  const where = input.place ? ` la ${input.place}` : "";
  return `Sunt la „${input.title}”${where}, ${formatWhenRo(input.startsAt)}. Îți trimit ca să știi unde sunt. (Offline Club)`;
}

export function shareLinks(message: string): { sms: string; mailto: string } {
  const body = encodeURIComponent(message);
  return {
    sms: `sms:?&body=${body}`,
    mailto: `mailto:?subject=${encodeURIComponent("Unde sunt – Offline Club")}&body=${body}`,
  };
}
