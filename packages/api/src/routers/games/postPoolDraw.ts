import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { gameTeams, gameWaitlist, games, matches } from "@repo/db";

import {
  buildKnockoutTree,
  buildPoolKnockoutTree,
} from "@repo/domain/tournament-knockout";
import {
  hasKnockout,
  isDrawnTournament,
  isKnockoutOnly,
} from "@repo/domain/tournament-rounds";
import { poolRounds } from "@repo/domain/tournament-schedule";
import {
  resolveQualifiersPerPool,
  resolveRoundCount,
  TOURNAMENT_TEAM_MIN,
} from "@repo/domain/tournament-sizing";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { protectedProcedure } from "#src/trpc";
import { drawOccupantName } from "#src/games/helpers/draw-occupant-name";
import { assertNotAmericano } from "#src/games/assert-not-americano";
import { assertNotKingOfTheCourt } from "#src/games/assert-not-king-of-the-court";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { assertPoolDrawNotPosted } from "#src/games/assert-pool-draw-not-posted";
import { assertGameOrganizer, requireGame } from "#src/games/access";
import { assertTeamsPosted } from "#src/games/assert-teams-posted";
import { lockGame } from "#src/games/lock-rows";
import {
  loadSocialCourts,
  roundCourtPlaces,
  type SocialCourts,
} from "#src/games/social-courts";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

type DrawnSlots = {
  knockoutRound: number | null;
  knockoutPosition: number | null;
  slot1GameTeamId: string | null;
  slot2GameTeamId: string | null;
  slot1SourcePoolIndex: number | null;
  slot1SourcePoolPosition: number | null;
  slot2SourcePoolIndex: number | null;
  slot2SourcePoolPosition: number | null;
};

type DrawnMatch = DrawnSlots & {
  roundNumber: number;
  courtNumber: number | null;
  courtId: string | null;
};

/**
 * Gives every Match of every Round its Court: one Match a Court from Court 1,
 * and the Matches past the Court count wait for one (ADR-0116).
 */
function onCourts<T extends DrawnSlots>(
  rounds: readonly { roundNumber: number; items: readonly T[] }[],
  courts: SocialCourts,
): (T & {
  roundNumber: number;
  courtNumber: number | null;
  courtId: string | null;
})[] {
  return [...rounds]
    .sort((left, right) => left.roundNumber - right.roundNumber)
    .flatMap((round) => {
      const places = roundCourtPlaces(courts, round.items.length);
      return round.items.map((item, position) => ({
        ...item,
        roundNumber: round.roundNumber,
        courtNumber: places[position]?.courtNumber ?? null,
        courtId: places[position]?.courtId ?? null,
      }));
    });
}

const NO_SOURCES = {
  slot1SourcePoolIndex: null,
  slot1SourcePoolPosition: null,
  slot2SourcePoolIndex: null,
  slot2SourcePoolPosition: null,
} as const;

type QualifierSource = { poolIndex: number; position: number };

/**
 * The empty tree a Groups then knockout post creates after the Pool Rounds.
 * Each first-entry slot stores the Pool place that fills it, so a later
 * withdrawal never reshapes a tree people have already seen.
 */
function qualifierKnockoutRounds(args: {
  pools: readonly { poolIndex: number; gameTeamIds: readonly string[] }[];
  poolRoundCount: number;
  storedQualifiersPerPool: number | null;
}): { roundNumber: number; items: DrawnSlots[] }[] {
  const qualifiersPerPool = resolveQualifiersPerPool(
    args.pools.map((pool) => pool.gameTeamIds.length),
    args.storedQualifiersPerPool,
  );
  const tree =
    qualifiersPerPool == null
      ? null
      : buildPoolKnockoutTree({
          poolCount: args.pools.length,
          qualifiersPerPool,
        });
  if (!tree) {
    return [];
  }

  const sources = new Map<string, QualifierSource>();
  for (const entry of tree.entries) {
    const qualifier = tree.qualifiers[entry.entrant - 1];
    const pool = qualifier ? args.pools[qualifier.pool] : undefined;
    if (qualifier && pool) {
      sources.set(`${entry.round}:${entry.position}:${entry.slot}`, {
        poolIndex: pool.poolIndex,
        position: qualifier.position,
      });
    }
  }

  return Array.from({ length: tree.roundCount }, (_, index) => ({
    roundNumber: args.poolRoundCount + index + 1,
    items: tree.matches
      .filter((match) => match.round === index + 1)
      .map(({ round, position }) => {
        const slot1 = sources.get(`${round}:${position}:1`);
        const slot2 = sources.get(`${round}:${position}:2`);
        return {
          knockoutRound: round,
          knockoutPosition: position,
          slot1GameTeamId: null,
          slot2GameTeamId: null,
          slot1SourcePoolIndex: slot1?.poolIndex ?? null,
          slot1SourcePoolPosition: slot1?.position ?? null,
          slot2SourcePoolIndex: slot2?.poolIndex ?? null,
          slot2SourcePoolPosition: slot2?.position ?? null,
        };
      }),
  }));
}

function sortBySide<T extends { id: string; sideIndex: number | null }>(
  teams: readonly T[],
): T[] {
  return [...teams].sort((left, right) => {
    const leftSide = left.sideIndex ?? Number.MAX_SAFE_INTEGER;
    const rightSide = right.sideIndex ?? Number.MAX_SAFE_INTEGER;
    if (leftSide !== rightSide) {
      return leftSide - rightSide;
    }
    return left.id.localeCompare(right.id);
  });
}

function poolDrawMatches(args: {
  teams: readonly {
    id: string;
    sideIndex: number | null;
    poolIndex: number | null;
  }[];
  storedRoundCount: number | null;
  withKnockout: boolean;
  storedQualifiersPerPool: number | null;
  courts: SocialCourts;
}): DrawnMatch[] {
  const byPool = new Map<number, (typeof args.teams)[number][]>();
  for (const team of args.teams) {
    const poolIndex = team.poolIndex;
    if (poolIndex == null) {
      continue;
    }
    const list = byPool.get(poolIndex) ?? [];
    list.push(team);
    byPool.set(poolIndex, list);
  }
  const pools = [...byPool.entries()]
    .sort(([left], [right]) => left - right)
    .map(([poolIndex, teams]) => ({
      poolIndex,
      gameTeamIds: sortBySide(teams).map((team) => team.id),
    }));

  const roundCount = resolveRoundCount(
    pools.map((pool) => pool.gameTeamIds.length),
    args.storedRoundCount,
  );
  if (roundCount == null) {
    return [];
  }
  const rounds: { roundNumber: number; items: DrawnSlots[] }[] = poolRounds({
    pools,
    roundCount,
  }).map((round) => ({
    roundNumber: round.roundNumber,
    items: round.items.map((pairing) => ({
      ...pairing,
      ...NO_SOURCES,
      knockoutRound: null,
      knockoutPosition: null,
    })),
  }));
  if (args.withKnockout) {
    rounds.push(
      ...qualifierKnockoutRounds({
        pools,
        poolRoundCount: roundCount,
        storedQualifiersPerPool: args.storedQualifiersPerPool,
      }),
    );
  }
  return onCourts(rounds, args.courts);
}

function knockoutDrawMatches(args: {
  teams: readonly { id: string; knockoutSeed: number | null }[];
  courts: SocialCourts;
}): DrawnMatch[] {
  const drawnOrder = [...args.teams].sort(
    (left, right) =>
      (left.knockoutSeed ?? Number.MAX_SAFE_INTEGER) -
        (right.knockoutSeed ?? Number.MAX_SAFE_INTEGER) ||
      left.id.localeCompare(right.id),
  );
  const tree = buildKnockoutTree({ entrantCount: drawnOrder.length });
  if (!tree) {
    return [];
  }

  const slots = new Map<string, string>();
  for (const entry of tree.entries) {
    const team = drawnOrder[entry.entrant - 1];
    if (team) {
      slots.set(`${entry.round}:${entry.position}:${entry.slot}`, team.id);
    }
  }
  const rounds = Array.from({ length: tree.roundCount }, (_, index) => ({
    roundNumber: index + 1,
    items: tree.matches
      .filter((match) => match.round === index + 1)
      .map(({ round, position }) => ({
        knockoutRound: round,
        knockoutPosition: position,
        slot1GameTeamId: slots.get(`${round}:${position}:1`) ?? null,
        slot2GameTeamId: slots.get(`${round}:${position}:2`) ?? null,
        ...NO_SOURCES,
      })),
  }));

  return onCourts(rounds, args.courts);
}

/**
 * `rounds: "all"` posts every Pool Round with the draw, as the draw always
 * has. `"later"` posts only the draw (and an empty Knockout tree): the
 * Organizer then makes the Pool Rounds one way or another.
 */
export async function postPoolDraw(
  database: DbClient,
  args: {
    gameId: string;
    organizerUserId: string;
    rounds?: "all" | "later";
    locale?: Locale;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const roundsLater = args.rounds === "later";
  const game = await requireGame(database, args.gameId, locale);
  await assertGameOrganizer(database, game, args.organizerUserId, locale);

  if (game.cancelledAt) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).tournament.errors.postDrawCancelled,
    });
  }
  if (!isDrawnTournament(game.format, game.poolCount, game.tournamentShape)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).tournament.errors.postDrawFriendly,
    });
  }
  assertNotKingOfTheCourt(game, locale);
  assertNotAmericano(game, locale);
  const knockoutOnly = isKnockoutOnly(game.format, game.tournamentShape);
  assertPoolDrawNotPosted(game, locale);
  assertTeamsPosted(game, locale);

  const teamRows = await database.query.gameTeams.findMany({
    where: eq(gameTeams.gameId, game.id),
    with: {
      players: {
        with: {
          gamePlayer: {
            with: {
              user: { columns: { name: true } },
            },
          },
        },
      },
    },
  });

  const complete: typeof teamRows = [];
  const halfTeams: typeof teamRows = [];
  for (const team of teamRows) {
    if (team.players.length === 1) {
      halfTeams.push(team);
      continue;
    }
    if (team.players.length === 2) {
      complete.push(team);
    }
  }
  if (halfTeams.length > 0) {
    halfTeams.sort((left, right) => {
      const leftSide = left.sideIndex ?? Number.MAX_SAFE_INTEGER;
      const rightSide = right.sideIndex ?? Number.MAX_SAFE_INTEGER;
      if (leftSide !== rightSide) {
        return leftSide - rightSide;
      }
      return left.id.localeCompare(right.id);
    });
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).tournament.errors.postHalfTeams(
        halfTeams.map((team) => drawOccupantName(team, locale)).join(", "),
      ),
    });
  }
  if (complete.length < TOURNAMENT_TEAM_MIN) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).tournament.errors.postBelowMinimum,
    });
  }
  if (
    complete.some((team) =>
      knockoutOnly ? team.knockoutSeed == null : team.poolIndex == null,
    )
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: knockoutOnly
        ? messagesFor(locale).tournament.errors.drawKnockoutFirst
        : messagesFor(locale).tournament.errors.drawGroupsFirst,
    });
  }

  const courts = await loadSocialCourts(database, game);
  const scheduled = knockoutOnly
    ? knockoutDrawMatches({ teams: complete, courts })
    : poolDrawMatches({
        teams: complete,
        storedRoundCount: game.roundCount,
        withKnockout: hasKnockout(game.format, game.tournamentShape),
        storedQualifiersPerPool: game.qualifiersPerPool,
        courts,
      });
  const toInsert =
    roundsLater && !knockoutOnly
      ? scheduled.filter((match) => match.knockoutRound != null)
      : scheduled;
  if (scheduled.length < 1) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).tournament.errors.drawNoMatches,
    });
  }

  const now = new Date();
  await database.transaction(async (tx) => {
    const locked = await lockGame(tx, game.id, locale);
    assertPoolDrawNotPosted(locked, locale);
    if (locked.cancelledAt) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: messagesFor(locale).tournament.errors.postDrawCancelled,
      });
    }
    for (const match of toInsert) {
      await tx.insert(matches).values({
        gameId: game.id,
        roundNumber: match.roundNumber,
        courtNumber: match.courtNumber,
        courtId: match.courtId,
        knockoutRound: match.knockoutRound,
        knockoutPosition: match.knockoutPosition,
        slot1GameTeamId: match.slot1GameTeamId,
        slot2GameTeamId: match.slot2GameTeamId,
        slot1SourcePoolIndex: match.slot1SourcePoolIndex,
        slot1SourcePoolPosition: match.slot1SourcePoolPosition,
        slot2SourcePoolIndex: match.slot2SourcePoolIndex,
        slot2SourcePoolPosition: match.slot2SourcePoolPosition,
      });
    }
    await tx
      .update(games)
      .set({
        drawPostedAt: now,
        registrationClosedAt: locked.registrationClosedAt ?? now,
        updatedAt: now,
      })
      .where(eq(games.id, game.id));
    await tx.delete(gameWaitlist).where(eq(gameWaitlist.gameId, game.id));
  });

  return { ok: true as const, matchCount: toInsert.length };
}

export const postPoolDrawInputSchema = z.object({
  gameId: z.string().uuid(),
  rounds: z.enum(["all", "later"]).optional(),
});

export const postPoolDrawProcedure = protectedProcedure
  .input(postPoolDrawInputSchema)
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return postPoolDraw(ctx.db, {
      gameId: input.gameId,
      organizerUserId: appUser.id,
      rounds: input.rounds,
      locale: ctx.locale,
    });
  });
