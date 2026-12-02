import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import {
  footballPositionCode,
  type FootballPosition,
  type FootballRole,
} from "./football-lineup";
import { formatGameSideLabel } from "./game-side-label";
import { groupDisplayName } from "./group-join";
import { formatLevelTenths } from "./level-range";
import { requestRowMeta } from "./request-meta";

/** The seat a requester asked for: a padel Position, or a football role and position. */
export type HeldSeat =
  | {
      kind: "position";
      sideIndex: number;
      position: "left" | "right" | "either";
    }
  | { kind: "football"; role: FootballRole; position: FootballPosition };

/** `Team B, Left`, `Team A, Either`, `Keeper`, `DEF`; null when no seat was picked. */
export function heldSeatLabel(
  seat: HeldSeat | null | undefined,
  locale: Locale,
) {
  if (!seat) {
    return null;
  }
  const m = messagesFor(locale);
  if (seat.kind === "football") {
    return seat.role === "keeper"
      ? m.group.addPlayer.footballRole.keeper.name
      : footballPositionCode(seat.position, locale);
  }
  const side =
    seat.position === "either"
      ? m.mobileInvite.link.joinSheet.either
      : seat.position === "left"
        ? m.game.court.left
        : m.game.court.right;
  return m.mobileInvite.link.joinSheet.seatLabel(
    formatGameSideLabel("friendly_game", seat.sideIndex, locale),
    side,
  );
}

/** A pending Group join request that holds a seat on this Game (ADR-0057). */
export type SeatHoldRequestRow = {
  id: string;
  createdAt: Date | string;
  seatHeldUntil: Date | string | null;
  user: { id: string; name: string | null; image: string | null };
  invitedBy: { id: string; name: string | null } | null;
  groupName: string | null;
  levelTenths: number | null;
  provisional: boolean;
  heldSeat?: HeldSeat | null;
  /** `public_game` when the request came from the Game's Public listing (ADR-0122). */
  source?: string | null;
};

function fromPublic(request: Pick<SeatHoldRequestRow, "source">) {
  return request.source === "public_game";
}

const MS_PER_MINUTE = 60 * 1000;

/** `held 21h`, `held 40 min`; null once the hold has run out. */
export function seatHoldRemainingLabel(
  seatHeldUntil: Date | string | null,
  locale: Locale,
  now: Date = new Date(),
) {
  if (!seatHeldUntil) {
    return null;
  }
  const minutes = Math.ceil(
    (new Date(seatHeldUntil).getTime() - now.getTime()) / MS_PER_MINUTE,
  );
  if (minutes <= 0) {
    return null;
  }
  const m = messagesFor(locale).game.requests;
  return minutes < 60
    ? m.heldMinutes(minutes)
    : m.heldHours(Math.floor(minutes / 60));
}

/** `Wants the seat and to join Gooz of Arad`, or `Wants to join Gooz of Arad, no seat`. */
function askOf(
  request: Pick<SeatHoldRequestRow, "groupName" | "seatHeldUntil">,
  locale: Locale,
) {
  const m = messagesFor(locale).game.requests;
  const group = groupDisplayName(request.groupName, locale);
  return request.seatHeldUntil ? m.seatAndGroup(group) : m.groupOnly(group);
}

/** How the request reached the Game: its Public listing, or an Invite link. */
function cameThrough(
  request: Pick<SeatHoldRequestRow, "invitedBy" | "source">,
  locale: Locale,
) {
  const m = messagesFor(locale);
  if (fromPublic(request)) {
    return m.publicGames.requests.fromPublic;
  }
  return request.invitedBy?.name
    ? m.game.requests.viaLinkFrom(request.invitedBy.name)
    : m.game.requests.viaLink;
}

/** `C− · Wants the seat and to join Gooz of Arad · Came through Yousif's link · held 21h · Requested today`. */
export function seatHoldRequestRowMeta(
  request: SeatHoldRequestRow,
  locale: Locale,
  now?: Date,
) {
  const m = messagesFor(locale);
  return requestRowMeta(
    request.createdAt,
    locale,
    [
      formatLevelTenths(request.levelTenths) ?? m.level.request.noLevel,
      request.provisional ? m.level.request.provisional : null,
      askOf(request, locale),
      cameThrough(request, locale),
      seatHoldRemainingLabel(request.seatHeldUntil, locale, now),
    ],
    now,
  );
}

/** `Wants the seat and to join Gooz of Arad. Came through Yousif's link.` */
export function seatHoldRequestDetail(
  request: Pick<
    SeatHoldRequestRow,
    "groupName" | "invitedBy" | "seatHeldUntil" | "heldSeat" | "source"
  >,
  locale: Locale,
) {
  const m = messagesFor(locale).game.requests;
  const seat = request.seatHeldUntil
    ? heldSeatLabel(request.heldSeat, locale)
    : null;
  return [
    seat ? `${askOf(request, locale)} (${seat})` : askOf(request, locale),
    cameThrough(request, locale),
  ]
    .map((sentence) => m.sentence(sentence))
    .join(" ");
}

/** `2 waiting, seats held`, `1 waiting`, or the empty line. */
export function requestsQueueHeading(
  counts: { levelRange: number; seatHolds: number },
  locale: Locale,
) {
  const m = messagesFor(locale).game.requests;
  const total = counts.levelRange + counts.seatHolds;
  if (total === 0) {
    return m.none;
  }
  return counts.seatHolds > 0 ? m.waitingSeatsHeld(total) : m.waiting(total);
}
