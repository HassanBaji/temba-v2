import {
  gameInviteClipboardText,
  type GameInviteShareAmericano,
  type GameInviteShareFootball,
} from "@repo/domain/game-invite-share-message";
import { groupInviteClipboardText } from "@repo/domain/group-invite-share-message";
import { formatGameClock } from "@repo/domain/format-game-start";
import { openSeatCount } from "@repo/domain/invite-door";
import type { RouterOutputs } from "@repo/api/types";
import type {
  InviteKind,
  InviteLinkPath,
  InviteLinkPreview,
} from "@repo/domain/invites";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { relativeDay } from "../booking/booking-model";
import { teamPath } from "../teams/teams-model";

export type InviteLinkParams = {
  kind?: string | string[];
  token?: string | string[];
  code?: string | string[];
};

export function inviteLandingPath(kind: InviteKind, id: string) {
  switch (kind) {
    case "game":
      return `/games/${id}`;
    case "group":
      return `/groups/${id}`;
    case "team":
      return teamPath(id);
  }
}

export function inviteLinkHref(link: InviteLinkPath) {
  const params =
    "code" in link
      ? { kind: link.kind, code: link.code }
      : { kind: link.kind, token: link.token };
  return { pathname: "/profile/invite-link", params } as const;
}

function single(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

const KINDS: readonly string[] = ["group", "team", "game"];

export function inviteLinkFromParams(
  params: InviteLinkParams,
): InviteLinkPath | null {
  const kind = single(params.kind);
  const token = single(params.token);
  const code = single(params.code);
  if (kind === "game-short" || kind === "group-short") {
    return code ? { kind, code } : null;
  }
  if (kind && KINDS.includes(kind) && token) {
    return { kind: kind as InviteKind, token };
  }
  return null;
}

export function groupShareMessage(
  input: {
    name: string | null;
    sport: string | null;
    link: { shortUrl: string | null; inviteUrl: string };
  },
  locale: Locale,
) {
  return groupInviteClipboardText({
    groupName: input.name,
    sport: input.sport,
    inviteUrl: input.link.shortUrl ?? input.link.inviteUrl,
    locale,
  });
}

export type GameShareContext = {
  gameName?: string | null;
  format: string;
  sport?: string | null;
  tournamentShape?: string | null;
  registrationMode: string;
  venueName: string | null;
  courtName: string | null;
  windowStart: Date | string | null;
  windowEnd: Date | string | null;
  sides: {
    sideIndex: number;
    left: { name: string } | null;
    right: { name: string } | null;
  }[];
  football?: GameInviteShareFootball;
  americano?: GameInviteShareAmericano;
  levelMinTenths?: number | null;
  levelMaxTenths?: number | null;
  waitlist?: readonly { name: string }[];
  waitingForApproval?: readonly string[];
};

export function gameShareMessage(
  game: GameShareContext,
  link: { shortUrl: string | null; inviteUrl: string },
  locale: Locale,
) {
  const url = link.shortUrl ?? link.inviteUrl;
  return gameInviteClipboardText({
    format: game.format,
    sport: game.sport,
    tournamentShape: game.tournamentShape,
    registrationMode: game.registrationMode,
    shortUrl: url,
    roster: {
      gameName: game.gameName,
      venueName:
        game.venueName ?? messagesFor(locale).mobileInvite.share.venueFallback,
      courtName: game.courtName,
      windowStart: game.windowStart,
      windowEnd: game.windowEnd,
      sides: game.sides,
      shortUrl: url,
      football: game.football,
      americano: game.americano,
      levelMinTenths: game.levelMinTenths,
      levelMaxTenths: game.levelMaxTenths,
      waitlist: game.waitlist,
      waitingForApproval: game.waitingForApproval,
      locale,
    },
  });
}

/** "Tonight 8:30 PM, Court 2. 2 seats open." */
export function gameInviteSubtitle(
  game: GameShareContext,
  now: Date,
  locale: Locale,
) {
  const m = messagesFor(locale).mobileInvite.subtitle;
  const start = game.windowStart ? new Date(game.windowStart) : null;
  const when = start
    ? m.when(relativeDay(start, now, locale), formatGameClock(start, locale))
    : null;
  const place = [when, game.courtName ?? game.venueName]
    .filter(Boolean)
    .join(m.separator);
  const open = openSeatCount(game.sides);
  const seats = open === 0 ? null : m.seatsOpen(open);
  return (
    [place ? m.sentence(place) : null, seats].filter(Boolean).join(" ") || null
  );
}

export function whatsAppUrl(body: string) {
  return `whatsapp://send?text=${encodeURIComponent(body)}`;
}

type GroupPreviewData = RouterOutputs["groups"]["previewInviteLink"];
type TeamPreviewData = RouterOutputs["teams"]["previewInviteLink"];
type GamePreviewData = RouterOutputs["games"]["previewInviteLink"];

export function groupPreview(data: GroupPreviewData): InviteLinkPreview {
  return data.status === "ready"
    ? {
        status: "ready",
        kind: "group",
        name: data.groupName,
        requiresApproval: data.requiresApproval,
      }
    : { status: data.status };
}

export function teamPreview(data: TeamPreviewData): InviteLinkPreview {
  return data.status === "ready"
    ? { status: "ready", kind: "team", name: data.teamName }
    : { status: data.status };
}

export function gamePreview(data: GamePreviewData): InviteLinkPreview {
  return data.status === "ready"
    ? { status: "ready", kind: "game", game: data }
    : { status: data.status };
}
