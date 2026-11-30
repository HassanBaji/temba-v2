import { TRPCError } from "@trpc/server";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";

import { courts, gameTeams, matches as matchesTable } from "@repo/db";

import { matchOutcome } from "@repo/domain/match-outcome";
import { expectedRoundMatchCount } from "@repo/domain/tournament-pairing";
import {
  currentRoundNumber,
  roundOnCourt,
  socialHasStarted,
  socialMatchStarted,
  socialMatchTakesScore,
  tournamentMatchState,
  tournamentRoundState,
  type TournamentMatchState,
  type TournamentRoundState,
} from "@repo/domain/tournament-round-state";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { isGameOrganizer, requireGame } from "#src/games/access";
import { gameReach } from "#src/games/verifier-stamp";
import {
  assertMakesPoolRounds,
  loadTournamentRoundContext,
  roundCancelEffect,
  teamPoints,
  type PostedPoolMatch,
} from "#src/games/tournament-round-context";
import {
  enteredScore,
  mayConfirmEnteredScore,
} from "#src/games/tournament-score";
import { matchSideSeats } from "#src/games/match-result-confirmations";
import { roundCourtPlaces, socialCourtNamer } from "#src/games/social-courts";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type TournamentRoundTeam = {
  gameTeamId: string;
  poolIndex: number;
  members: { id: string; name: string; image: string | null }[];
  points: number;
};

export type TournamentRoundMatch = {
  matchId: string | null;
  position: number;
  poolIndex: number | null;
  /** The Court as its screens print it: a named Court, "Court 3", or one still to be set (ADR-0117). */
  courtName: string | null;
  courtNumber: number | null;
  slot1GameTeamId: string;
  slot2GameTeamId: string;
  state: TournamentMatchState | "draft";
  slot1GamesWon: number | null;
  slot2GamesWon: number | null;
  enteredBySlot: 1 | 2 | null;
  enteredByName: string | null;
  standsAt: Date | null;
  viewerSlot: 1 | 2 | null;
  canEnterScore: boolean;
  canConfirm: boolean;
  canMarkNotFinished: boolean;
  canSwap: boolean;
};

export type TournamentRound = {
  roundNumber: number;
  state: TournamentRoundState;
  expectedMatchCount: number;
  /** The Court of each Match position, for a Round still being paired. */
  courts: { courtName: string | null; courtNumber: number | null }[];
  matches: TournamentRoundMatch[];
  /**
   * What the Organizer's Cancel does to this Round: `remove` takes it off the
   * schedule, `void` keeps it as cancelled and drops its scores. Null when
   * the viewer may not cancel it.
   */
  cancelEffect: "remove" | "void" | null;
};

/**
 * Every Pool Round of a posted draw with each Match's state and what the
 * viewer may do with it. Draft Rounds are the Organizer's alone: everyone
 * else sees them as not made.
 */
export async function tournamentRounds(
  database: DbClient,
  args: { gameId: string; userId: string; now?: Date; locale?: Locale },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const now = args.now ?? new Date();
  const game = await requireGame(database, args.gameId, locale);
  if (!(await gameReach(database, game, args.userId))) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: messagesFor(locale).game.errors.notFound,
    });
  }
  assertMakesPoolRounds(game, locale);
  const organizer = await isGameOrganizer(database, game, args.userId);
  const context = await loadTournamentRoundContext(database, game);

  const teamRows = await database.query.gameTeams.findMany({
    where: eq(gameTeams.gameId, game.id),
    columns: { id: true, poolIndex: true },
    with: {
      players: {
        with: {
          gamePlayer: {
            with: {
              user: { columns: { id: true, name: true, image: true } },
            },
          },
        },
      },
    },
  });
  const points = teamPoints(context);
  const teams: TournamentRoundTeam[] = teamRows.flatMap((team) =>
    team.poolIndex == null
      ? []
      : [
          {
            gameTeamId: team.id,
            poolIndex: team.poolIndex,
            members: team.players
              .sort((left, right) =>
                (left.position ?? "").localeCompare(right.position ?? ""),
              )
              .flatMap((link) =>
                link.gamePlayer.user ? [link.gamePlayer.user] : [],
              ),
            points: points[team.id] ?? 0,
          },
        ],
  );
  const membersOf = new Map(
    teams.map((team) => [team.gameTeamId, team.members]),
  );
  const viewerTeam = teams.find((team) =>
    team.members.some((member) => member.id === args.userId),
  );

  // A posted Match keeps the Court it was given, even one since un-named.
  const courtIds = [
    ...new Set(
      [...context.posted.values()]
        .flat()
        .flatMap((match) => (match.courtId ? [match.courtId] : []))
        .concat(context.courts.named.map((court) => court.id)),
    ),
  ];
  const courtRows =
    courtIds.length === 0
      ? []
      : await database.query.courts.findMany({
          where: inArray(courts.id, courtIds),
          columns: { id: true, name: true },
        });
  const namedCourt = new Map(courtRows.map((court) => [court.id, court.name]));
  const courtNameOf = socialCourtNamer(context.courts, locale);
  // The Knockout follows the Pool Rounds, so it counts toward the Round on court too.
  const everyMatch = await database.query.matches.findMany({
    where: eq(matchesTable.gameId, game.id),
    columns: { roundNumber: true, status: true, notFinishedAt: true },
  });
  const onCourt = roundOnCourt(everyMatch);
  const socialStarted = socialHasStarted(game.windowStart, now);

  async function postedMatch(
    match: PostedPoolMatch,
    position: number,
  ): Promise<TournamentRoundMatch> {
    const slot1 = match.slot1GameTeamId ?? "";
    const slot2 = match.slot2GameTeamId ?? "";
    const outcome = matchOutcome(match.sets);
    const state = tournamentMatchState({
      status: match.status,
      notFinishedAt: match.notFinishedAt,
      hasResult: outcome.result !== "none",
      started: socialMatchStarted({
        windowStart: game.windowStart,
        now,
        roundNumber: match.roundNumber,
        roundOnCourt: onCourt,
      }),
    });
    const sides = await matchSideSeats(database, match);
    const entered =
      state === "awaiting_confirmation"
        ? await enteredScore(database, match, sides)
        : null;
    const viewerSlot =
      sides.find((side) => side.userIds.includes(args.userId))?.slot ?? null;
    const set = match.sets[0];
    const live = socialMatchTakesScore(state, socialStarted);
    const enteredByName = entered
      ? (membersOf
          .get(entered.slot === 1 ? slot1 : slot2)
          ?.find((member) => member.id === entered.userId)?.name ?? null)
      : null;
    return {
      matchId: match.id,
      position,
      poolIndex: context.poolOf.get(slot1) ?? null,
      courtName: courtNameOf({
        courtName: match.courtId
          ? (namedCourt.get(match.courtId) ?? null)
          : null,
        courtNumber: match.courtNumber,
      }),
      courtNumber: match.courtNumber,
      slot1GameTeamId: slot1,
      slot2GameTeamId: slot2,
      state,
      slot1GamesWon: set?.slot1GamesWon ?? null,
      slot2GamesWon: set?.slot2GamesWon ?? null,
      enteredBySlot: entered?.slot ?? null,
      enteredByName,
      standsAt: entered?.standsAt ?? null,
      viewerSlot,
      canEnterScore:
        (organizer && (live || state === "confirmed")) ||
        (viewerSlot != null && live),
      canConfirm: mayConfirmEnteredScore({
        state,
        viewerSlot,
        enteredSlot: entered?.slot ?? null,
        organizer,
      }),
      canMarkNotFinished:
        (organizer || viewerSlot != null) &&
        (state === "on_court" || state === "awaiting_confirmation"),
      canSwap:
        organizer &&
        (state === "scheduled" || state === "on_court") &&
        match.sets.length === 0,
    };
  }

  function cancelEffectFor(roundNumber: number) {
    const effect = roundCancelEffect(context, roundNumber);
    if (effect === "none") {
      return null;
    }
    const removable = context.roundCount > 1 && !context.knockoutStarted;
    return effect === "remove" && !removable ? null : effect;
  }

  const rounds: TournamentRound[] = [];
  for (
    let roundNumber = 1;
    roundNumber <= context.roundCount;
    roundNumber += 1
  ) {
    const posted = context.posted.get(roundNumber) ?? [];
    const draft = organizer ? (context.drafts.get(roundNumber) ?? []) : [];
    const expectedMatchCount = expectedRoundMatchCount(
      context.pools,
      roundNumber,
      context.suggested,
    );
    const places = roundCourtPlaces(
      context.courts,
      Math.max(expectedMatchCount, draft.length),
    ).map((place) => ({
      courtNumber: place.courtNumber,
      courtName: courtNameOf({
        courtName: place.courtId
          ? (namedCourt.get(place.courtId) ?? null)
          : null,
        courtNumber: place.courtNumber,
      }),
    }));
    const matches: TournamentRoundMatch[] =
      posted.length > 0
        ? await Promise.all(posted.map(postedMatch))
        : draft.map((pairing, position) => {
            return {
              matchId: null,
              position,
              poolIndex: context.poolOf.get(pairing.slot1GameTeamId) ?? null,
              courtName: places[position]?.courtName ?? null,
              courtNumber: places[position]?.courtNumber ?? null,
              slot1GameTeamId: pairing.slot1GameTeamId,
              slot2GameTeamId: pairing.slot2GameTeamId,
              state: "draft" as const,
              slot1GamesWon: null,
              slot2GamesWon: null,
              enteredBySlot: null,
              enteredByName: null,
              standsAt: null,
              viewerSlot: null,
              canEnterScore: false,
              canConfirm: false,
              canMarkNotFinished: false,
              canSwap: true,
            };
          });
    rounds.push({
      roundNumber,
      state: tournamentRoundState({
        draftCount: draft.length,
        matchStates: matches.flatMap((match) =>
          match.state === "draft" ? [] : [match.state],
        ),
      }),
      expectedMatchCount,
      courts: places,
      matches,
      cancelEffect: organizer ? cancelEffectFor(roundNumber) : null,
    });
  }

  return {
    isOrganizer: organizer,
    roundCount: context.roundCount,
    suggestedRoundCount: context.suggested,
    maxRoundCount: context.maxRoundCount,
    canAddRound:
      organizer &&
      context.roundCount < context.maxRoundCount &&
      !context.knockoutStarted,
    poolCount: context.pools.length,
    courtCount: context.courts.courtCount,
    /** The Game length, or null when not set. */
    matchMinutes: game.matchMinutes,
    viewerGameTeamId: viewerTeam?.gameTeamId ?? null,
    currentRoundNumber: currentRoundNumber(rounds),
    pools: context.pools.map((pool) => ({
      poolIndex: pool.poolIndex,
      gameTeamIds: [...pool.gameTeamIds],
    })),
    teams,
    rounds,
  };
}

export const tournamentRoundsProcedure = protectedProcedure
  .input(z.object({ gameId: z.string().uuid() }))
  .query(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return tournamentRounds(ctx.db, {
      gameId: input.gameId,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
