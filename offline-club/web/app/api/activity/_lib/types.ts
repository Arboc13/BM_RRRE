/** Response shapes of /api/activity/** (shared by the route handlers and the /activity pages). */
import type { ActivityKind, ActivityStatus, MyStatus } from "./activity";

export interface ActivitySummary {
  id: string;
  title: string;
  templateKey: string | null;
  kind: ActivityKind;
  startsAt: string;
  placeName: string | null;
  status: ActivityStatus;
  groupId: string | null;
  /** Display names of the other participants. */
  withNames: string[];
  isCreator: boolean;
}

/** GET /api/activity */
export interface MyActivitiesResponse {
  upcoming: ActivitySummary[];
  past: ActivitySummary[];
}

export interface ParticipantView {
  userId: string;
  displayName: string;
  trustLevel: string | null;
  isMe: boolean;
  isCreator: boolean;
  confirmed: boolean;
}

/** GET /api/activity/{id} */
export interface ActivityDetailResponse {
  activity: {
    id: string;
    title: string;
    description: string | null;
    templateKey: string | null;
    kind: ActivityKind;
    startsAt: string;
    placeName: string | null;
    isPublicPlace: boolean;
    groupId: string | null;
    groupName: string | null;
    createdBy: string;
    status: ActivityStatus;
    chatClosesAt: string | null;
  };
  participants: ParticipantView[];
  me: {
    userId: string;
    status: MyStatus;
    isCreator: boolean;
    isParticipant: boolean;
    confirmed: boolean;
    canAccept: boolean;
    canConfirm: boolean;
  };
  /** My 4-digit code to show the others; null if I'm not a participant. */
  myCode: string | null;
  /** user ids of participants who entered someone else's code. */
  confirmedUserIds: string[];
  isPast: boolean;
}

export interface CreateActivityResponse {
  id: string;
}

export interface OkResponse {
  ok: true;
}

export interface AcceptResponse {
  status: ActivityStatus;
}

export interface ConfirmResponse {
  verified: boolean;
}
