import {
  and,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  or,
  type SQLWrapper,
} from "drizzle-orm";

import {
  challenges,
  gamePlayers,
  gameTeamPlayers,
  gameTeams,
  games,
  GroupSportEnum,
  kingPlaceAwards,
  levelCheckBallots,
  levelCheckResults,
  levelDisputes,
  levelOverrides,
  matches,
  ratingEvents,
  ratings,
  user,
  type DbTx,
} from "@repo/db";
import {
  displayLabelFromStoredBand,
  type AssignableDisplayLevelBand,
} from "@repo/domain/level-bands";
import { LEVEL_BAND_MIN_TENTHS } from "@repo/domain/level-range";

import type {
  PadelLedger,
  ReplayKingGame,
  ReplayLevelCheck,
  ReplayMatch,
} from "#src/ratings/padel-replay";
import { isUnclaimed } from "#src/unclaimed-players/is-unclaimed";

const PADEL = GroupSportEnum.PADEL;

export type UpcomingLevelRangeSeat = {
  gameId: string;
  userId: string;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
};

export type OpenLevelDispute = {
  disputeId: string;
  levelOverrideId: string;
  raisedAt: Date;
};

export type LevelMinimumAboveCeiling = {
  kind: "game" | "challenge";
  id: string;
  levelMinTenths: number;
  /** A Game's start, a Challenge's expiry. */
  at: Date;
};

function padelMatchIds(tx: DbTx) {
  return tx
    .selectDistinct({ id: ratingEvents.matchId })
    .from(ratingEvents)
    .where(eq(ratingEvents.sport, PADEL));
}

function padelRatings(tx: DbTx) {
  return tx
    .select({
      userId: ratings.userId,
      sport: ratings.sport,
      mu: ratings.mu,
      phi: ratings.phi,
      sigma: ratings.sigma,
      levelBand: ratings.levelBand,
      declaredBand: ratings.declaredBand,
      ceilingBand: ratings.ceilingBand,
      selfDeclaredAt: ratings.selfDeclaredAt,
      lastRatedAt: ratings.lastRatedAt,
      createdAt: ratings.createdAt,
    })
    .from(ratings)
    .where(eq(ratings.sport, PADEL));
}

function padelEvents(tx: DbTx) {
  return tx
    .select({
      id: ratingEvents.id,
      userId: ratingEvents.userId,
      sport: ratingEvents.sport,
      matchId: ratingEvents.matchId,
      outcomeScore: ratingEvents.outcomeScore,
      weight: ratingEvents.weight,
      muBefore: ratingEvents.muBefore,
      phiBefore: ratingEvents.phiBefore,
      sigmaBefore: ratingEvents.sigmaBefore,
      muAfter: ratingEvents.muAfter,
      phiAfter: ratingEvents.phiAfter,
      sigmaAfter: ratingEvents.sigmaAfter,
      levelBandBefore: ratingEvents.levelBandBefore,
      lastRatedAtBefore: ratingEvents.lastRatedAtBefore,
      reliabilityPart: ratingEvents.reliabilityPart,
      proveItPart: ratingEvents.proveItPart,
      lowerBandPart: ratingEvents.lowerBandPart,
      ceilingPart: ratingEvents.ceilingPart,
      reliabilityLossFactor: ratingEvents.reliabilityLossFactor,
      createdAt: ratingEvents.createdAt,
    })
    .from(ratingEvents)
    .where(eq(ratingEvents.sport, PADEL));
}

function padelOverrides(tx: DbTx) {
  return tx
    .select({
      id: levelOverrides.id,
      userId: levelOverrides.userId,
      sport: levelOverrides.sport,
      muBefore: levelOverrides.muBefore,
      phiBefore: levelOverrides.phiBefore,
      sigmaBefore: levelOverrides.sigmaBefore,
      levelBandBefore: levelOverrides.levelBandBefore,
      muAfter: levelOverrides.muAfter,
      phiAfter: levelOverrides.phiAfter,
      sigmaAfter: levelOverrides.sigmaAfter,
      levelBandAfter: levelOverrides.levelBandAfter,
      setByRole: levelOverrides.setByRole,
      ceilingBand: levelOverrides.ceilingBand,
      createdAt: levelOverrides.createdAt,
    })
    .from(levelOverrides)
    .where(eq(levelOverrides.sport, PADEL));
}

function padelAwards(tx: DbTx) {
  return tx
    .select({
      id: kingPlaceAwards.id,
      userId: kingPlaceAwards.userId,
      sport: kingPlaceAwards.sport,
      gameId: kingPlaceAwards.gameId,
      finalPlace: kingPlaceAwards.finalPlace,
      wins: kingPlaceAwards.wins,
      fieldMu: kingPlaceAwards.fieldMu,
      fieldPhi: kingPlaceAwards.fieldPhi,
      lowerBandPart: kingPlaceAwards.lowerBandPart,
      ceilingPart: kingPlaceAwards.ceilingPart,
      muBefore: kingPlaceAwards.muBefore,
      phiBefore: kingPlaceAwards.phiBefore,
      sigmaBefore: kingPlaceAwards.sigmaBefore,
      muAfter: kingPlaceAwards.muAfter,
      phiAfter: kingPlaceAwards.phiAfter,
      sigmaAfter: kingPlaceAwards.sigmaAfter,
      levelBandBefore: kingPlaceAwards.levelBandBefore,
      lastRatedAtBefore: kingPlaceAwards.lastRatedAtBefore,
      createdAt: kingPlaceAwards.createdAt,
    })
    .from(kingPlaceAwards)
    .where(eq(kingPlaceAwards.sport, PADEL));
}

function padelLevelCheckMatchIds(tx: DbTx) {
  return tx
    .selectDistinct({ id: levelCheckResults.matchId })
    .from(levelCheckResults)
    .where(eq(levelCheckResults.sport, PADEL));
}

function padelLevelChecks(tx: DbTx) {
  return tx
    .select({
      id: levelCheckResults.id,
      userId: levelCheckResults.userId,
      sport: levelCheckResults.sport,
      matchId: levelCheckResults.matchId,
      verdictLevelHundredths: levelCheckResults.verdictLevelHundredths,
      agreed: levelCheckResults.agreed,
      ballotsCounted: levelCheckResults.ballotsCounted,
      weight: levelCheckResults.weight,
      muBefore: levelCheckResults.muBefore,
      phiBefore: levelCheckResults.phiBefore,
      muAfter: levelCheckResults.muAfter,
      phiAfter: levelCheckResults.phiAfter,
      ceilingPart: levelCheckResults.ceilingPart,
      levelBandBefore: levelCheckResults.levelBandBefore,
      createdAt: levelCheckResults.createdAt,
    })
    .from(levelCheckResults)
    .where(eq(levelCheckResults.sport, PADEL));
}

function levelCheckAnswers(tx: DbTx, matchIds: SQLWrapper) {
  return tx
    .select({
      matchId: levelCheckBallots.matchId,
      raterUserId: levelCheckBallots.raterUserId,
      rateeUserId: levelCheckBallots.rateeUserId,
      band: levelCheckBallots.band,
    })
    .from(levelCheckBallots)
    .where(inArray(levelCheckBallots.matchId, matchIds));
}

function ratedMatches(tx: DbTx, matchIds: SQLWrapper) {
  return tx
    .select({
      id: matches.id,
      groupId: games.groupId,
      slot1GameTeamId: matches.slot1GameTeamId,
      slot2GameTeamId: matches.slot2GameTeamId,
    })
    .from(matches)
    .innerJoin(games, eq(games.id, matches.gameId))
    .where(inArray(matches.id, matchIds));
}

/**
 * The same read as `applyRatedMatch`'s, so each side's players come back in
 * the order the live writer saw them.
 */
function matchTeamPlayers(tx: DbTx, matchGameIds: SQLWrapper) {
  return tx.query.gameTeamPlayers.findMany({
    where: inArray(
      gameTeamPlayers.gameTeamId,
      tx
        .select({ id: gameTeams.id })
        .from(gameTeams)
        .where(inArray(gameTeams.gameId, matchGameIds)),
    ),
    columns: { gameTeamId: true },
    with: { gamePlayer: { columns: { userId: true } } },
  });
}

/** The same read as `applyKingPlaceAwards`'s, for the same reason. */
function kingGameTeams(tx: DbTx, kingGameIds: SQLWrapper) {
  return tx.query.gameTeams.findMany({
    where: inArray(gameTeams.gameId, kingGameIds),
    columns: { gameId: true, startCourt: true, finalPlace: true },
    with: {
      players: { with: { gamePlayer: { columns: { userId: true } } } },
    },
  });
}

/** Every player with a padel Rating or a seat on one of those Games. */
function seatedPlayers(
  tx: DbTx,
  matchGameIds: SQLWrapper,
  kingGameIds: SQLWrapper,
) {
  return tx
    .select({
      id: user.id,
      name: user.name,
      guestAt: user.guestAt,
      clerkId: user.clerkId,
      addedAt: user.addedAt,
    })
    .from(user)
    .where(
      or(
        inArray(
          user.id,
          tx
            .select({ id: ratings.userId })
            .from(ratings)
            .where(eq(ratings.sport, PADEL)),
        ),
        inArray(
          user.id,
          tx
            .select({ id: gamePlayers.userId })
            .from(gamePlayers)
            .where(
              or(
                inArray(gamePlayers.gameId, matchGameIds),
                inArray(gamePlayers.gameId, kingGameIds),
              ),
            ),
        ),
      ),
    );
}

function usersByTeam(
  links: Awaited<ReturnType<typeof matchTeamPlayers>>,
): Map<string, string[]> {
  const byTeam = new Map<string, string[]>();
  for (const link of links) {
    const userId = link.gamePlayer.userId;
    if (!userId) {
      continue;
    }
    byTeam.set(link.gameTeamId, [
      ...(byTeam.get(link.gameTeamId) ?? []),
      userId,
    ]);
  }
  return byTeam;
}

function replayMatches(
  rows: Awaited<ReturnType<typeof ratedMatches>>,
  links: Awaited<ReturnType<typeof matchTeamPlayers>>,
): ReplayMatch[] {
  const byTeam = usersByTeam(links);
  const side = (gameTeamId: string | null) =>
    gameTeamId ? (byTeam.get(gameTeamId) ?? []) : null;
  return rows.map((row) => ({
    id: row.id,
    verified: row.groupId != null,
    slot1: side(row.slot1GameTeamId),
    slot2: side(row.slot2GameTeamId),
  }));
}

/** Each King of the court Game's Game teams with a starting court. */
function replayKingGames(
  teams: Awaited<ReturnType<typeof kingGameTeams>>,
): ReplayKingGame[] {
  const teamsByGame = new Map<string, ReplayKingGame["teams"]>();
  for (const team of teams) {
    if (team.startCourt == null) {
      continue;
    }
    teamsByGame.set(team.gameId, [
      ...(teamsByGame.get(team.gameId) ?? []),
      {
        finalPlace: team.finalPlace,
        userIds: [
          ...new Set(
            team.players.flatMap((link) => link.gamePlayer.userId ?? []),
          ),
        ],
      },
    ]);
  }
  return [...teamsByGame].map(([id, gameTeams]) => ({ id, teams: gameTeams }));
}

function answerKey(matchId: string, userId: string) {
  return `${matchId}:${userId}`;
}

/**
 * Each settled Level check with the bands of the answers that count, read as
 * `countedLevelCheckAnswers` reads them: from a player seated on the Match
 * about another seated player.
 */
function replayLevelChecks(
  rows: Awaited<ReturnType<typeof padelLevelChecks>>,
  answers: Awaited<ReturnType<typeof levelCheckAnswers>>,
  sides: readonly ReplayMatch[],
): ReplayLevelCheck[] {
  const seatedByMatch = new Map(
    sides.map((match) => [
      match.id,
      new Set([...(match.slot1 ?? []), ...(match.slot2 ?? [])]),
    ]),
  );
  const bandsByPlayer = new Map<string, AssignableDisplayLevelBand[]>();
  for (const answer of answers) {
    const seated = seatedByMatch.get(answer.matchId);
    if (!seated?.has(answer.raterUserId) || !seated.has(answer.rateeUserId)) {
      continue;
    }
    const key = answerKey(answer.matchId, answer.rateeUserId);
    bandsByPlayer.set(key, [
      ...(bandsByPlayer.get(key) ?? []),
      displayLabelFromStoredBand(answer.band),
    ]);
  }
  return rows.map((row) => ({
    ...row,
    answers: bandsByPlayer.get(answerKey(row.matchId, row.userId)) ?? [],
  }));
}

/**
 * Reads the padel ledger: every padel Rating, rating event, Level override,
 * Place award and settled Level check, each event's Match with its Game
 * teams, each Place award's Game teams, the players they seat, and the
 * answers each Level check counted. Never reads a football row.
 */
export async function loadPadelLedger(tx: DbTx): Promise<PadelLedger> {
  const matchIds = padelMatchIds(tx);
  const matchGameIds = tx
    .selectDistinct({ id: matches.gameId })
    .from(matches)
    .where(inArray(matches.id, matchIds));
  const kingGameIds = tx
    .selectDistinct({ id: kingPlaceAwards.gameId })
    .from(kingPlaceAwards)
    .where(eq(kingPlaceAwards.sport, PADEL));
  const levelCheckMatchIds = padelLevelCheckMatchIds(tx);
  const levelCheckGameIds = tx
    .selectDistinct({ id: matches.gameId })
    .from(matches)
    .where(inArray(matches.id, levelCheckMatchIds));

  const [
    ratingRows,
    eventRows,
    overrideRows,
    awardRows,
    matchRows,
    slotLinks,
    kingTeams,
    playerRows,
    levelCheckRows,
    levelCheckAnswerRows,
    levelCheckMatchRows,
    levelCheckSlotLinks,
  ] = await Promise.all([
    padelRatings(tx),
    padelEvents(tx),
    padelOverrides(tx),
    padelAwards(tx),
    ratedMatches(tx, matchIds),
    matchTeamPlayers(tx, matchGameIds),
    kingGameTeams(tx, kingGameIds),
    seatedPlayers(tx, matchGameIds, kingGameIds),
    padelLevelChecks(tx),
    levelCheckAnswers(tx, levelCheckMatchIds),
    ratedMatches(tx, levelCheckMatchIds),
    matchTeamPlayers(tx, levelCheckGameIds),
  ]);

  return {
    ratings: ratingRows,
    events: eventRows,
    overrides: overrideRows,
    awards: awardRows,
    levelChecks: replayLevelChecks(
      levelCheckRows,
      levelCheckAnswerRows,
      replayMatches(levelCheckMatchRows, levelCheckSlotLinks),
    ),
    matches: replayMatches(matchRows, slotLinks),
    kingGames: replayKingGames(kingTeams),
    players: playerRows.map((row) => ({
      id: row.id,
      name: row.name,
      guest: row.guestAt != null,
      accountHolder: !isUnclaimed(row),
    })),
  };
}

/** Every player seated on an upcoming padel Game that has a Game Level range. */
export async function loadUpcomingLevelRangeSeats(
  tx: DbTx,
  now: Date,
): Promise<UpcomingLevelRangeSeat[]> {
  const rows = await tx
    .select({
      gameId: games.id,
      userId: gamePlayers.userId,
      levelMinTenths: games.levelMinTenths,
      levelMaxTenths: games.levelMaxTenths,
    })
    .from(games)
    .innerJoin(gamePlayers, eq(gamePlayers.gameId, games.id))
    .where(
      and(
        eq(games.sport, PADEL),
        isNull(games.cancelledAt),
        gt(games.windowStart, now),
        isNotNull(gamePlayers.userId),
        or(isNotNull(games.levelMinTenths), isNotNull(games.levelMaxTenths)),
      ),
    );
  return rows.flatMap((row) =>
    row.userId ? [{ ...row, userId: row.userId }] : [],
  );
}

/** Every open Level dispute on a padel Level override. */
export async function loadOpenLevelDisputes(
  tx: DbTx,
): Promise<OpenLevelDispute[]> {
  return tx
    .select({
      disputeId: levelDisputes.id,
      levelOverrideId: levelDisputes.levelOverrideId,
      raisedAt: levelDisputes.createdAt,
    })
    .from(levelDisputes)
    .innerJoin(
      levelOverrides,
      eq(levelOverrides.id, levelDisputes.levelOverrideId),
    )
    .where(
      and(eq(levelDisputes.status, "open"), eq(levelOverrides.sport, PADEL)),
    );
}

/**
 * Every upcoming padel Game and open padel Challenge whose Level minimum is
 * B or above: after the recalculation only a placed player passes it.
 */
export async function loadLevelMinimumsAboveCeiling(
  tx: DbTx,
  now: Date,
): Promise<LevelMinimumAboveCeiling[]> {
  const minimum = LEVEL_BAND_MIN_TENTHS.B2;
  const [gameRows, challengeRows] = await Promise.all([
    tx
      .select({
        id: games.id,
        levelMinTenths: games.levelMinTenths,
        at: games.windowStart,
      })
      .from(games)
      .where(
        and(
          eq(games.sport, PADEL),
          isNull(games.cancelledAt),
          gt(games.windowStart, now),
          gte(games.levelMinTenths, minimum),
        ),
      ),
    tx
      .select({
        id: challenges.id,
        levelMinTenths: challenges.levelMinTenths,
        at: challenges.expiresAt,
      })
      .from(challenges)
      .where(
        and(
          eq(challenges.sport, PADEL),
          eq(challenges.status, "open"),
          gt(challenges.expiresAt, now),
          gte(challenges.levelMinTenths, minimum),
        ),
      ),
  ]);
  return [
    ...gameRows.map((row) => ({ kind: "game" as const, ...row })),
    ...challengeRows.map((row) => ({ kind: "challenge" as const, ...row })),
  ].flatMap(({ levelMinTenths, at, ...row }) =>
    levelMinTenths === null || at === null
      ? []
      : [{ ...row, levelMinTenths, at }],
  );
}
