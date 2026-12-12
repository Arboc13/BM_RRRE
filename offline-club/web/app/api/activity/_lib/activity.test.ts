import { describe, expect, it } from "vitest";
import { getTemplate } from "@/lib/templates";
import {
  acceptTransition,
  canConfirm,
  chatClosesAt,
  classifyDbError,
  hourInZone,
  isPastActivity,
  isUuid,
  isValidConfirmCode,
  joinGroupDenial,
  myStatus,
  normalizeConfirmCode,
  parseConfirmCode,
  parseCreateActivity,
  parseFriendRequest,
  parseIsoDate,
  parseJoinGroup,
  safetyViolation,
  shareLinks,
  shareMessage,
  type ViewerContext,
} from "./activity";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const GROUP = "33333333-3333-4333-8333-333333333333";
const NOW = new Date("2026-12-12T12:00:00Z");

describe("isUuid", () => {
  it("accepts uuids and rejects anything else", () => {
    expect(isUuid(ME)).toBe(true);
    expect(isUuid("abc")).toBe(false);
    expect(isUuid(42)).toBe(false);
  });
});

describe("parseCreateActivity", () => {
  const person = {
    kind: "person",
    targetUserId: OTHER,
    templateKey: "board-games-night",
    startsAt: "2026-12-17T17:00:00Z",
  };

  it("parses a 1:1 proposal", () => {
    const r = parseCreateActivity(person, ME, NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.kind).toBe("person");
    expect(r.value.targetUserId).toBe(OTHER);
    expect(r.value.groupId).toBeNull();
    expect(r.value.template.key).toBe("board-games-night");
    expect(r.value.startsAt.toISOString()).toBe("2026-12-17T17:00:00.000Z");
    expect(r.value.placeName).toBeNull();
  });

  it("parses a group proposal and an optional place", () => {
    const r = parseCreateActivity(
      { kind: "group", groupId: GROUP, templateKey: "board-games-night", startsAt: "2026-12-17T19:00:00+02:00", placeName: " Cafeneaua X " },
      ME,
      NOW,
    );
    expect(r.ok && r.value.groupId).toBe(GROUP);
    expect(r.ok && r.value.placeName).toBe("Cafeneaua X");
  });

  it.each([
    [null, "Cererea nu este validă."],
    [{ ...person, kind: "date" }, "Tipul activității"],
    [{ ...person, targetUserId: undefined }, "Lipsește persoana"],
    [{ ...person, targetUserId: ME }, "doar cu tine"],
    [{ kind: "group", templateKey: "board-games-night", startsAt: person.startsAt }, "Lipsește grupul"],
    [{ ...person, templateKey: "nope" }, "nu există"],
    [{ ...person, templateKey: undefined }, "Lipsește tipul"],
    [{ ...person, startsAt: "mâine" }, "nu sunt valide"],
    [{ ...person, startsAt: "2026-12-17" }, "nu sunt valide"],
    [{ ...person, startsAt: "2026-12-11T12:00:00Z" }, "în trecut"],
    [{ ...person, startsAt: "2027-06-01T12:00:00Z" }, "cel mult"],
    [{ ...person, placeName: "x".repeat(121) }, "prea lung"],
  ])("rejects %j", (body, message) => {
    const r = parseCreateActivity(body, ME, NOW);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain(message);
  });

  it("tolerates a start a few minutes in the past", () => {
    expect(parseCreateActivity({ ...person, startsAt: "2026-12-12T11:55:00Z" }, ME, NOW).ok).toBe(true);
  });
});

describe("parseIsoDate / chatClosesAt", () => {
  it("needs date, time and an explicit offset", () => {
    expect(parseIsoDate("2026-12-17T19:00")).toBeNull();
    expect(parseIsoDate("2026-12-17T19:00:00")).toBeNull();
    expect(parseIsoDate("2026-12-17T17:00:00Z")?.toISOString()).toBe("2026-12-17T17:00:00.000Z");
    expect(parseIsoDate("2026-12-17T17:00:00.000Z")?.toISOString()).toBe("2026-12-17T17:00:00.000Z");
    expect(parseIsoDate("2026-12-17T19:00+02:00")?.toISOString()).toBe("2026-12-17T17:00:00.000Z");
    expect(parseIsoDate("2026-12-17T19:00:00+02:00")?.toISOString()).toBe("2026-12-17T17:00:00.000Z");
    expect(parseIsoDate("2026-13-45T99:00")).toBeNull();
    expect(parseIsoDate(123)).toBeNull();
  });

  it("closes the chat 24h after the start", () => {
    expect(chatClosesAt(new Date("2026-12-17T17:00:00Z")).toISOString()).toBe("2026-12-18T17:00:00.000Z");
  });
});

describe("safetyViolation", () => {
  const base = { kind: "person" as const, isFirstMeeting: true, startsAt: new Date("2026-12-17T17:00:00Z") }; // 19:00 Bucharest

  it("first meeting must be in a public place", () => {
    expect(safetyViolation({ ...base, template: getTemplate("cooking-at-home") })).toContain("loc public");
    expect(safetyViolation({ ...base, template: getTemplate("board-games-night") })).toBeNull();
  });

  it("after 22:00 (Bucharest) only online-friendly with someone new", () => {
    const late = new Date("2026-12-17T20:30:00Z"); // 22:30 Bucharest
    expect(hourInZone(late)).toBe(22);
    expect(safetyViolation({ ...base, startsAt: late, template: getTemplate("board-games-night") })).toContain("22:00");
    expect(safetyViolation({ ...base, startsAt: late, template: getTemplate("language-exchange-cafe") })).toBeNull();
  });

  it("does not apply to groups or to people you already met", () => {
    const late = new Date("2026-12-17T21:00:00Z");
    expect(safetyViolation({ ...base, kind: "group", startsAt: late, template: getTemplate("cooking-at-home") })).toBeNull();
    expect(safetyViolation({ ...base, isFirstMeeting: false, startsAt: late, template: getTemplate("cooking-at-home") })).toBeNull();
  });
});

describe("small bodies", () => {
  it("friend request", () => {
    expect(parseFriendRequest({ toUserId: OTHER }, ME)).toEqual({ ok: true, value: { toUserId: OTHER } });
    expect(parseFriendRequest({ toUserId: ME }, ME).ok).toBe(false);
    expect(parseFriendRequest({}, ME).ok).toBe(false);
  });

  it("join group", () => {
    expect(parseJoinGroup({ groupId: GROUP })).toEqual({ ok: true, value: { groupId: GROUP } });
    expect(parseJoinGroup({ groupId: "x" }).ok).toBe(false);
  });
});

describe("4-digit code", () => {
  it("normalizes and validates", () => {
    expect(normalizeConfirmCode(" 12 34 ")).toBe("1234");
    expect(normalizeConfirmCode("12-34")).toBe("1234");
    expect(normalizeConfirmCode(1234)).toBe("");
    expect(isValidConfirmCode("0042")).toBe(true);
    expect(isValidConfirmCode("123")).toBe(false);
    expect(isValidConfirmCode("12a4")).toBe(false);
  });

  it("parses the confirm body", () => {
    expect(parseConfirmCode({ code: "0 4 2 7" })).toEqual({ ok: true, value: { code: "0427" } });
    const bad = parseConfirmCode({ code: "12345" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.message).toBe("Codul are exact 4 cifre.");
  });
});

describe("status transitions", () => {
  const invited: ViewerContext = { status: "proposed", kind: "person", isCreator: false, isParticipant: true, isGroupMember: false };

  it("the invited person accepts a 1:1 proposal", () => {
    expect(acceptTransition(invited)).toEqual({ ok: true, value: { status: "accepted", joins: false } });
    expect(acceptTransition({ ...invited, status: "accepted" }).ok).toBe(true);
  });

  it("the creator, outsiders and finished activities can't accept", () => {
    expect(acceptTransition({ ...invited, isCreator: true }).ok).toBe(false);
    expect(acceptTransition({ ...invited, isParticipant: false }).ok).toBe(false);
    expect(acceptTransition({ ...invited, status: "verified" }).ok).toBe(false);
    expect(acceptTransition({ ...invited, status: "cancelled" }).ok).toBe(false);
  });

  it("a group member accepts by joining", () => {
    const member: ViewerContext = { status: "proposed", kind: "group", isCreator: false, isParticipant: false, isGroupMember: true };
    expect(acceptTransition(member)).toEqual({ ok: true, value: { status: "accepted", joins: true } });
    expect(acceptTransition({ ...member, isGroupMember: false }).ok).toBe(false);
  });

  it("codes can be entered only after acceptance", () => {
    expect(canConfirm({ status: "accepted", isParticipant: true }).ok).toBe(true);
    expect(canConfirm({ status: "verified", isParticipant: true }).ok).toBe(true);
    expect(canConfirm({ status: "proposed", isParticipant: true }).ok).toBe(false);
    expect(canConfirm({ status: "accepted", isParticipant: false }).ok).toBe(false);
    expect(canConfirm({ status: "cancelled", isParticipant: true }).ok).toBe(false);
  });

  it("derives the viewer status", () => {
    expect(myStatus({ ...invited, confirmed: false })).toBe("invited");
    expect(myStatus({ ...invited, status: "accepted", confirmed: false })).toBe("going");
    expect(myStatus({ ...invited, isCreator: true, confirmed: false })).toBe("proposer");
    expect(myStatus({ ...invited, confirmed: true })).toBe("confirmed");
    expect(myStatus({ ...invited, isParticipant: false, confirmed: false })).toBe("not_participant");
  });

  it("an activity is past 3h after it starts", () => {
    const start = new Date("2026-12-12T10:00:00Z");
    expect(isPastActivity(start, NOW)).toBe(false);
    expect(isPastActivity(start, new Date("2026-12-12T13:00:00Z"))).toBe(true);
  });
});

describe("joinGroupDenial / classifyDbError", () => {
  const ok = { womenOnly: false, myGender: "M", memberCount: 3, maxSize: 8, suspended: false };

  it("explains why a join is refused", () => {
    expect(joinGroupDenial(ok)).toBeNull();
    expect(joinGroupDenial({ ...ok, womenOnly: true })).toBe("Acest grup este doar pentru femei.");
    expect(joinGroupDenial({ ...ok, womenOnly: true, myGender: "F" })).toBeNull();
    expect(joinGroupDenial({ ...ok, womenOnly: true, myGender: null })).toBe("Acest grup este doar pentru femei.");
    expect(joinGroupDenial({ ...ok, memberCount: 8 })).toBe("Grupul este plin.");
    expect(joinGroupDenial({ ...ok, suspended: true })).toBe("Contul tău este suspendat.");
  });

  it("classifies Postgres errors", () => {
    expect(classifyDbError({ code: "42501" })).toBe("forbidden");
    expect(classifyDbError({ code: "23505" })).toBe("duplicate");
    expect(classifyDbError({ code: "XX000" })).toBe("other");
    expect(classifyDbError(null)).toBe("other");
  });
});

describe("share link", () => {
  it("contains place and Bucharest time", () => {
    const msg = shareMessage({ title: "Seară de board games", place: "Cafeneaua X", startsAt: new Date("2026-12-17T17:00:00Z") });
    expect(msg).toContain("„Seară de board games” la Cafeneaua X");
    expect(msg).toContain("19:00");
    expect(msg).toMatch(/joi/i);
    const links = shareLinks(msg);
    expect(links.sms.startsWith("sms:?&body=")).toBe(true);
    expect(links.mailto).toContain("mailto:?subject=");
    expect(decodeURIComponent(links.sms.split("body=")[1])).toBe(msg);
  });
});
