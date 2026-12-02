import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import {
  GameFormatEnum,
  GameRegistrationModeEnum,
  GameSportEnum,
  courts,
  gameCourts,
  games,
  venues,
} from "@repo/db";

import { protectedProcedure } from "#src/trpc";
import { isOperatorPublicMetadata } from "#src/auth/require-operator";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import {
  FRIENDLY_PLAYERS_ALLOWED,
  assertMayCreateGameOnGroup,
} from "#src/games/access";
import { assertGameCreateVenueAndCourt } from "#src/games/assert-game-create-venue-and-court";
import {
  createFootballGame,
  createFriendlyGame,
} from "#src/games/create-friendly";
import { assertJoinSettingsAllowed } from "#src/games/join-settings";
import { linkNewGameToSeason } from "#src/games/season-link";
import { requireGroup } from "#src/games/helpers/require-group";
import { groupIsVerified } from "#src/groups/group-is-verified";
import type { CreateGameInput } from "#src/games/utils";
import { resolveGameSeriesLink } from "#src/series/series-link";
import {
  levelRangeInvertedMessage,
  LEVEL_TENTHS_MAX,
  LEVEL_TENTHS_MIN,
} from "@repo/domain/level-range";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_FOOTBALL_SIDE_SIZE } from "@repo/domain/game-shape";
import { PRICE_PER_PLAYER_MAX_FILS } from "@repo/domain/price-per-player";
import { DEFAULT_SPORT, sportOrDefault, type Sport } from "@repo/domain/sport";
import { sportSchema } from "@repo/validators/sport";
import { ratingFlagsAtCreate } from "@repo/domain/game-rating-scope";
import { GAME_GENDER_TAGS } from "@repo/domain/game-gender-tag";
import { MVP_MODES } from "@repo/domain/marks";
import {
  GAME_CUSTOM_NAME_MAX_LENGTH,
  normalizeGameCustomName,
} from "@repo/domain/game-custom-name";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

type GroupGameInput = CreateGameInput & { groupId: string };

// The input schema is parsed before the request Locale is known, so its
// issues read in the default Locale.
const PICK_GROUP = messagesFor(DEFAULT_LOCALE).createGame.validation.pickGroup;
const PAYMENTS_NEED_PRICE =
  messagesFor(DEFAULT_LOCALE).gamePayments.errors.needsPrice;

const registrationModeSchema = z.enum(["individual", "team_only"]);
const createFormatSchema = z.enum([
  "friendly_game",
  "americano",
  "friendly_tournament",
]);

export const createGameInputSchema = z
  .object({
    name: z.string().trim().max(255).optional(),
    customName: z.string().trim().max(GAME_CUSTOM_NAME_MAX_LENGTH).optional(),
    /** Omitted only for a Public Game (ADR-0071). */
    groupId: z.string().uuid({ message: PICK_GROUP }).optional(),
    /** With no Group, a Public Game; with one, the Game is also shown in Public (ADR-0122). */
    isPublic: z.boolean(),
    /** Shown in Public: false lets a new player join the Group straight away. Omitted = they ask first. */
    newPlayersAsk: z.boolean().optional(),
    /** A Public Game's sport; a Group's Game takes its Group's. Omitted = padel. */
    sport: sportSchema.optional(),
    /** False makes the Game Unrated (ADR-0053). */
    rated: z.boolean().optional(),
    format: createFormatSchema.default("friendly_game"),
    registrationMode: registrationModeSchema,
    playersAllowed: z.number().int().optional(),
    teamsAllowed: z.number().int().optional(),
    sideSize: z.number().int().optional(),
    windowStart: z.coerce.date(),
    windowEnd: z.coerce.date(),
    venueId: z.string().uuid({ message: "Pick a Venue" }),
    courtId: z.string().uuid().nullable().optional(),
    courtIds: z.array(z.string().uuid()).optional(),
    pricePerPlayerFils: z
      .number()
      .int()
      .min(0)
      .max(PRICE_PER_PLAYER_MAX_FILS)
      .nullable()
      .optional(),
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
    /** How the MVP is decided; Friendly game only. Omitted = players vote. */
    mvpMode: z.enum(MVP_MODES).optional(),
    /** A label only: it gates no join. Omitted = no Gender tag. */
    genderTag: z.enum(GAME_GENDER_TAGS).nullable().optional(),
    /** Organizers approve who joins (ADR-0121). Omitted = off. */
    requiresApproval: z.boolean().optional(),
    /** A Hidden Game, on a Group's Game only (ADR-0121). Omitted = listed. */
    isHidden: z.boolean().optional(),
    /** Only with a price above zero. */
    trackPayments: z.boolean().optional(),
    /** Football only: keepers owe nothing while payments are tracked. */
    keepersPlayFree: z.boolean().optional(),
    /** One of the Group's running Series; the Game becomes its next Edition. */
    seriesId: z.string().uuid().optional(),
  })
  .refine((value) => value.windowEnd.getTime() >= value.windowStart.getTime(), {
    message: "Finish time must be at or after start time",
    path: ["windowEnd"],
  })
  .refine(
    (value) =>
      value.format !== "americano" || value.registrationMode === "individual",
    { message: "Americano is individual-only" },
  )
  .refine(
    (value) => {
      if (value.format !== "americano") {
        return true;
      }
      const cap = value.playersAllowed;
      return cap != null && cap >= 4 && cap % 4 === 0;
    },
    {
      message: "Americano players allowed must be a multiple of 4, minimum 4",
    },
  )
  .refine(
    (value) => {
      if (value.format !== "friendly_tournament") {
        return true;
      }
      if (value.registrationMode === "team_only") {
        return (value.teamsAllowed ?? 0) >= 2;
      }
      const cap = value.playersAllowed;
      return cap != null && cap >= 4 && cap % 4 === 0;
    },
    {
      message:
        "Tournament cap must be players allowed ×4 (min 4) or teams allowed ≥ 2",
    },
  )
  .superRefine((value, ctx) => {
    if (value.groupId === undefined && !value.isPublic) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: PICK_GROUP,
        path: ["groupId"],
      });
    }
    if (value.groupId !== undefined && value.sport !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: messagesFor(DEFAULT_LOCALE).game.errors.publicGameSportOnly,
        path: ["sport"],
      });
    }
    if (value.format === "friendly_game" && value.courtIds !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Friendly game does not accept courtIds",
        path: ["courtIds"],
      });
    }
    if (value.format !== "friendly_game" && value.courtId !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "courtId is only for Friendly game",
        path: ["courtId"],
      });
    }
    if (value.format !== "friendly_game" && value.mvpMode !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Only a Friendly game has an MVP",
        path: ["mvpMode"],
      });
    }
    if (value.trackPayments && (value.pricePerPlayerFils ?? 0) <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: PAYMENTS_NEED_PRICE,
        path: ["trackPayments"],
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

function friendlyGameNameFields(
  input: Pick<CreateGameInput, "name" | "customName">,
) {
  const customName = normalizeGameCustomName(input.customName);
  return customName
    ? { name: customName, hasCustomName: true }
    : { name: input.name, hasCustomName: false };
}

async function createFootballGameOnGroup(
  database: DbClient,
  input: GroupGameInput,
  flags: { rated: boolean; groupRated: boolean },
  locale: Locale = DEFAULT_LOCALE,
) {
  if (input.format !== "friendly_game") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).football.errors.friendlyOnly,
    });
  }
  // A Level range gates who may join on their Temba Level, so only a Game
  // that counts for it has one (ADR-0069).
  if (
    !flags.rated &&
    (input.levelMinTenths != null || input.levelMaxTenths != null)
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).football.errors.noLevelRange,
    });
  }
  const sideSize = input.sideSize ?? DEFAULT_FOOTBALL_SIDE_SIZE;
  const created = await createFootballGame(
    database,
    {
      createdBy: input.createdBy,
      ...friendlyGameNameFields(input),
      groupId: input.groupId,
      venueId: input.venueId,
      courtId: input.courtId,
      windowStart: input.windowStart,
      windowEnd: input.windowEnd,
      pricePerPlayerFils: input.pricePerPlayerFils ?? null,
      sideSize,
      playersAllowed: input.playersAllowed ?? 2 * sideSize,
      mvpMode: input.mvpMode,
      genderTag: input.genderTag,
      requiresApproval: input.requiresApproval,
      isHidden: input.isHidden,
      isPublic: input.isPublic,
      newPlayersAsk: input.newPlayersAsk,
      levelMinTenths: input.levelMinTenths ?? null,
      levelMaxTenths: input.levelMaxTenths ?? null,
      trackPayments: input.trackPayments,
      keepersPlayFree: input.keepersPlayFree,
      ...flags,
    },
    locale,
  );
  return { id: created.game.id, matchId: null as string | null };
}

/** What `carriesSeries` reads of a Game this door is about to create. */
function seriesCarrierAtCreate(
  input: Pick<CreateGameInput, "format" | "windowStart">,
  groupId: string | null,
) {
  return {
    format: input.format,
    groupId,
    challengeId: null,
    poolCount: null,
    tournamentShape: null,
    windowStart: input.windowStart,
  };
}

/** A Game may start a little before it is saved, never earlier. */
const WINDOW_START_GRACE_MS = 15 * 60 * 1000;

export async function createGame(
  database: DbClient,
  input: CreateGameInput,
  options: {
    now?: Date;
    locale?: Locale;
    /** The caller is an Operator: only one creates a Public Game (ADR-0122). */
    operator?: boolean;
  } = {},
) {
  const locale = options.locale ?? DEFAULT_LOCALE;
  const now = options.now ?? new Date();
  if (input.windowStart.getTime() < now.getTime() - WINDOW_START_GRACE_MS) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(options.locale ?? DEFAULT_LOCALE).game.errors
        .startInPast,
    });
  }
  assertJoinSettingsAllowed(input, input, locale);
  const created = input.groupId
    ? await createGameOnGroup(
        database,
        { ...input, groupId: input.groupId },
        locale,
      )
    : await createPublicGame(
        database,
        input,
        locale,
        options.operator === true,
      );
  await linkNewGameToSeason(database, {
    id: created.id,
    groupId: input.groupId ?? null,
    windowStart: input.windowStart,
  });
  if (input.seriesId) {
    await database
      .update(games)
      .set({ seriesId: input.seriesId })
      .where(eq(games.id, created.id));
  }
  return created;
}

/**
 * Any Venue that offers the Game's sport hosts a Public Game (ADR-0122).
 * Whether it is a partner Venue, read from the stored mark and never inferred
 * (ADR-0071), decides if the Game counts for Temba Level.
 */
async function publicGameVenue(
  database: DbClient,
  venueId: string,
  sport: Sport,
  locale: Locale,
): Promise<{ partner: boolean }> {
  const errors = messagesFor(locale).game.errors;
  const venue = await database.query.venues.findFirst({
    where: eq(venues.id, venueId),
    columns: { id: true, partnerAt: true },
  });
  if (!venue) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: messagesFor(locale).venue.errors.notFound,
    });
  }
  const court = await database.query.courts.findFirst({
    where: and(eq(courts.venueId, venueId), eq(courts.sport, sport)),
    columns: { id: true },
  });
  if (!court) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message:
        sport === "football"
          ? errors.publicGameFootballVenue
          : errors.publicGamePadelVenue,
    });
  }
  return { partner: venue.partnerAt !== null };
}

/**
 * A Public Game: a groupless Friendly game that anyone inside its Level range
 * may join (ADR-0071). Only an Operator creates one, at any Venue that offers
 * its sport, and it always has a Level range (ADR-0122). At a partner Venue
 * it counts for Temba Level once one player from each side confirms its
 * score within 24 hours; anywhere else it is Unrated. A football one keeps
 * the usual side size and reads its Level range in OVR.
 */
async function createPublicGame(
  database: DbClient,
  input: CreateGameInput,
  locale: Locale,
  operator: boolean,
) {
  const publicErrors = messagesFor(locale).publicGames.errors;
  if (!input.isPublic || input.format !== "friendly_game") {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).game.errors.publicGameOnly,
    });
  }
  if (!operator) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: publicErrors.operatorOnly,
    });
  }
  if (input.levelMinTenths == null || input.levelMaxTenths == null) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: publicErrors.needsRange,
    });
  }
  if (input.seriesId) {
    await resolveGameSeriesLink(database, {
      game: seriesCarrierAtCreate(input, null),
      group: null,
      seriesId: input.seriesId,
      locale,
    });
  }
  const sport = input.sport ?? DEFAULT_SPORT;
  const venue = await publicGameVenue(database, input.venueId, sport, locale);
  const flags = ratingFlagsAtCreate({
    hasGroup: false,
    groupVerified: false,
    sport,
    rated: true,
    isPublic: true,
    partnerVenue: venue.partner,
  });
  if (sport === "football") {
    const sideSize = input.sideSize ?? DEFAULT_FOOTBALL_SIDE_SIZE;
    const created = await createFootballGame(
      database,
      {
        createdBy: input.createdBy,
        ...friendlyGameNameFields(input),
        groupId: null,
        isPublic: true,
        venueId: input.venueId,
        courtId: input.courtId,
        windowStart: input.windowStart,
        windowEnd: input.windowEnd,
        pricePerPlayerFils: input.pricePerPlayerFils ?? null,
        sideSize,
        playersAllowed: input.playersAllowed ?? 2 * sideSize,
        mvpMode: input.mvpMode,
        genderTag: input.genderTag,
        requiresApproval: input.requiresApproval,
        isHidden: input.isHidden,
        levelMinTenths: input.levelMinTenths ?? null,
        levelMaxTenths: input.levelMaxTenths ?? null,
        trackPayments: input.trackPayments,
        keepersPlayFree: input.keepersPlayFree,
        ...flags,
      },
      locale,
    );
    return { id: created.game.id, matchId: null as string | null };
  }
  const created = await createFriendlyGame(
    database,
    {
      createdBy: input.createdBy,
      ...friendlyGameNameFields(input),
      groupId: null,
      isPublic: true,
      venueId: input.venueId,
      courtId: input.courtId,
      windowStart: input.windowStart,
      windowEnd: input.windowEnd,
      pricePerPlayerFils: input.pricePerPlayerFils ?? null,
      levelMinTenths: input.levelMinTenths ?? null,
      levelMaxTenths: input.levelMaxTenths ?? null,
      ...flags,
      mvpMode: input.mvpMode,
      genderTag: input.genderTag,
      requiresApproval: input.requiresApproval,
      isHidden: input.isHidden,
      trackPayments: input.trackPayments,
    },
    locale,
  );
  return { id: created.game.id, matchId: created.matchId };
}

async function createGameOnGroup(
  database: DbClient,
  input: GroupGameInput,
  locale: Locale = DEFAULT_LOCALE,
) {
  const group = await requireGroup(database, input.groupId, locale);
  await assertMayCreateGameOnGroup(database, group, input.createdBy, locale);
  const groupVerified = groupIsVerified(group);
  if (input.isPublic && !groupVerified) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).publicGames.errors.verifiedGroupOnly,
    });
  }
  if (input.seriesId) {
    await resolveGameSeriesLink(database, {
      game: seriesCarrierAtCreate(input, input.groupId),
      group,
      seriesId: input.seriesId,
      locale,
    });
  }

  const isAmericano = input.format === "americano";
  const isTournament = input.format === "friendly_tournament";
  const { rated, groupRated } = ratingFlagsAtCreate({
    hasGroup: true,
    groupVerified,
    sport: sportOrDefault(group.sport),
    rated: input.rated ?? true,
  });

  if (sportOrDefault(group.sport) === "football") {
    return createFootballGameOnGroup(
      database,
      input,
      { rated, groupRated },
      locale,
    );
  }

  if (!isAmericano && !isTournament) {
    const created = await createFriendlyGame(
      database,
      {
        createdBy: input.createdBy,
        ...friendlyGameNameFields(input),
        groupId: input.groupId,
        venueId: input.venueId,
        courtId: input.courtId,
        windowStart: input.windowStart,
        windowEnd: input.windowEnd,
        pricePerPlayerFils: input.pricePerPlayerFils ?? null,
        levelMinTenths: input.levelMinTenths ?? null,
        levelMaxTenths: input.levelMaxTenths ?? null,
        rated,
        groupRated,
        mvpMode: input.mvpMode,
        genderTag: input.genderTag,
        requiresApproval: input.requiresApproval,
        isHidden: input.isHidden,
        isPublic: input.isPublic,
        newPlayersAsk: input.newPlayersAsk,
        trackPayments: input.trackPayments,
      },
      locale,
    );
    return {
      id: created.game.id,
      matchId: created.matchId,
    };
  }

  await assertGameCreateVenueAndCourt(database, {
    groupId: input.groupId,
    venueId: input.venueId,
    courtId: input.courtId,
    courtIds: input.courtIds,
    locale,
  });

  const windowStart = input.windowStart;
  const windowEnd = input.windowEnd;
  const formatEnum = isAmericano
    ? GameFormatEnum.AMERICANO
    : GameFormatEnum.FRIENDLY_TOURNAMENT;
  const registrationMode = GameRegistrationModeEnum.INDIVIDUAL;
  const playersAllowed = input.playersAllowed ?? FRIENDLY_PLAYERS_ALLOWED;

  const created = await database.transaction(async (tx) => {
    const [game] = await tx
      .insert(games)
      .values({
        name: input.name && input.name.length > 0 ? input.name : null,
        format: formatEnum,
        registrationMode,
        groupId: input.groupId,
        venueId: input.venueId,
        isPublic: input.isPublic,
        newPlayersAsk: input.newPlayersAsk ?? true,
        windowStart,
        windowEnd,
        playersAllowed,
        teamsAllowed: null,
        pricePerPlayerFils: input.pricePerPlayerFils ?? null,
        trackPayments: input.trackPayments ?? false,
        levelMinTenths: input.levelMinTenths ?? null,
        levelMaxTenths: input.levelMaxTenths ?? null,
        sport: GameSportEnum.PADEL,
        genderTag: input.genderTag ?? null,
        requiresApproval: input.requiresApproval ?? false,
        isHidden: input.isHidden ?? false,
        rated,
        groupRated,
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
    return { game, matchId: null as string | null };
  });

  return {
    id: created.game.id,
    matchId: created.matchId,
  };
}

export const create = protectedProcedure
  .input(createGameInputSchema)
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return createGame(
      ctx.db,
      { ...input, createdBy: appUser.id },
      {
        locale: ctx.locale,
        operator: isOperatorPublicMetadata(await ctx.getPublicMetadata()),
      },
    );
  });
