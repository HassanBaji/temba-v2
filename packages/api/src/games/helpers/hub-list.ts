import type { DbClient } from "@repo/db";
import { type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { and, asc, eq, inArray, isNull, or, type SQL } from "drizzle-orm";

import { awaitsOrganizerTeams } from "@repo/domain/alone-teams";
import { isAmericano } from "@repo/domain/tournament-americano";
import {
  gameJoinRequests,
  gameLevelRangeRequests,
  GameLevelRangeRequestStatusEnum,
  gameMemberInvites,
  gamePlayers,
  gameWaitlist,
  groupMembers,
  groups,
  matchResultConfirmations,
  matchSets,
  teamMembers,
} from "@repo/db";

import { DEFAULT_FOOTBALL_BIBS } from "@repo/domain/football-lineup";
import {
  isFootballGame,
  isRosterRegistrationGame,
} from "@repo/domain/game-shape";
import { poolLetter } from "@repo/domain/tournament-knockout";
import {
  knockoutChampion,
  knockoutCurrentRound,
  postedKnockoutRounds,
} from "@repo/domain/tournament-knockout-view";
import {
  hasKnockout,
  hasPools,
  isDrawnTournament,
  isPartnerRequiredGame,
  plannedKnockoutRoundCount,
  plannedTournamentRoundCount,
  postedRoundCount,
} from "@repo/domain/tournament-rounds";
import { matchOutcome } from "@repo/domain/match-outcome";
import { roundOnCourt } from "@repo/domain/tournament-round-state";
import { isOneDayTournamentWindow } from "@repo/domain/tournament-schedule";
import {
  computePoolTables,
  type ViewerRoundResult,
} from "@repo/domain/pool-table";
import { registrationStatusFromState } from "#src/games/access";
import { appointedOrganizerGroupIds } from "#src/groups/helpers/appointed-organizers";
import { gameListTime } from "#src/home/upcoming-games";
import type {
  HubListFootball,
  HubListMyTournament,
  HubListPoolMatch,
  HubListRow,
  HubListSide,
  HubListSideOccupant,
  HubListTournament,
  HubListTournamentKnockout,
  HubListTournamentTeam,
} from "#src/games/utils";
import { userAllowedByLevelRange } from "#src/games/user-allowed-by-level-range";
import { withSeriesEditions } from "#src/series/edition-order";
import type { GameGenderTag } from "@repo/domain/game-gender-tag";
import type { HubGameSeries } from "@repo/domain/hub-game-row";
import { gameRatingScope } from "@repo/domain/game-rating-scope";

export type HubListDb = DbClient;

export const hubListColumns = {
  id: true,
  name: true,
  hasCustomName: true,
  isPublic: true,
  newPlayersAsk: true,
  rated: true,
  groupRated: true,
  groupId: true,
  venueId: true,
  windowStart: true,
  windowEnd: true,
  pricePerPlayerFils: true,
  levelMinTenths: true,
  levelMaxTenths: true,
  cancelledAt: true,
  playedWithoutScoreAt: true,
  registrationClosedAt: true,
  createdAt: true,
  createdBy: true,
  format: true,
  registrationMode: true,
  sport: true,
  genderTag: true,
  seriesId: true,
  playersAllowed: true,
  teamsAllowed: true,
  poolCount: true,
  tournamentShape: true,
  qualifiersPerPool: true,
  roundCount: true,
  allowSoloRegister: true,
  organizerMakesTeams: true,
  teamsPostedAt: true,
  drawPostedAt: true,
  finalOrderPostedAt: true,
  sideSize: true,
  challengeId: true,
  courtCount: true,
  requiresApproval: true,
  isHidden: true,
} as const;

export const hubListWith = {
  group: {
    columns: {
      id: true,
      name: true,
    },
  },
  series: {
    columns: {
      id: true,
      name: true,
      emblem: true,
      colour: true,
    },
  },
  venue: {
    columns: {
      id: true,
      name: true,
      city: true,
    },
  },
  gameCourts: {
    columns: {
      courtId: true,
    },
  },
  matches: {
    columns: {
      id: true,
      gameId: true,
      courtNumber: true,
      startTime: true,
      status: true,
      notFinishedAt: true,
      slot1GameTeamId: true,
      slot2GameTeamId: true,
      roundNumber: true,
      knockoutRound: true,
      knockoutPosition: true,
      walkoverGameTeamId: true,
      courtId: true,
    },
    with: {
      court: {
        columns: {
          name: true,
        },
      },
      sets: {
        columns: {
          slot1GamesWon: true,
          slot2GamesWon: true,
        },
        orderBy: asc(matchSets.setNumber),
      },
      confirmations: {
        columns: { userId: true, confirmedAt: true },
        with: { user: { columns: { name: true } } },
        orderBy: asc(matchResultConfirmations.confirmedAt),
      },
    },
  },
  players: {
    columns: {
      id: true,
      userId: true,
      footballRole: true,
      footballPosition: true,
    },
    with: {
      user: {
        columns: {
          id: true,
          name: true,
          image: true,
        },
      },
    },
    orderBy: asc(gamePlayers.createdAt),
  },
  waitlist: {
    columns: {
      userId: true,
      teamId: true,
    },
  },
  teams: {
    columns: {
      id: true,
      sideIndex: true,
      poolIndex: true,
      bib: true,
    },
    with: {
      players: {
        columns: {
          position: true,
          eitherSide: true,
        },
        with: {
          gamePlayer: {
            with: {
              user: {
                columns: {
                  id: true,
                  name: true,
                  image: true,
                },
              },
            },
          },
        },
      },
    },
  },
} as const;

/**
 * The Court a Match reads on the Games hub: its Court's own name, or "Court 3"
 * for a Social that names no Court (ADR-0117). The hub puts the Court in a
 * sentence, so a Match waiting for a Court, or on one still to be set, reads
 * none here.
 */
function hubMatchCourtName(
  row: HubQueryRow,
  match: HubQueryRow["matches"][number] | undefined,
  locale: Locale,
) {
  const courtName = match?.court?.name ?? null;
  if (
    courtName ||
    match?.courtNumber == null ||
    row.format !== "friendly_tournament" ||
    (row.gameCourts?.length ?? 0) > 0
  ) {
    return courtName;
  }
  return messagesFor(locale).socialCreate.matchCourt.numbered(
    match.courtNumber,
  );
}

export type HubQueryRow = {
  id: string;
  name: string | null;
  hasCustomName: boolean;
  isPublic: boolean;
  rated: boolean;
  groupRated: boolean;
  groupId: string | null;
  venueId: string;
  windowStart: Date | null;
  windowEnd: Date | null;
  pricePerPlayerFils: number | null;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
  cancelledAt: Date | null;
  playedWithoutScoreAt?: Date | null;
  registrationClosedAt: Date | null;
  createdAt: Date;
  createdBy: string;
  format: string;
  registrationMode: string;
  sport: string | null;
  genderTag?: GameGenderTag | null;
  series?: Omit<HubGameSeries, "edition"> | null;
  /** From `withSeriesEditions`; a row read without it shows no Series. */
  seriesEdition?: number | null;
  playersAllowed: number | null;
  teamsAllowed: number | null;
  poolCount: number | null;
  tournamentShape: string | null;
  qualifiersPerPool: number | null;
  roundCount: number | null;
  allowSoloRegister: boolean;
  organizerMakesTeams: boolean;
  teamsPostedAt: Date | null;
  drawPostedAt: Date | null;
  finalOrderPostedAt: Date | null;
  sideSize: number | null;
  challengeId: string | null;
  requiresApproval?: boolean;
  isHidden?: boolean;
  newPlayersAsk?: boolean;
  /** A Social's Court count; absent or null on a row from before it was stored (ADR-0117). */
  courtCount?: number | null;
  /** The Courts a Social names. */
  gameCourts?: readonly { courtId: string }[];
  group: {
    id: string;
    /** Nullable on `groups`; hub rows carry `groupName: null` for an unnamed Group. */
    name: string | null;
  } | null;
  venue: { id: string; name: string; city: string } | null;
  matches: {
    id: string;
    gameId: string;
    courtNumber?: number | null;
    startTime: Date | null;
    status: string | null;
    notFinishedAt?: Date | null;
    slot1GameTeamId: string | null;
    slot2GameTeamId: string | null;
    roundNumber: number | null;
    knockoutRound: number | null;
    knockoutPosition: number | null;
    walkoverGameTeamId: string | null;
    courtId: string | null;
    court: { name: string } | null;
    sets: { slot1GamesWon: number | null; slot2GamesWon: number | null }[];
    confirmations?: {
      userId: string;
      confirmedAt: Date;
      user: { name: string } | null;
    }[];
  }[];
  players: {
    id: string;
    userId: string | null;
    footballRole?: "outfield" | "keeper" | null;
    footballPosition?: "def" | "mid" | "fwd" | null;
    user?: { id: string; name: string; image: string | null } | null;
  }[];
  waitlist: { userId: string | null; teamId: string | null }[];
  teams: {
    id: string;
    sideIndex: number | null;
    poolIndex: number | null;
    bib?: string | null;
    players: {
      position: "left" | "right" | null;
      eitherSide?: boolean;
      gamePlayer: {
        user: { id: string; name: string; image: string | null } | null;
      } | null;
    }[];
  }[];
};

export type HubViewer = {
  userId: string;
  memberGroupIds: ReadonlySet<string>;
  myTeamIds: ReadonlySet<string>;
  locale: Locale;
  /** Groups whose Games the viewer organizes: created, or organized by appointment. */
  organizedGroupIds?: ReadonlySet<string>;
  /** Games an Organizer already chose the viewer for (ADR-0121). */
  chosenGameIds?: ReadonlySet<string>;
  /** Games whose join request by the viewer still waits. */
  pendingJoinRequestGameIds?: ReadonlySet<string>;
};

/** What the two join settings need to know about the viewer, across every Game at once (ADR-0121). */
async function viewerJoinSettingsContext(database: HubListDb, userId: string) {
  const [created, appointed, joinRequests, waivers, invites] =
    await Promise.all([
      database.query.groups.findMany({
        where: eq(groups.createdBy, userId),
        columns: { id: true },
      }),
      appointedOrganizerGroupIds(database, userId),
      database.query.gameJoinRequests.findMany({
        where: eq(gameJoinRequests.userId, userId),
        columns: { gameId: true, status: true },
      }),
      database.query.gameLevelRangeRequests.findMany({
        where: and(
          eq(gameLevelRangeRequests.userId, userId),
          eq(
            gameLevelRangeRequests.status,
            GameLevelRangeRequestStatusEnum.APPROVED,
          ),
        ),
        columns: { gameId: true },
      }),
      database.query.gameMemberInvites.findMany({
        where: and(
          eq(gameMemberInvites.userId, userId),
          isNull(gameMemberInvites.acceptedAt),
          isNull(gameMemberInvites.revokedAt),
        ),
        columns: { gameId: true },
      }),
    ]);
  return {
    organizedGroupIds: new Set([...created.map((row) => row.id), ...appointed]),
    chosenGameIds: new Set([
      ...joinRequests
        .filter((row) => row.status === "approved")
        .map((row) => row.gameId),
      ...waivers.map((row) => row.gameId),
      ...invites.map((row) => row.gameId),
    ]),
    pendingJoinRequestGameIds: new Set(
      joinRequests
        .filter((row) => row.status === "pending")
        .map((row) => row.gameId),
    ),
  };
}

export async function viewerHubContext(
  database: HubListDb,
  userId: string,
  locale: Locale,
): Promise<HubViewer> {
  const memberships = await database.query.groupMembers.findMany({
    where: eq(groupMembers.userId, userId),
    columns: { groupId: true },
  });
  const teams = await database.query.teamMembers.findMany({
    where: eq(teamMembers.userId, userId),
    columns: { teamId: true },
  });
  return {
    userId,
    memberGroupIds: new Set(memberships.map((row) => row.groupId)),
    myTeamIds: new Set(teams.map((row) => row.teamId)),
    locale,
    ...(await viewerJoinSettingsContext(database, userId)),
  };
}

type JoinSettingsRow = Pick<
  HubQueryRow,
  "id" | "groupId" | "createdBy" | "challengeId"
>;

function viewerOrganizesRow(row: JoinSettingsRow, viewer: HubViewer) {
  if (row.challengeId) {
    return false;
  }
  return row.groupId
    ? (viewer.organizedGroupIds?.has(row.groupId) ?? false)
    : row.createdBy === viewer.userId;
}

/** The viewer organizes the Game, or one of its Organizers already chose them. */
function viewerClearedOnRow(row: JoinSettingsRow, viewer: HubViewer) {
  return (
    viewerOrganizesRow(row, viewer) ||
    (viewer.chosenGameIds?.has(row.id) ?? false)
  );
}

/**
 * A Hidden Game is listed only for its Organizers and for whoever holds a
 * seat or a Waitlist place on it (ADR-0121).
 */
export function hubRowListedForViewer(row: HubQueryRow, viewer: HubViewer) {
  return (
    !row.isHidden ||
    viewerOrganizesRow(row, viewer) ||
    viewerIsParticipantOnRow(row, viewer)
  );
}

function occupantFromLink(
  link: HubQueryRow["teams"][number]["players"][number],
  viewerUserId: string,
): HubListSideOccupant | null {
  const user = link.gamePlayer?.user;
  if (!user) {
    return null;
  }
  return {
    userId: user.id,
    name: user.name,
    image: user.image,
    isViewer: user.id === viewerUserId,
    eitherSide: link.eitherSide ?? false,
  };
}

function teamOccupants(
  team: HubQueryRow["teams"][number] | undefined,
  viewerUserId: string,
) {
  let left: HubListSideOccupant | null = null;
  let right: HubListSideOccupant | null = null;
  for (const link of team?.players ?? []) {
    const occupant = occupantFromLink(link, viewerUserId);
    if (!occupant) {
      continue;
    }
    if (link.position === "left") {
      left = occupant;
    } else if (link.position === "right") {
      right = occupant;
    }
  }
  return { left, right };
}

function sidesBySideIndex(
  row: HubQueryRow,
  viewerUserId: string,
  sideCount: number,
): HubListSide[] {
  const bySide = new Map<number, HubQueryRow["teams"][number]>();
  for (const team of row.teams) {
    if (team.sideIndex != null) {
      bySide.set(team.sideIndex, team);
    }
  }
  const sides: HubListSide[] = [];
  for (let sideIndex = 1; sideIndex <= sideCount; sideIndex += 1) {
    sides.push({
      sideIndex,
      ...teamOccupants(bySide.get(sideIndex), viewerUserId),
    });
  }
  return sides;
}

function sidesFromRow(row: HubQueryRow, viewerUserId: string): HubListSide[] {
  if (
    row.format !== "friendly_game" ||
    row.registrationMode !== "individual" ||
    isRosterRegistrationGame(row)
  ) {
    return [];
  }
  return sidesBySideIndex(row, viewerUserId, 2);
}

function footballSideMembers(
  team: HubQueryRow["teams"][number],
  viewerUserId: string,
) {
  return team.players.flatMap((link) => {
    const occupant = occupantFromLink(link, viewerUserId);
    return occupant ? [occupant] : [];
  });
}

function footballPositionCounts(players: HubQueryRow["players"]) {
  const counts = { keepers: 0, def: 0, mid: 0, fwd: 0 };
  for (const player of players) {
    if (player.footballRole === "keeper") {
      counts.keepers += 1;
    } else if (player.footballPosition) {
      counts[player.footballPosition] += 1;
    }
  }
  return counts;
}

/**
 * A football row's teams and Score. The Score waits on the viewer when it is
 * in, unconfirmed, and nobody on the viewer's side has confirmed it yet.
 */
function footballFromRow(
  row: HubQueryRow,
  viewerUserId: string,
): HubListFootball | null {
  if (!isFootballGame(row) || row.format !== "friendly_game") {
    return null;
  }
  const slot1 = row.teams.find((team) => team.sideIndex === 1);
  const slot2 = row.teams.find((team) => team.sideIndex === 2);
  const match = row.matches.find((item) => item.status !== "cancelled");
  const sides: HubListFootball["sides"] =
    slot1 && slot2 && match
      ? [
          {
            sideIndex: 1,
            bib: slot1.bib ?? DEFAULT_FOOTBALL_BIBS.slot1,
            members: footballSideMembers(slot1, viewerUserId),
          },
          {
            sideIndex: 2,
            bib: slot2.bib ?? DEFAULT_FOOTBALL_BIBS.slot2,
            members: footballSideMembers(slot2, viewerUserId),
          },
        ]
      : null;
  const viewerSide =
    sides?.find((side) => side.members.some((member) => member.isViewer))
      ?.sideIndex ?? null;
  const viewerPlayer = row.players.find(
    (player) => player.userId === viewerUserId,
  );
  const set = match?.sets[0];
  const score =
    set?.slot1GamesWon != null && set.slot2GamesWon != null
      ? { slot1: set.slot1GamesWon, slot2: set.slot2GamesWon }
      : null;
  const confirmations = match?.confirmations ?? [];
  const confirmedIds = new Set(confirmations.map((item) => item.userId));
  const viewerSideMembers = sides?.find(
    (side) => side.sideIndex === viewerSide,
  )?.members;
  const viewerSideConfirmed =
    viewerSideMembers?.some((member) => confirmedIds.has(member.userId)) ??
    false;
  return {
    sideSize: row.sideSize,
    sides,
    positions: footballPositionCounts(row.players),
    viewer: {
      sideIndex: viewerSide,
      role: viewerPlayer?.footballRole ?? null,
      position: viewerPlayer?.footballPosition ?? null,
    },
    score,
    matchId: match?.id ?? null,
    matchStatus: match?.status ?? null,
    needsViewerConfirmation:
      score != null &&
      match?.status !== "completed" &&
      viewerSide != null &&
      !viewerSideConfirmed,
    enteredByName: confirmations[0]?.user?.name ?? null,
  };
}

function tournamentTeamsFromRow(
  row: HubQueryRow,
  viewerUserId: string,
): HubListTournamentTeam[] {
  const teams: HubListTournamentTeam[] = [];
  for (const team of row.teams) {
    const { left, right } = teamOccupants(team, viewerUserId);
    if (!left && !right) {
      continue;
    }
    teams.push({
      gameTeamId: team.id,
      sideIndex: team.sideIndex,
      poolIndex: team.poolIndex,
      isViewerTeam: left?.isViewer === true || right?.isViewer === true,
      left,
      right,
    });
  }
  return teams.sort((a, b) => {
    if (a.isViewerTeam !== b.isViewerTeam) {
      return a.isViewerTeam ? -1 : 1;
    }
    return (
      (a.sideIndex ?? Number.MAX_SAFE_INTEGER) -
      (b.sideIndex ?? Number.MAX_SAFE_INTEGER)
    );
  });
}

function seatsPlayers(row: HubQueryRow) {
  return (
    awaitsOrganizerTeams(row) || isAmericano(row.format, row.tournamentShape)
  );
}

/**
 * The players in sign-up order, on a Social that seats players rather than
 * Game teams: an Alone-only Social before its teams are posted (ADR-0096),
 * and an Americano, whose pairs never become Game teams (ADR-0094).
 */
function alonePlayersFromRow(
  row: HubQueryRow,
  viewerUserId: string,
): HubListSideOccupant[] | null {
  if (!seatsPlayers(row)) {
    return null;
  }
  return row.players.flatMap((player) =>
    player.user
      ? [
          {
            userId: player.user.id,
            name: player.user.name,
            image: player.user.image,
            isViewer: player.user.id === viewerUserId,
          },
        ]
      : [],
  );
}

function tournamentFromRow(
  row: HubQueryRow,
  viewerUserId: string,
  locale: Locale,
): HubListTournament | null {
  if (!isDrawnTournament(row.format, row.poolCount, row.tournamentShape)) {
    return null;
  }
  const drawPosted = row.drawPostedAt != null;
  return {
    roundCount: drawPosted
      ? poolRoundCount(row)
      : plannedTournamentRoundCount(row),
    drawPosted,
    allowSoloRegister: row.allowSoloRegister,
    teams: tournamentTeamsFromRow(row, viewerUserId),
    // Players sign up through `register`, with no seat to pick (ADR-0094, ADR-0096).
    joinSides: seatsPlayers(row)
      ? []
      : sidesBySideIndex(row, viewerUserId, row.teamsAllowed ?? 0),
    alonePlayers: alonePlayersFromRow(row, viewerUserId),
    knockout: tournamentKnockoutFromRow(row, viewerUserId, locale),
  };
}

function knockoutRoundsFromRow(
  row: HubQueryRow,
  viewerUserId: string,
  locale: Locale,
) {
  return postedKnockoutRounds({
    viewerUserId,
    locale,
    gameTeams: row.teams.map((team) => ({
      id: team.id,
      name: null,
      members: team.players.flatMap((link) => {
        const user = link.gamePlayer?.user;
        return user ? [{ id: user.id, name: user.name }] : [];
      }),
    })),
    matches: row.matches.map((match) => ({
      id: match.id,
      knockoutRound: match.knockoutRound,
      knockoutPosition: match.knockoutPosition,
      startTime: match.startTime,
      courtName: hubMatchCourtName(row, match, locale),
      slot1GameTeamId: match.slot1GameTeamId,
      slot2GameTeamId: match.slot2GameTeamId,
      status: match.status,
      result: matchOutcome(match.sets).result,
      walkoverGameTeamId: match.walkoverGameTeamId,
    })),
  });
}

function tournamentKnockoutFromRow(
  row: HubQueryRow,
  viewerUserId: string,
  locale: Locale,
): HubListTournamentKnockout | null {
  if (!hasKnockout(row.format, row.tournamentShape)) {
    return null;
  }
  const rounds =
    row.drawPostedAt != null
      ? knockoutRoundsFromRow(row, viewerUserId, locale)
      : null;
  if (!rounds) {
    return {
      roundCount: plannedKnockoutRoundCount(row),
      currentRoundName: null,
      champion: null,
    };
  }
  return {
    roundCount: rounds.length,
    currentRoundName: knockoutCurrentRound(rounds)?.name ?? null,
    champion: knockoutChampion(rounds)?.name ?? null,
  };
}

function userPassesHubJoinGate(
  row: HubQueryRow,
  userId: string,
  memberGroupIds: ReadonlySet<string>,
) {
  // A Group's Game shown in Public seats a new player through the Group
  // (ADR-0122), so the Register doors are its members'.
  if (row.groupId) {
    return memberGroupIds.has(row.groupId);
  }
  if (row.isPublic) {
    return true;
  }
  return row.createdBy === userId;
}

export function viewerParticipation(
  row: HubQueryRow,
  viewer: {
    userId: string;
    myTeamIds: ReadonlySet<string>;
  },
) {
  const isRegistered = row.players.some(
    (player) => player.userId === viewer.userId,
  );
  const isWaitlisted = row.waitlist.some(
    (entry) =>
      entry.userId === viewer.userId ||
      (entry.teamId != null && viewer.myTeamIds.has(entry.teamId)),
  );
  const isSeated = row.teams.some((team) =>
    team.players.some((link) => link.gamePlayer?.user?.id === viewer.userId),
  );
  return { isRegistered, isWaitlisted, isSeated };
}

export function viewerIsParticipantOnRow(
  row: HubQueryRow,
  viewer: {
    userId: string;
    myTeamIds: ReadonlySet<string>;
  },
) {
  const participation = viewerParticipation(row, viewer);
  return (
    participation.isRegistered ||
    participation.isWaitlisted ||
    participation.isSeated
  );
}

export async function participantGameIdsForViewer(
  database: HubListDb,
  userId: string,
  myTeamIds: ReadonlySet<string>,
) {
  const players = await database.query.gamePlayers.findMany({
    where: eq(gamePlayers.userId, userId),
    columns: { gameId: true },
  });
  const waitlistWhere =
    myTeamIds.size === 0
      ? eq(gameWaitlist.userId, userId)
      : or(
          eq(gameWaitlist.userId, userId),
          inArray(gameWaitlist.teamId, [...myTeamIds]),
        );
  const waitlisted = await database.query.gameWaitlist.findMany({
    where: waitlistWhere,
    columns: { gameId: true },
  });
  return new Set([
    ...players.map((row) => row.gameId),
    ...waitlisted.map((row) => row.gameId),
  ]);
}

export function toHubListRow(
  row: HubQueryRow,
  viewer: HubViewer,
  now: Date,
): HubListRow {
  const registeredUserCount = row.players.length;
  const registeredTeamCount = row.teams.length;
  const { isRegistered, isWaitlisted, isSeated } = viewerParticipation(
    row,
    viewer,
  );
  const registrationStatus = registrationStatusFromState(
    row,
    now,
    registeredUserCount,
    registeredTeamCount,
  );
  const passesGate = userPassesHubJoinGate(
    row,
    viewer.userId,
    viewer.memberGroupIds,
  );
  const cleared = viewerClearedOnRow(row, viewer);
  const joinRequestPending =
    (row.requiresApproval ?? false) &&
    (viewer.pendingJoinRequestGameIds?.has(row.id) ?? false);
  const mayAskForSeat = (!row.isHidden || cleared) && !joinRequestPending;
  const candidate = {
    id: row.id,
    groupId: row.groupId,
    cancelledAt: row.cancelledAt,
    windowStart: row.windowStart,
    windowEnd: row.windowEnd,
    createdAt: row.createdAt,
    format: row.format,
    matches: row.matches,
  };

  return {
    id: row.id,
    name: row.name,
    hasCustomName: row.hasCustomName,
    format: row.format,
    registrationMode: row.registrationMode,
    sport: row.sport,
    genderTag: row.genderTag ?? null,
    series:
      row.series && row.seriesEdition != null
        ? { ...row.series, edition: row.seriesEdition }
        : null,
    isPublic: row.isPublic,
    newPlayersAsk: row.newPlayersAsk ?? true,
    rated: row.rated,
    ratingScope: gameRatingScope(row),
    groupId: row.groupId,
    groupName: row.group?.name ?? null,
    startTime: gameListTime(candidate),
    windowStart: row.windowStart,
    windowEnd: row.windowEnd,
    venue: row.venue
      ? {
          id: row.venue.id,
          name: row.venue.name,
          city: row.venue.city,
        }
      : null,
    pricePerPlayerFils: row.pricePerPlayerFils,
    levelMinTenths: row.levelMinTenths,
    levelMaxTenths: row.levelMaxTenths,
    registeredUserCount,
    playersAllowed: row.playersAllowed,
    registeredTeamCount,
    teamsAllowed: row.teamsAllowed,
    registrationStatus,
    isRegistered,
    isSeated,
    isWaitlisted,
    canRegister:
      registrationStatus === "open" &&
      passesGate &&
      mayAskForSeat &&
      !isRegistered &&
      !isWaitlisted,
    canWaitlist:
      !isPartnerRequiredGame(row) &&
      registrationStatus === "full" &&
      passesGate &&
      mayAskForSeat &&
      !isRegistered &&
      !isWaitlisted,
    sides: sidesFromRow(row, viewer.userId),
    poolCount: row.poolCount,
    tournamentShape: row.tournamentShape,
    tournament: tournamentFromRow(row, viewer.userId, viewer.locale),
    matchId: null,
    roundNumber: null,
    roundCount: null,
    courtName: null,
    poolMatch: null,
    knockoutMatch: null,
    myTournament: myTournamentFromRow(row, viewer.userId, viewer.locale),
    football: footballFromRow(row, viewer.userId),
    challenge: row.challengeId != null,
    requiresApproval: row.requiresApproval ?? false,
    isHidden: row.isHidden ?? false,
    viewerNeedsApproval:
      (row.requiresApproval ?? false) && !cleared && !isRegistered,
    joinRequestPending,
  };
}

function sidesFromMatch(
  row: HubQueryRow,
  match: HubQueryRow["matches"][number],
  viewerUserId: string,
): HubListSide[] {
  function sideForTeam(teamId: string | null, sideIndex: number): HubListSide {
    const team = row.teams.find((item) => item.id === teamId);
    return { sideIndex, ...teamOccupants(team, viewerUserId) };
  }
  return [
    sideForTeam(match.slot1GameTeamId, 1),
    sideForTeam(match.slot2GameTeamId, 2),
  ];
}

function poolRoundCount(row: HubQueryRow) {
  return postedRoundCount(row.matches);
}

function viewerSitsOnMatch(
  row: HubQueryRow,
  match: HubQueryRow["matches"][number],
  userId: string,
) {
  return row.teams.some(
    (team) =>
      (team.id === match.slot1GameTeamId ||
        team.id === match.slot2GameTeamId) &&
      team.players.some((link) => link.gamePlayer?.user?.id === userId),
  );
}

function isOpenMatch(match: HubQueryRow["matches"][number]) {
  return match.status !== "completed" && match.status !== "cancelled";
}

export function poolTablesFromRow(
  row: HubQueryRow,
  viewerUserId: string,
  locale: Locale,
) {
  return computePoolTables({
    format: row.format,
    poolCount: row.poolCount,
    viewerUserId,
    locale,
    storedRoundCount: row.roundCount,
    gameTeams: row.teams.map((team) => ({
      id: team.id,
      name: null,
      sideIndex: team.sideIndex,
      poolIndex: team.poolIndex,
      members: team.players.flatMap((link) => {
        const user = link.gamePlayer?.user;
        return user ? [{ id: user.id, name: user.name }] : [];
      }),
    })),
    matches: row.matches,
  });
}

function viewerPoolMatch(
  row: HubQueryRow,
  viewerUserId: string,
  locale: Locale,
): HubListPoolMatch | null {
  const tables = poolTablesFromRow(row, viewerUserId, locale);
  const pool = tables?.pools.find(
    (item) => item.poolIndex === tables.viewerPoolIndex,
  );
  if (!pool) {
    return null;
  }
  const viewerRow = pool.rows.find((item) => item.isViewer);
  return {
    poolLabel: poolLetter(pool.poolIndex),
    poolSize: pool.rows.length,
    viewerPosition: viewerRow?.played != null ? viewerRow.position : null,
    lastResult: lastSettledRound(pool.viewerRounds),
  };
}

/**
 * The viewer's side of a posted Groups only tournament, for the one-card
 * Games list (ADR-0074). Null for every other Game, and when the viewer has
 * no Game team in a Pool.
 */
export function myTournamentFromRow(
  row: HubQueryRow,
  viewerUserId: string,
  locale: Locale,
): HubListMyTournament | null {
  if (
    row.drawPostedAt == null ||
    !hasPools(row.format, row.poolCount) ||
    hasKnockout(row.format, row.tournamentShape)
  ) {
    return null;
  }
  const tables = poolTablesFromRow(row, viewerUserId, locale);
  const pool = tables?.pools.find(
    (item) => item.poolIndex === tables.viewerPoolIndex,
  );
  const viewerTeam = row.teams.find((team) =>
    team.players.some((link) => link.gamePlayer?.user?.id === viewerUserId),
  );
  if (!tables || !pool || !viewerTeam || pool.viewerRounds.length === 0) {
    return null;
  }
  const teamsById = new Map(row.teams.map((team) => [team.id, team]));
  const matchesById = new Map(row.matches.map((match) => [match.id, match]));
  const viewerRow = pool.rows.find((item) => item.isViewer);
  const winner =
    pool.finished && pool.winnerGameTeamId
      ? teamOccupants(teamsById.get(pool.winnerGameTeamId), viewerUserId)
      : null;
  return {
    viewerTeam: teamOccupants(viewerTeam, viewerUserId),
    poolLabel: poolLetter(pool.poolIndex),
    poolSize: pool.rows.length,
    poolCount: tables.pools.length,
    viewerPosition: viewerRow?.played != null ? viewerRow.position : null,
    poolFinished: pool.finished,
    winner,
    roundOnCourt: roundOnCourt(row.matches),
    rounds: pool.viewerRounds.map((round) => ({
      matchId: round.matchId,
      roundNumber: round.roundNumber,
      courtName: hubMatchCourtName(row, matchesById.get(round.matchId), locale),
      completed: round.status === "completed",
      cancelled: round.cancelled,
      outcome: round.viewerOutcome,
      viewerSets: round.sets.flatMap((set) =>
        set.viewerGamesWon != null && set.opponentGamesWon != null
          ? [{ viewer: set.viewerGamesWon, opponent: set.opponentGamesWon }]
          : [],
      ),
      opponent: teamOccupants(
        teamsById.get(round.opponentGameTeamId),
        viewerUserId,
      ),
    })),
  };
}

function lastSettledRound(
  rounds: readonly ViewerRoundResult[],
): HubListPoolMatch["lastResult"] {
  const settled = rounds.flatMap(
    (round): NonNullable<HubListPoolMatch["lastResult"]>[] => {
      if (round.roundNumber == null) {
        return [];
      }
      if (round.cancelled) {
        return [
          {
            roundNumber: round.roundNumber,
            outcome: "cancelled",
            viewerSets: [],
          },
        ];
      }
      if (round.viewerOutcome == null) {
        return [];
      }
      return [
        {
          roundNumber: round.roundNumber,
          outcome: round.viewerOutcome,
          viewerSets: round.sets.flatMap((set) =>
            set.viewerGamesWon != null && set.opponentGamesWon != null
              ? [{ viewer: set.viewerGamesWon, opponent: set.opponentGamesWon }]
              : [],
          ),
        },
      ];
    },
  );
  return settled[settled.length - 1] ?? null;
}

function knockoutRoundCount(row: HubQueryRow) {
  let max = 0;
  for (const match of row.matches) {
    if (match.knockoutRound != null && match.knockoutRound > max) {
      max = match.knockoutRound;
    }
  }
  return max;
}

/**
 * My Games and the Home carousel expand a posted drawn tournament into one
 * row per open Pool Match or Knockout Match the viewer's Game team sits on
 * (ADR-0018, ADR-0020). A Knockout Match whose slot is still a placeholder
 * has no team of the viewer's in it, so it is not listed. Group home and
 * pickup keep calling `toHubListRow` only.
 */
export function expandDrawnTournamentHubRows(
  row: HubQueryRow,
  hubRow: HubListRow,
  viewer: Pick<HubViewer, "userId" | "locale">,
): HubListRow[] {
  const viewerUserId = viewer.userId;
  if (
    !isDrawnTournament(row.format, row.poolCount, row.tournamentShape) ||
    row.drawPostedAt == null
  ) {
    return [hubRow];
  }
  const mine = row.matches.filter(
    (match) =>
      isOpenMatch(match) && viewerSitsOnMatch(row, match, viewerUserId),
  );
  if (mine.length === 0) {
    return [hubRow];
  }
  const withPools = hasPools(row.format, row.poolCount);
  const roundCount = withPools ? poolRoundCount(row) : null;
  const poolMatch = withPools
    ? viewerPoolMatch(row, viewerUserId, viewer.locale)
    : null;
  const knockoutRounds = knockoutRoundCount(row);
  // Only a Social from before one-day windows dates its Matches one by one.
  const spreadOverWeeks =
    row.windowStart != null &&
    row.windowEnd != null &&
    !isOneDayTournamentWindow(row.windowStart, row.windowEnd);
  // A Social's Matches have no clock time (ADR-0117): they follow their Round.
  return [...mine]
    .sort(
      (left, right) =>
        (left.roundNumber ?? Number.MAX_SAFE_INTEGER) -
          (right.roundNumber ?? Number.MAX_SAFE_INTEGER) ||
        left.id.localeCompare(right.id),
    )
    .map((match) => {
      const sides = sidesFromMatch(row, match, viewerUserId);
      const registeredUserCount = sides.reduce(
        (count, side) => count + (side.left ? 1 : 0) + (side.right ? 1 : 0),
        0,
      );
      const knockoutMatch =
        match.knockoutRound != null
          ? { round: match.knockoutRound, roundCount: knockoutRounds }
          : null;
      return {
        ...hubRow,
        startTime: spreadOverWeeks
          ? (match.startTime ?? hubRow.startTime)
          : hubRow.startTime,
        matchId: match.id,
        roundNumber: knockoutMatch ? null : match.roundNumber,
        roundCount: knockoutMatch ? null : roundCount,
        courtName: hubMatchCourtName(row, match, viewer.locale),
        sides,
        registeredUserCount,
        playersAllowed: 4,
        canRegister: false,
        canWaitlist: false,
        poolMatch: knockoutMatch ? null : poolMatch,
        knockoutMatch,
      };
    });
}

const KNOCKOUT_AFTER_POOL_ROUNDS = 1000;

function expandedRoundOrder(row: HubListRow) {
  if (row.knockoutMatch) {
    return KNOCKOUT_AFTER_POOL_ROUNDS + row.knockoutMatch.round;
  }
  return row.roundNumber ?? 0;
}

export function sortExpandedHubListRows(rows: HubListRow[]) {
  return [...rows].sort((left, right) => {
    const byTime = left.startTime.getTime() - right.startTime.getTime();
    if (byTime !== 0) {
      return byTime;
    }
    // One Social's rows share its start: Pool Rounds in order, then the Knockout.
    const byRound = expandedRoundOrder(left) - expandedRoundOrder(right);
    if (byRound !== 0) {
      return byRound;
    }
    return (left.matchId ?? left.id).localeCompare(right.matchId ?? right.id);
  });
}

export async function applyViewerLevelRangeToHubRows(
  database: HubListDb,
  rows: HubListRow[],
  games: Array<{
    id: string;
    sport: string | null;
    createdBy: string;
    groupId: string | null;
    challengeId: string | null;
    levelMinTenths: number | null;
    levelMaxTenths: number | null;
  }>,
  userId: string,
): Promise<HubListRow[]> {
  const byId = new Map(games.map((game) => [game.id, game]));
  return Promise.all(
    rows.map(async (row) => {
      const game = byId.get(row.id);
      if (!game) {
        return row;
      }
      if (await userAllowedByLevelRange(database, game, userId)) {
        return row;
      }
      return {
        ...row,
        canRegister: false,
        canWaitlist: false,
      };
    }),
  );
}

export async function queryHubGames(
  database: HubListDb,
  where: SQL | undefined,
) {
  const rows = await database.query.games.findMany({
    where,
    columns: hubListColumns,
    with: hubListWith,
  });
  return withSeriesEditions(database, rows);
}
