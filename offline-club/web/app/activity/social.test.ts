import { describe, expect, it } from "vitest";
import type { ActivityCard } from "@/lib/activities";
import {
  canInviteTo,
  friendIds,
  friendshipWith,
  incomingRequests,
  inviteRows,
  pendingInvitesForMe,
  type FriendRequestRow,
  type InviteRow,
} from "./social";

const ME = "me";
const NOW = new Date("2026-12-12T12:00:00.000Z");

const fr = (from: string, to: string, status: FriendRequestRow["status"], created_at = "2026-12-10T10:00:00Z"): FriendRequestRow => ({
  id: `${from}-${to}-${status}`,
  from_user: from,
  to_user: to,
  status,
  created_at,
});

const card = (over: Partial<ActivityCard> = {}): ActivityCard => ({
  id: "a1",
  title: "Seară de board games",
  template_key: "board-games",
  category: "games",
  format: "group",
  status: "open",
  starts_at: "2026-12-12T18:00:00.000Z",
  duration_minutes: 120,
  cancel_deadline: "2026-12-12T15:00:00.000Z",
  min_participants: 2,
  max_participants: 4,
  women_only: false,
  place_id: null,
  place_name: null,
  place_kind: null,
  place_neighborhood: null,
  place_address: null,
  place_lat: null,
  place_lng: null,
  place_is_partner: null,
  joined_count: 2,
  i_joined: true,
  participants: [
    { id: ME, display_name: "Eu", trust_level: "new" },
    { id: "p2", display_name: "Ana", trust_level: "new" },
  ],
  ...over,
});

const inv = (over: Partial<InviteRow> = {}): InviteRow => ({
  id: "i1",
  activity_id: "a1",
  from_user: "f1",
  to_user: ME,
  status: "pending",
  created_at: "2026-12-12T10:00:00Z",
  ...over,
});

describe("friendshipWith", () => {
  it("is none without requests", () => {
    expect(friendshipWith([], ME, "x")).toEqual({ state: "none" });
  });
  it("is friends after an accepted request in either direction", () => {
    expect(friendshipWith([fr(ME, "x", "accepted")], ME, "x").state).toBe("friends");
    expect(friendshipWith([fr("x", ME, "accepted")], ME, "x").state).toBe("friends");
  });
  it("is outgoing for my pending request", () => {
    expect(friendshipWith([fr(ME, "x", "pending")], ME, "x").state).toBe("outgoing");
  });
  it("keeps showing a declined request of mine as sent (the decline is not revealed)", () => {
    expect(friendshipWith([fr(ME, "x", "declined")], ME, "x").state).toBe("outgoing");
  });
  it("is incoming with the request id when they asked me", () => {
    expect(friendshipWith([fr("x", ME, "pending")], ME, "x")).toEqual({ state: "incoming", requestId: "x-me-pending" });
  });
  it("lets me add someone whose request I declined", () => {
    expect(friendshipWith([fr("x", ME, "declined")], ME, "x").state).toBe("none");
  });
  it("ignores requests between other people", () => {
    expect(friendshipWith([fr("y", "x", "accepted")], ME, "x").state).toBe("none");
  });
  it("prefers friends over a stale pending request", () => {
    expect(friendshipWith([fr(ME, "x", "pending"), fr("x", ME, "accepted")], ME, "x").state).toBe("friends");
  });
});

describe("friendIds / incomingRequests", () => {
  const rows = [
    fr(ME, "a", "accepted"),
    fr("b", ME, "accepted"),
    fr("c", ME, "pending", "2026-12-11T10:00:00Z"),
    fr("d", ME, "pending", "2026-12-12T10:00:00Z"),
    fr("e", ME, "declined"),
    fr(ME, "f", "pending"),
    fr("a", ME, "pending"),
  ];
  it("lists accepted friends once", () => {
    expect([...friendIds(rows, ME)].sort()).toEqual(["a", "b"]);
  });
  it("lists pending requests to me, newest first, skipping existing friends", () => {
    expect(incomingRequests(rows, ME).map((r) => r.from_user)).toEqual(["d", "c"]);
  });
});

describe("canInviteTo", () => {
  it("allows a joined, upcoming activity with seats left", () => {
    expect(canInviteTo(card(), NOW)).toBe(true);
    expect(canInviteTo(card({ status: "confirmed" }), NOW)).toBe(true);
  });
  it("refuses when not joined, full, started, cancelled or verified", () => {
    expect(canInviteTo(card({ i_joined: false }), NOW)).toBe(false);
    expect(canInviteTo(card({ joined_count: 4 }), NOW)).toBe(false);
    expect(canInviteTo(card({ starts_at: "2026-12-12T11:00:00.000Z" }), NOW)).toBe(false);
    expect(canInviteTo(card({ status: "cancelled" }), NOW)).toBe(false);
    expect(canInviteTo(card({ status: "verified" }), NOW)).toBe(false);
  });
});

describe("inviteRows", () => {
  const friends = [
    { id: "f1", display_name: "Bianca", gender: "F" },
    { id: "f2", display_name: "Andrei", gender: "M" },
    { id: "p2", display_name: "Ana", gender: "F" },
    { id: "f3", display_name: "Cezar", gender: null },
  ];
  it("marks each friend as invitable, sent or already joined, sorted by name", () => {
    const sent = [inv({ from_user: ME, to_user: "f2", status: "declined" })];
    expect(inviteRows(friends, card(), sent, ME).map((r) => [r.friend.id, r.state])).toEqual([
      ["p2", "joined"],
      ["f2", "sent"],
      ["f1", "invitable"],
      ["f3", "invitable"],
    ]);
  });
  it("shows a pending invite as sent", () => {
    const sent = [inv({ from_user: ME, to_user: "f1" })];
    expect(inviteRows(friends, card(), sent, ME).find((r) => r.friend.id === "f1")?.state).toBe("sent");
  });
  it("ignores invites sent by someone else", () => {
    const sent = [inv({ from_user: "zz", to_user: "f1" })];
    expect(inviteRows(friends, card(), sent, ME).find((r) => r.friend.id === "f1")?.state).toBe("invitable");
  });
  it("keeps women-only activities for women", () => {
    const rows = inviteRows(friends, card({ women_only: true }), [], ME);
    expect(rows.find((r) => r.friend.id === "f2")?.state).toBe("not_allowed");
    expect(rows.find((r) => r.friend.id === "f3")?.state).toBe("not_allowed");
    expect(rows.find((r) => r.friend.id === "f1")?.state).toBe("invitable");
  });
});

describe("pendingInvitesForMe", () => {
  const cards = new Map([
    ["a1", card({ i_joined: false })],
    ["a2", card({ id: "a2", i_joined: false, joined_count: 4 })],
    ["a3", card({ id: "a3", i_joined: true })],
  ]);
  it("keeps pending invites to me for activities I can still join, one per activity", () => {
    const rows = [
      inv({ id: "i1", from_user: "f1" }),
      inv({ id: "i2", from_user: "f2", created_at: "2026-12-12T11:00:00Z" }),
      inv({ id: "i3", activity_id: "a2" }),
      inv({ id: "i4", activity_id: "a3" }),
      inv({ id: "i5", activity_id: "gone" }),
      inv({ id: "i6", status: "declined", activity_id: "a1" }),
      inv({ id: "i7", to_user: "other" }),
    ];
    const out = pendingInvitesForMe(rows, cards, ME, NOW);
    expect(out).toHaveLength(1);
    expect(out[0].inviteId).toBe("i2");
    expect(out[0].card.id).toBe("a1");
    expect(out[0].fromUserIds).toEqual(["f2", "f1"]);
  });
});
