import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { formatOvrFromTenths } from "./football-ovr";
import {
  formatLevelRangeLabel,
  LEVEL_BAND_SELECT_NONE,
  levelBandSelectOvr,
  type LevelBandSelectValue,
} from "./level-range";

/**
 * Who a Game is for (ADR-0122): the members of its Group, its Group and
 * anyone who finds it in Public, or anyone on Temba when it has no Group.
 */
export type GameAudience = "members" | "group_and_public" | "public";

export function gameAudience(game: {
  groupId: string | null | undefined;
  isPublic?: boolean | null;
}): GameAudience {
  if (!game.groupId) {
    return "public";
  }
  return game.isPublic === true ? "group_and_public" : "members";
}

/**
 * The audience a create draft is heading for. With no Group picked yet the
 * draft is still a Group's Game unless Public game was chosen.
 */
export function createDraftAudience(draft: {
  groupId: string;
  isPublic?: boolean;
}): GameAudience {
  if (!draft.groupId) {
    return draft.isPublic === true ? "public" : "members";
  }
  return draft.isPublic === true ? "group_and_public" : "members";
}

export type GameAudienceFact = { label: string; value: string };

/**
 * The three lines that change with the audience: who can join, where the Game
 * is shown and what it counts toward. `partnerVenue` is known once a Public
 * Game's Venue is picked.
 */
export function gameAudienceFacts(
  audience: GameAudience,
  locale: Locale,
  options: { partnerVenue?: boolean | null } = {},
): GameAudienceFact[] {
  const m = messagesFor(locale).publicGames.facts;
  const publicCounts =
    options.partnerVenue == null
      ? m.publicRatingAtVerified
      : options.partnerVenue
        ? m.publicRating
        : m.nothing;
  const values: Record<GameAudience, [string, string, string]> = {
    members: [m.members, m.groupOnly, m.groupStanding],
    group_and_public: [m.membersAndJoiners, m.groupAndPublic, m.groupStanding],
    public: [m.insideRange, m.public, publicCounts],
  };
  const [whoCanJoin, shownIn, countsToward] = values[audience];
  return [
    { label: m.whoCanJoin, value: whoCanJoin },
    { label: m.shownIn, value: shownIn },
    { label: m.countsToward, value: countsToward },
  ];
}

/**
 * The create flow's heading on every step: Group game or Public game, and
 * the line under it. A Game started inside a Group names that Group, and its
 * Venue when the Group is a Club Group.
 */
export function createAudienceHeading(
  args: {
    audience: GameAudience;
    fromGroup?: { name: string; venueName?: string | null } | null;
  },
  locale: Locale,
): { title: string; subtitle: string } {
  const m = messagesFor(locale).publicGames.header;
  if (args.audience === "public") {
    return { title: m.publicTitle, subtitle: m.noGroup };
  }
  if (args.fromGroup) {
    return {
      title: m.groupTitle,
      subtitle: args.fromGroup.venueName
        ? m.inGroupAtVenue(args.fromGroup.name, args.fromGroup.venueName)
        : m.inGroup(args.fromGroup.name),
    };
  }
  return {
    title: m.groupTitle,
    subtitle:
      args.audience === "group_and_public" ? m.shownInPublic : m.membersOnly,
  };
}

/** "22 members", or "148 members, the venue’s own group" on a Club Group. */
export function createGroupMeta(
  group: { memberCount?: number | null; venueName?: string | null },
  locale: Locale,
): string {
  const m = messagesFor(locale).publicGames.group;
  const members = m.members(group.memberCount ?? 0);
  return group.venueName ? m.venueGroup(members) : members;
}

/** A Venue row under the Public game choice: whether a Game played there counts. */
export function publicGameVenueMeta(
  venue: { city: string; isPartner?: boolean | null },
  locale: Locale,
): string {
  const m = messagesFor(locale).publicGames.venue;
  return venue.isPartner ? m.verified(venue.city) : m.friendly(venue.city);
}

/** The note under a Public Game's Venues: any Venue works, a partner Venue makes it count. */
export function publicGameVenueNote(
  venues: readonly { isPartner?: boolean | null }[],
  sportLabel: string,
  locale: Locale,
): string {
  const m = messagesFor(locale).publicGames.venue;
  return venues.some((venue) => venue.isPartner)
    ? m.anyVenueNote
    : m.noVerifiedNote(sportLabel);
}

/** A Level range as the Public tab reads it: "65 to 80" on football, bands on padel. */
function plainLevelRange(
  levelMinTenths: number | null | undefined,
  levelMaxTenths: number | null | undefined,
  locale: Locale,
  sport?: string | null,
): string | null {
  if (sport !== "football") {
    return formatLevelRangeLabel(levelMinTenths, levelMaxTenths, locale, sport);
  }
  const m = messagesFor(locale).level;
  const min =
    levelMinTenths == null ? null : formatOvrFromTenths(levelMinTenths);
  const max =
    levelMaxTenths == null ? null : formatOvrFromTenths(levelMaxTenths);
  if (min && max) {
    return min === max ? min : m.range(min, max);
  }
  if (min) {
    return m.andUp(min);
  }
  return max ? m.andUnder(max) : null;
}

/** "Rated 65 to 80", or "Any rating" on a Game with no Level range. */
export function ratedRangeLabel(
  game: {
    levelMinTenths: number | null | undefined;
    levelMaxTenths: number | null | undefined;
    sport?: string | null;
  },
  locale: Locale,
): string {
  const m = messagesFor(locale).publicGames.card;
  const range = plainLevelRange(
    game.levelMinTenths,
    game.levelMaxTenths,
    locale,
    game.sport,
  );
  return range ? m.rated(range) : m.anyRating;
}

/**
 * The range picked on the create draft as the review reads it: "65 to 80" on
 * football, "C to B" on padel. Null until both ends are picked.
 */
export function draftRatedRange(
  range: { levelMin: LevelBandSelectValue; levelMax: LevelBandSelectValue },
  locale: Locale,
  sport?: string | null,
): string | null {
  const { levelMin, levelMax } = range;
  if (
    levelMin === LEVEL_BAND_SELECT_NONE ||
    levelMax === LEVEL_BAND_SELECT_NONE
  ) {
    return null;
  }
  const m = messagesFor(locale).level;
  if (sport !== "football") {
    return levelMin === levelMax ? levelMin : m.range(levelMin, levelMax);
  }
  const min = levelBandSelectOvr(levelMin, "min");
  const max = levelBandSelectOvr(levelMax, "max");
  if (min == null || max == null) {
    return null;
  }
  return m.range(String(min), String(max));
}

/**
 * The audience rows of the create review: who the Game is open to, where it
 * is shown and what it counts toward.
 */
export function audienceReviewRows(
  args: {
    audience: GameAudience;
    /** A Public Game's picked range, from `draftRatedRange`. */
    ratedRange?: string | null;
    partnerVenue?: boolean | null;
  },
  locale: Locale,
): {
  openTo: GameAudienceFact;
  shownIn: GameAudienceFact;
  countsToward: GameAudienceFact;
} {
  const m = messagesFor(locale).publicGames.review;
  const [, shownIn, countsToward] = gameAudienceFacts(args.audience, locale, {
    partnerVenue: args.partnerVenue,
  }) as [GameAudienceFact, GameAudienceFact, GameAudienceFact];
  const openTo =
    args.audience === "public"
      ? args.ratedRange
        ? m.anyoneRated(args.ratedRange)
        : m.anyone
      : args.audience === "group_and_public"
        ? m.membersAndJoiners
        : m.members;
  return {
    openTo: { label: m.openTo, value: openTo },
    shownIn,
    countsToward,
  };
}

export type PublicListingGame = {
  isPublic: boolean;
  groupId: string | null;
  groupName: string | null;
  rated: boolean;
  newPlayersAsk?: boolean | null;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
  sport?: string | null;
};

export type PublicListing = {
  /** Where the Game comes from: its Group's name, or Public game. */
  origin: { kind: "group" | "public"; label: string };
  /** How a new player gets in. */
  entry: string;
  /** What joining takes on a Group's Game, or what the Game counts toward. */
  note: string;
};

/**
 * What a Game shown in Public says on its card (ADR-0122): where it comes
 * from on the first line, and how a new player gets in on the last. Null on
 * a Game that is not shown in Public.
 */
export function publicListing(
  game: PublicListingGame,
  locale: Locale,
): PublicListing | null {
  if (!game.isPublic) {
    return null;
  }
  const m = messagesFor(locale).publicGames.card;
  if (game.groupId) {
    return {
      origin: {
        kind: "group",
        label:
          game.groupName ?? messagesFor(locale).publicGames.header.groupTitle,
      },
      entry: m.joinGroupToPlay,
      note:
        game.newPlayersAsk === false ? m.joinStraightAway : m.organizerApproves,
    };
  }
  return {
    origin: { kind: "public", label: m.publicGame },
    entry: ratedRangeLabel(game, locale),
    note: game.rated ? m.countsPublicRating : m.friendly,
  };
}

/**
 * The Group door of a Group's Game shown in Public, as a viewer who is not
 * a member stands to it (ADR-0122). `games.byId` returns it; null for a
 * member, and on any Game that is not a Group's Game shown in Public.
 */
export type PublicGameDoor = {
  group: {
    id: string;
    name: string | null;
    imageUrl: string | null;
    memberCount: number;
  };
  /** True where the Group's Organizers approve a new player first. */
  asks: boolean;
  /** Who is asked: the Group's owner. Null when they have no name. */
  approverName: string | null;
  /** `blocked`: the viewer may not join this Group. */
  status: "open" | "requested" | "blocked";
  request: { id: string; holdsSeat: boolean } | null;
};

export type PublicGameDoorCopy = {
  note: string;
  /** Join the group and play; null where the viewer cannot ask. */
  joinAndPlay: string | null;
  /** Just join the group; null where the viewer cannot ask. */
  joinOnly: string | null;
  footnote: string | null;
  /** Shown once a request waits, with Withdraw the request as the one action. */
  requested: { title: string; line: string; withdraw: string } | null;
};

export function publicGameDoorCopy(
  door: PublicGameDoor,
  game: { registrationStatus: string },
  locale: Locale,
): PublicGameDoorCopy {
  const m = messagesFor(locale).publicGames.door;
  if (door.status === "blocked") {
    return {
      note: m.note,
      joinAndPlay: null,
      joinOnly: null,
      footnote: m.blocked,
      requested: null,
    };
  }
  if (door.status === "requested") {
    return {
      note: m.note,
      joinAndPlay: null,
      joinOnly: null,
      footnote: null,
      requested: {
        title: door.request?.holdsSeat ? m.requestSentHeld : m.requestSent,
        line: door.approverName ? m.asked(door.approverName) : m.askedNoName,
        withdraw: m.withdraw,
      },
    };
  }
  const seatOpen =
    game.registrationStatus === "open" || game.registrationStatus === "full";
  const footnote = !seatOpen
    ? null
    : door.asks
      ? door.approverName
        ? m.approves(door.approverName)
        : m.approvesNoName
      : game.registrationStatus === "full"
        ? m.fullStraightAway
        : m.straightAway;
  return {
    note: m.note,
    joinAndPlay: seatOpen ? m.joinAndPlay : null,
    joinOnly: m.joinOnly,
    footnote,
    requested: null,
  };
}

/** What `games.joinGroupFromPublicGame` answers. */
export type PublicGameJoinOutcome =
  | { outcome: "already_member"; groupId: string }
  | {
      outcome: "joined";
      groupId: string;
      /** Null when no seat was asked for, or none could be taken. */
      seat: "registered" | "waitlisted" | null;
    }
  | {
      outcome: "requested";
      groupId: string;
      requestId: string;
      holdsSeat: boolean;
    };

export function publicGameJoinToast(
  result: PublicGameJoinOutcome,
  askedForSeat: boolean,
  locale: Locale,
): string {
  const m = messagesFor(locale).publicGames.door.toast;
  if (result.outcome === "requested") {
    return m.requested;
  }
  if (result.outcome === "already_member") {
    return m.joined;
  }
  if (result.seat === "registered") {
    return m.seated;
  }
  if (result.seat === "waitlisted") {
    return m.waitlisted;
  }
  return askedForSeat ? m.joinedNoSeat : m.joined;
}

/** One request from Public as an approver reads it: what was asked, and the player's Level. */
export function publicRequestLine(
  request: { holdsSeat: boolean; levelLabel: string | null },
  locale: Locale,
): string {
  const m = messagesFor(locale).publicGames.requests;
  const ask = request.holdsSeat ? m.joinAndPlay : m.joinOnly;
  const level = request.levelLabel ? m.rated(request.levelLabel) : m.noRating;
  return `${ask} ${level}`;
}

export function newPlayersLabel(asks: boolean, locale: Locale): string {
  const m = messagesFor(locale).publicGames.newPlayers;
  return asks ? m.ask : m.open;
}

/**
 * What the Organizers of a Group's Game shown in Public read under its
 * Requests: where it is shown, how new players get in and the seats held.
 * Empty on any other Game.
 */
export function publicGameSettingsRows(
  game: {
    groupId: string | null | undefined;
    isPublic?: boolean | null;
    newPlayersAsk?: boolean | null;
  },
  seatsHeld: number,
  locale: Locale,
): GameAudienceFact[] {
  if (gameAudience(game) !== "group_and_public") {
    return [];
  }
  const m = messagesFor(locale).publicGames;
  return [
    { label: m.settings.shownIn, value: m.facts.groupAndPublic },
    {
      label: m.settings.newPlayers,
      value: newPlayersLabel(game.newPlayersAsk !== false, locale),
    },
    ...(game.newPlayersAsk !== false
      ? [{ label: m.settings.seatsHeld, value: String(seatsHeld) }]
      : []),
  ];
}
