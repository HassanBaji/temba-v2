import { TRPCError } from "@trpc/server";
import { z } from "zod";

import {
  GameFormatEnum,
  GameRegistrationModeEnum,
  GameSportEnum,
  TournamentShapeEnum,
  gameCourts,
  games,
} from "@repo/db";

import {
  levelRangeInvertedMessage,
  LEVEL_TENTHS_MAX,
  LEVEL_TENTHS_MIN,
} from "@repo/domain/level-range";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { PRICE_PER_PLAYER_MAX_FILS } from "@repo/domain/price-per-player";
import { GAME_GENDER_TAGS } from "@repo/domain/game-gender-tag";
import { sportOrDefault } from "@repo/domain/sport";
import { isMatchMinutes } from "@repo/domain/match-minutes";
import { socialCourtCount } from "@repo/domain/social-courts";
import {
  AMERICANO_PLAYER_MAX,
  AMERICANO_PLAYER_MIN,
  americanoPlayersOfTeamCount,
  americanoRoundMax,
  isAmericanoPlayerCount,
} from "@repo/domain/tournament-americano";
import {
  KING_COURT_MAX,
  KING_COURT_MIN,
  KING_TEAMS_PER_COURT,
} from "@repo/domain/tournament-king";
import {
  ROUNDS_SHAPE_POOL_COUNT,
  sizeFriendlyTournament,
  tournamentTeamCountIssue,
  validateQualifiersPerPool,
  validateRoundCount,
  validateRoundsShapeRoundCount,
  type TournamentSizingIssue,
} from "@repo/domain/tournament-sizing";
import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { assertMayCreateGameOnGroup } from "#src/games/access";
import { assertGameCreateVenueAndCourt } from "#src/games/assert-game-create-venue-and-court";
import { requireGroup } from "#src/games/helpers/require-group";
import { venueCourtCount } from "#src/games/social-courts";
import { groupIsVerified } from "#src/groups/group-is-verified";
import { resolveGameSeriesLink } from "#src/series/series-link";
import { ratingFlagsAtCreate } from "@repo/domain/game-rating-scope";
import { messagesFor } from "@repo/i18n/messages";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function windowWithinOneDay(windowStart: Date, windowEnd: Date) {
  return windowEnd.getTime() - windowStart.getTime() <= ONE_DAY_MS;
}

type RoundCountIssue = { path: "roundCount"; message: string };
type QualifiersIssue = { path: "qualifiersPerPool"; message: string };

type ShapeSizing =
  | {
      ok: true;
      tournamentShape: TournamentShapeEnum;
      playerCount: number;
      teamCount: number;
      poolCount: number | null;
      roundCount: number | null;
      qualifiersPerPool: number | null;
    }
  | {
      ok: false;
      issue: TournamentSizingIssue | RoundCountIssue | QualifiersIssue;
    };

function sizeTournamentShape(
  value: {
    tournamentShape?:
      | "groups_only"
      | "groups_then_knockout"
      | "knockout_only"
      | "king_of_the_court"
      | "rounds"
      | "americano";
    teamCount: number;
    poolCount?: number;
    roundCount?: number | null;
    qualifiersPerPool?: number | null;
  },
  locale: Locale = DEFAULT_LOCALE,
): ShapeSizing {
  const groupsThenKnockout = value.tournamentShape === "groups_then_knockout";
  if (!groupsThenKnockout && value.qualifiersPerPool != null) {
    return {
      ok: false,
      issue: {
        path: "qualifiersPerPool",
        message: messagesFor(locale).tournament.errors.qualifiersShape,
      },
    };
  }
  if (value.tournamentShape === "americano") {
    // The create flow sends the pairs on court in one Round as the team count.
    const players = americanoPlayersOfTeamCount(value.teamCount);
    if (!isAmericanoPlayerCount(players)) {
      return {
        ok: false,
        issue: {
          path: "teamCount",
          message: messagesFor(locale).tournamentAmericano.errors.players(
            AMERICANO_PLAYER_MIN,
            AMERICANO_PLAYER_MAX,
          ),
        },
      };
    }
    // Not asked at create (ADR-0117): making the Rounds works the count out.
    const roundMax = americanoRoundMax(players);
    if (
      value.roundCount != null &&
      (!Number.isInteger(value.roundCount) ||
        value.roundCount < 1 ||
        value.roundCount > roundMax)
    ) {
      return {
        ok: false,
        issue: {
          path: "roundCount",
          message:
            messagesFor(locale).tournamentAmericano.errors.rounds(roundMax),
        },
      };
    }
    return {
      ok: true,
      tournamentShape: TournamentShapeEnum.AMERICANO,
      playerCount: players,
      teamCount: value.teamCount,
      poolCount: null,
      roundCount: value.roundCount ?? null,
      qualifiersPerPool: null,
    };
  }
  if (value.tournamentShape === "king_of_the_court") {
    const courts = value.teamCount / KING_TEAMS_PER_COURT;
    if (
      !Number.isInteger(courts) ||
      courts < KING_COURT_MIN ||
      courts > KING_COURT_MAX
    ) {
      return {
        ok: false,
        issue: {
          path: "teamCount",
          message: messagesFor(locale).tournamentKing.errors.courts(
            KING_COURT_MIN,
            KING_COURT_MAX,
          ),
        },
      };
    }
    return {
      ok: true,
      tournamentShape: TournamentShapeEnum.KING_OF_THE_COURT,
      playerCount: value.teamCount * 2,
      teamCount: value.teamCount,
      poolCount: null,
      roundCount: null,
      qualifiersPerPool: null,
    };
  }
  if (value.tournamentShape === "knockout_only") {
    const issue = tournamentTeamCountIssue(value.teamCount);
    if (issue) {
      return { ok: false, issue };
    }
    return {
      ok: true,
      tournamentShape: TournamentShapeEnum.KNOCKOUT_ONLY,
      playerCount: value.teamCount * 2,
      teamCount: value.teamCount,
      poolCount: null,
      roundCount: null,
      qualifiersPerPool: null,
    };
  }
  const roundsShape = value.tournamentShape === "rounds";
  if (
    roundsShape &&
    value.poolCount != null &&
    value.poolCount !== ROUNDS_SHAPE_POOL_COUNT
  ) {
    return {
      ok: false,
      issue: {
        path: "poolCount",
        message: messagesFor(locale).tournament.errors.roundsShapeOneGroup,
      },
    };
  }
  const sized = sizeFriendlyTournament(
    value.teamCount,
    roundsShape ? ROUNDS_SHAPE_POOL_COUNT : (value.poolCount ?? NaN),
  );
  if (!sized.ok) {
    return sized;
  }
  const rounds = roundsShape
    ? validateRoundsShapeRoundCount(sized.sizing.poolSizes, value.roundCount)
    : validateRoundCount(sized.sizing.poolSizes, value.roundCount);
  if (!rounds.ok) {
    return rounds;
  }
  const qualifiers = groupsThenKnockout
    ? validateQualifiersPerPool(sized.sizing.poolSizes, value.qualifiersPerPool)
    : null;
  if (qualifiers && !qualifiers.ok) {
    return qualifiers;
  }
  return {
    ok: true,
    tournamentShape: groupsThenKnockout
      ? TournamentShapeEnum.GROUPS_THEN_KNOCKOUT
      : roundsShape
        ? TournamentShapeEnum.ROUNDS
        : TournamentShapeEnum.GROUPS_ONLY,
    playerCount: sized.sizing.playerCount,
    teamCount: sized.sizing.teamCount,
    poolCount: sized.sizing.poolCount,
    roundCount: rounds.roundCount,
    qualifiersPerPool: qualifiers?.qualifiersPerPool ?? null,
  };
}

/** The Game length is optional: it only runs the Live board's Round clock (ADR-0117). */
function assertMatchMinutes(
  matchMinutes: number | null | undefined,
  locale: Locale = DEFAULT_LOCALE,
) {
  if (matchMinutes != null && !isMatchMinutes(matchMinutes)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).createGame.matchMinutes,
    });
  }
}

function assertAloneOnlyFits(
  tournamentShape: TournamentShapeEnum,
  input: { allowSoloRegister?: boolean },
  locale: Locale,
) {
  const m = messagesFor(locale).aloneTeams.errors;
  if (tournamentShape === TournamentShapeEnum.AMERICANO) {
    throw new TRPCError({ code: "BAD_REQUEST", message: m.americano });
  }
  if (input.allowSoloRegister === false) {
    throw new TRPCError({ code: "BAD_REQUEST", message: m.partnerOnly });
  }
}

export const createTournamentInputSchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    groupId: z.string().uuid({ message: "Pick a Group" }),
    isPublic: z.boolean(),
    /** Shown in Public: false lets a new player join the Group straight away. Omitted = they ask first. */
    newPlayersAsk: z.boolean().optional(),
    /** False makes the Game Unrated (ADR-0053). */
    rated: z.boolean().optional(),
    registrationMode: z.literal("individual").optional(),
    allowSoloRegister: z.boolean().optional().default(true),
    /** Alone only: everyone signs up alone and the Organizer posts the teams (ADR-0096). */
    organizerMakesTeams: z.boolean().optional().default(false),
    tournamentShape: z
      .enum([
        "groups_only",
        "groups_then_knockout",
        "knockout_only",
        "king_of_the_court",
        "rounds",
        "americano",
      ])
      .optional(),
    teamCount: z.number().int(),
    poolCount: z.number().int().optional(),
    roundCount: z.number().int().nullable().optional(),
    qualifiersPerPool: z.number().int().nullable().optional(),
    matchMinutes: z
      .number()
      .int()
      .min(10)
      .max(120)
      .multipleOf(5)
      .nullable()
      .optional(),
    windowStart: z.coerce.date(),
    windowEnd: z.coerce.date(),
    venueId: z.string().uuid({ message: "Pick a Venue" }),
    /** Naming Courts is optional, up to the Court count worked out from the size (ADR-0117). */
    courtIds: z.array(z.string().uuid()).optional(),
    pricePerPlayerFils: z
      .number()
      .int()
      .min(0)
      .max(PRICE_PER_PLAYER_MAX_FILS)
      .nullable()
      .optional(),
    /** Only with a price above zero. */
    trackPayments: z.boolean().optional(),
    /** A label only: it gates no join. Omitted = no Gender tag. */
    genderTag: z.enum(GAME_GENDER_TAGS).nullable().optional(),
    /** Organizers approve who joins (ADR-0121). Omitted = off. */
    requiresApproval: z.boolean().optional(),
    /** A Hidden Game (ADR-0121). Omitted = listed. */
    isHidden: z.boolean().optional(),
    levelMinTenths: z
      .number()
      .int()
      .min(LEVEL_TENTHS_MIN)
      .max(LEVEL_TENTHS_MAX)
      .nullable()
      .optional(),
    levelMaxTenths: z
      .number()
      .int()
      .min(LEVEL_TENTHS_MIN)
      .max(LEVEL_TENTHS_MAX)
      .nullable()
      .optional(),
    /** One of the Group's running Series; the Social becomes its next Edition. */
    seriesId: z.string().uuid().optional(),
  })
  .refine((value) => value.windowEnd.getTime() >= value.windowStart.getTime(), {
    message: "Finish time must be at or after start time",
    path: ["windowEnd"],
  })
  .refine((value) => windowWithinOneDay(value.windowStart, value.windowEnd), {
    message: "Finish time must be within 24 hours of the start",
    path: ["windowEnd"],
  })
  .superRefine((value, ctx) => {
    if (value.trackPayments && (value.pricePerPlayerFils ?? 0) <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: messagesFor(DEFAULT_LOCALE).gamePayments.errors.needsPrice,
        path: ["trackPayments"],
      });
    }
    const sized = sizeTournamentShape(value);
    if (!sized.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: sized.issue.message,
        path: [sized.issue.path],
      });
    }
    if (
      value.courtIds != null &&
      new Set(value.courtIds).size !== value.courtIds.length
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Duplicate courtIds",
        path: ["courtIds"],
      });
    }
    if (
      value.levelMinTenths != null &&
      value.levelMaxTenths != null &&
      value.levelMinTenths > value.levelMaxTenths
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: levelRangeInvertedMessage(DEFAULT_LOCALE),
        path: ["levelMinTenths"],
      });
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: levelRangeInvertedMessage(DEFAULT_LOCALE),
        path: ["levelMaxTenths"],
      });
    }
  });

export type CreateTournamentInput = z.input<
  typeof createTournamentInputSchema
> & {
  createdBy: string;
};

export async function createTournament(
  database: DbClient,
  input: CreateTournamentInput,
  locale: Locale = DEFAULT_LOCALE,
) {
  assertMatchMinutes(input.matchMinutes, locale);
  if (!windowWithinOneDay(input.windowStart, input.windowEnd)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).tournament.errors.oneDayWindow,
    });
  }

  const sized = sizeTournamentShape(input, locale);
  if (!sized.ok) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: sized.issue.message,
    });
  }

  if (input.organizerMakesTeams) {
    assertAloneOnlyFits(sized.tournamentShape, input, locale);
  }

  const group = await requireGroup(database, input.groupId, locale);
  if (sportOrDefault(group.sport) === "football") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).football.errors.friendlyOnly,
    });
  }
  await assertMayCreateGameOnGroup(database, group, input.createdBy, locale);
  const groupVerified = groupIsVerified(group);
  if (input.isPublic && !groupVerified) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).game.errors.verifiedGroupOpen,
    });
  }
  if (input.isPublic && input.isHidden) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).publicGames.errors.hiddenNotPublic,
    });
  }
  const series = input.seriesId
    ? await resolveGameSeriesLink(database, {
        game: {
          format: GameFormatEnum.FRIENDLY_TOURNAMENT,
          groupId: group.id,
          challengeId: null,
          poolCount: sized.poolCount,
          tournamentShape: sized.tournamentShape,
          windowStart: input.windowStart,
        },
        group,
        seriesId: input.seriesId,
        locale,
      })
    : null;
  await assertGameCreateVenueAndCourt(database, {
    groupId: input.groupId,
    venueId: input.venueId,
    courtId: undefined,
    courtIds: input.courtIds,
    locale,
  });

  const courtCount = socialCourtCount({
    tournamentShape: sized.tournamentShape,
    teamCount: sized.teamCount,
    venueCourtCount: await venueCourtCount(database, input.venueId, "padel"),
  });
  if ((input.courtIds?.length ?? 0) > courtCount) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).socialCreate.courts.tooMany(courtCount),
    });
  }

  const king = sized.tournamentShape === TournamentShapeEnum.KING_OF_THE_COURT;
  // An Americano is friendly: nothing it scores moves a Level (ADR-0094).
  const americano = sized.tournamentShape === TournamentShapeEnum.AMERICANO;
  const created = await database.transaction(async (tx) => {
    const [game] = await tx
      .insert(games)
      .values({
        name: input.name,
        format: GameFormatEnum.FRIENDLY_TOURNAMENT,
        registrationMode: GameRegistrationModeEnum.INDIVIDUAL,
        allowSoloRegister: americano ? true : (input.allowSoloRegister ?? true),
        organizerMakesTeams: input.organizerMakesTeams ?? false,
        groupId: input.groupId,
        venueId: input.venueId,
        isPublic: input.isPublic,
        newPlayersAsk: input.newPlayersAsk ?? true,
        windowStart: input.windowStart,
        windowEnd: input.windowEnd,
        playersAllowed: sized.playerCount,
        teamsAllowed: sized.teamCount,
        tournamentShape: sized.tournamentShape,
        poolCount: sized.poolCount,
        roundCount: sized.roundCount,
        qualifiersPerPool: sized.qualifiersPerPool,
        matchMinutes: king ? null : (input.matchMinutes ?? null),
        courtCount,
        pricePerPlayerFils: input.pricePerPlayerFils ?? null,
        trackPayments: input.trackPayments ?? false,
        levelMinTenths: input.levelMinTenths ?? null,
        levelMaxTenths: input.levelMaxTenths ?? null,
        genderTag: input.genderTag ?? null,
        requiresApproval: input.requiresApproval ?? false,
        isHidden: input.isHidden ?? false,
        sport: GameSportEnum.PADEL,
        seriesId: series?.id ?? null,
        ...ratingFlagsAtCreate({
          hasGroup: true,
          groupVerified,
          sport: "padel",
          rated: americano ? false : (input.rated ?? true),
        }),
        createdBy: input.createdBy,
      })
      .returning();

    if (!game) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to create Game",
      });
    }

    if (input.courtIds && input.courtIds.length > 0) {
      await tx.insert(gameCourts).values(
        input.courtIds.map((courtId) => ({
          gameId: game.id,
          courtId,
        })),
      );
    }

    return game;
  });

  return { id: created.id };
}

export const createTournamentProcedure = protectedProcedure
  .input(createTournamentInputSchema)
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return createTournament(
      ctx.db,
      {
        ...input,
        createdBy: appUser.id,
      },
      ctx.locale,
    );
  });
