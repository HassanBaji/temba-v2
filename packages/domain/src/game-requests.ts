import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { formatOvrFromTenths } from "./football-ovr";
import { displayLabelFromStoredBand } from "./level-bands";
import { tenthsToLevelBand } from "./level-range";
import { levelRangeRequestRowMeta } from "./level-range-request";
import {
  heldSeatLabel,
  seatHoldRemainingLabel,
  seatHoldRequestDetail,
  seatHoldRequestRowMeta,
  type HeldSeat,
  type SeatHoldRequestRow,
} from "./seat-hold-request";

export type OrganizerRequestKind = "level_range" | "seat_hold" | "game_join";

/** One row of the Organizer's Requests queue on a Game (design "Join via link" 2a). */
export type OrganizerRequest = {
  id: string;
  kind: OrganizerRequestKind;
  name: string;
  image: string | null;
  meta: string;
  /** The requester's band beside their name, `C−`, or their OVR on football, `72`. */
  level: string | null;
  /** What they asked for, in a sentence or two. */
  detail: string;
  /** `held 21h` while a Seat hold runs. */
  held: string | null;
};

export type GameRequestsInput = {
  pendingLevelRangeRequests: {
    id: string;
    levelTenths: number | null;
    provisional: boolean;
    createdAt: Date | string;
    user: { id: string; name: string | null; image: string | null };
    heldSeat?: HeldSeat | null;
  }[];
  pendingSeatHolds?: SeatHoldRequestRow[];
  /** Waiting on a Game that requires approval (ADR-0121). */
  pendingJoinRequests?: {
    id: string;
    levelTenths: number | null;
    provisional: boolean;
    createdAt: Date | string;
    user: { id: string; name: string | null; image: string | null };
    partner: { id: string; name: string | null } | null;
    invitedBy: { id: string; name: string | null } | null;
    heldSeat?: HeldSeat | null;
  }[];
  sport?: string | null;
};

/** `Asked to join (Team B, Left). With Sara. Came through Yousif's link.` */
function joinRequestDetail(
  request: NonNullable<GameRequestsInput["pendingJoinRequests"]>[number],
  locale: Locale,
) {
  const m = messagesFor(locale).game.requests;
  const seat = heldSeatLabel(request.heldSeat, locale);
  return [
    seat ? `${m.asksToJoin} (${seat})` : m.asksToJoin,
    request.partner?.name ? m.withPartner(request.partner.name) : null,
    request.invitedBy
      ? request.invitedBy.name
        ? m.viaLinkFrom(request.invitedBy.name)
        : m.viaLink
      : null,
  ]
    .filter((sentence) => sentence != null)
    .map((sentence) => m.sentence(sentence))
    .join(" ");
}

/** The requester's Level beside their name: a band, or the bare OVR on football. */
export function organizerRequestLevel(
  tenths: number | null,
  sport: string | null | undefined,
) {
  if (tenths == null) {
    return null;
  }
  return sport === "football"
    ? formatOvrFromTenths(tenths)
    : displayLabelFromStoredBand(tenthsToLevelBand(tenths));
}

/**
 * The queue on an Organizer's Game: requests from the Game's Invite link
 * (with or without a Seat hold) first, then Game join requests, then Level
 * range requests. Every Game shape shares it, whatever else its details
 * screen shows.
 */
export function gameOrganizerRequests(
  game: GameRequestsInput,
  locale: Locale,
  now?: Date,
): OrganizerRequest[] {
  const m = messagesFor(locale);
  const fallback = m.game.organizer.userFallback;
  return [
    ...(game.pendingSeatHolds ?? []).map(
      (request): OrganizerRequest => ({
        id: request.id,
        kind: "seat_hold",
        name: request.user.name ?? fallback,
        image: request.user.image,
        meta: seatHoldRequestRowMeta(request, locale, now),
        level: organizerRequestLevel(request.levelTenths, game.sport),
        detail: seatHoldRequestDetail(request, locale),
        held: seatHoldRemainingLabel(request.seatHeldUntil, locale, now),
      }),
    ),
    ...(game.pendingJoinRequests ?? []).map(
      (request): OrganizerRequest => ({
        id: request.id,
        kind: "game_join",
        name: request.user.name ?? fallback,
        image: request.user.image,
        meta: levelRangeRequestRowMeta(request, locale, now, game.sport),
        level: organizerRequestLevel(request.levelTenths, game.sport),
        detail: joinRequestDetail(request, locale),
        held: null,
      }),
    ),
    ...game.pendingLevelRangeRequests.map(
      (request): OrganizerRequest => ({
        id: request.id,
        kind: "level_range",
        name: request.user.name ?? fallback,
        image: request.user.image,
        meta: levelRangeRequestRowMeta(request, locale, now, game.sport),
        level: organizerRequestLevel(request.levelTenths, game.sport),
        detail: m.game.requests.sentence(
          heldSeatLabel(request.heldSeat, locale)
            ? `${m.game.requests.outsideRange} (${heldSeatLabel(request.heldSeat, locale)})`
            : m.game.requests.outsideRange,
        ),
        held: null,
      }),
    ),
  ];
}

/** What the queue heading counts: rows, and how many of them hold a seat. */
export function requestsQueueCounts(requests: readonly OrganizerRequest[]) {
  const seatHolds = requests.filter((request) => request.held != null).length;
  return { levelRange: requests.length - seatHolds, seatHolds };
}

/** Whether a Game shows its Requests queue to this Organizer at all. */
export function gameRequestsVisible(game: {
  isOrganizer: boolean;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
  requiresApproval?: boolean;
  /** A Group's Game shown in Public takes requests from new players (ADR-0122). */
  groupId?: string | null;
  isPublic?: boolean | null;
  pendingSeatHolds?: readonly unknown[];
  pendingJoinRequests?: readonly unknown[];
}) {
  return (
    game.isOrganizer &&
    (game.levelMinTenths != null ||
      game.levelMaxTenths != null ||
      game.requiresApproval === true ||
      (game.isPublic === true && game.groupId != null) ||
      (game.pendingSeatHolds ?? []).length > 0 ||
      (game.pendingJoinRequests ?? []).length > 0)
  );
}
