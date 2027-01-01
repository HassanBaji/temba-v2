import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";

import {
  GroupSportEnum,
  type LEVEL_OVERRIDE_SET_BY_ROLE_VALUES,
  levelOverrides,
  ratings,
} from "@repo/db";

import { type db } from "#src/db";
import {
  bandFromLevel,
  confirmedPhiForOverride,
  formatLevel,
  initialRatingFromChoice,
  levelFromMu,
  muFromLevel,
} from "@repo/domain/level";
import {
  ceilingLevelOfBand,
  PADEL_LEVEL_CEILING_BAND,
  padelCeilingBand,
} from "@repo/domain/level-ceiling";
import { LEVEL_BANDS, type LevelBand } from "@repo/domain/level-bands";
import { FULL_RELIABILITY } from "@repo/domain/level-reliability";
import {
  formatOvr,
  levelFromOvr,
  OVR_MAX,
  OVR_MIN,
  ovrFromMu,
} from "@repo/domain/football-ovr";
import {
  LEVEL_TENTHS_MAX,
  LEVEL_TENTHS_MIN,
  tenthsToLevelBand,
} from "@repo/domain/level-range";
import {
  LEVEL_OVERRIDE_NOTE_MAX,
  LEVEL_OVERRIDE_REASONS,
  type LevelOverrideReason,
} from "@repo/domain/level-slider";
import type { Sport } from "@repo/domain/sport";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type LevelOverrideSetByRole =
  (typeof LEVEL_OVERRIDE_SET_BY_ROLE_VALUES)[number];

export function assertLevelTenths(
  levelTenths: number,
  locale: Locale = DEFAULT_LOCALE,
) {
  if (
    !Number.isInteger(levelTenths) ||
    levelTenths < LEVEL_TENTHS_MIN ||
    levelTenths > LEVEL_TENTHS_MAX
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).level.between,
    });
  }
}

/**
 * The Level a hand-set override asked for: a Level in tenths in either sport,
 * or a football OVR, which is set as the continuous Level it reads back from.
 */
export function requestedOverrideLevel(
  args: { sport: Sport; levelTenths?: number | null; ovr?: number | null },
  locale: Locale = DEFAULT_LOCALE,
) {
  const errors = messagesFor(locale).level.errors;
  const hasTenths = args.levelTenths != null;
  const hasOvr = args.ovr != null;
  if (hasTenths === hasOvr) {
    throw new TRPCError({ code: "BAD_REQUEST", message: errors.levelOrOvr });
  }
  if (args.ovr != null) {
    if (args.sport !== "football") {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: errors.ovrFootballOnly,
      });
    }
    if (
      !Number.isInteger(args.ovr) ||
      args.ovr < OVR_MIN ||
      args.ovr > OVR_MAX
    ) {
      throw new TRPCError({ code: "BAD_REQUEST", message: errors.ovrBetween });
    }
    return levelFromOvr(args.ovr);
  }
  const levelTenths = args.levelTenths ?? 0;
  assertLevelTenths(levelTenths, locale);
  return levelTenths / 10;
}

/** Every new Level override names a reason the player sees (ADR-0073). */
export function assertLevelOverrideReason(
  reason: LevelOverrideReason | null | undefined,
  locale: Locale = DEFAULT_LOCALE,
): asserts reason is LevelOverrideReason {
  if (
    !reason ||
    !(LEVEL_OVERRIDE_REASONS as readonly string[]).includes(reason)
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).level.errors.reasonRequired,
    });
  }
}

/** A trimmed note of at most `max` characters, or null for a blank one. */
export function levelOverrideNote(
  note: string | null | undefined,
  max = LEVEL_OVERRIDE_NOTE_MAX,
) {
  const trimmed = note?.trim().slice(0, max);
  return trimmed === undefined || trimmed === "" ? null : trimmed;
}

function assertLevel(level: number, locale: Locale) {
  if (
    !Number.isFinite(level) ||
    level < LEVEL_TENTHS_MIN / 10 ||
    level > LEVEL_TENTHS_MAX / 10
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).level.between,
    });
  }
}

function aboveLevel(level: number, bound: number) {
  return Math.round(level * 100) > Math.round(bound * 100);
}

/**
 * A padel override's Level and the ceiling it leaves (ADR-0118). A Level
 * setter and a Verifier stop at the default ceiling and never change one. An
 * Operator who may place sets the ceiling every time: the band set above B-,
 * the default at or under it. The band is read as a Game Level range reads
 * the Level, in tenths, so 4.85 places in B while 4.84 still reads B-. An Operator who may not (an upheld Level
 * dispute) is held at the Rating's ceiling and leaves it.
 */
function padelOverrideCeiling(
  args: {
    setByRole: LevelOverrideSetByRole;
    mayPlace: boolean;
    level: number;
    ceilingBand: LevelBand | null;
  },
  locale: Locale,
): { level: number; ceilingBand: LevelBand | null; setsCeiling: boolean } {
  const defaultCeiling = ceilingLevelOfBand(PADEL_LEVEL_CEILING_BAND);
  if (args.setByRole !== "operator") {
    if (aboveLevel(args.level, defaultCeiling)) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: messagesFor(locale).level.errors.aboveCeiling(
          formatLevel(defaultCeiling),
        ),
      });
    }
    return {
      level: args.level,
      ceilingBand: args.ceilingBand,
      setsCeiling: false,
    };
  }
  if (!args.mayPlace) {
    return {
      level: Math.min(
        args.level,
        ceilingLevelOfBand(padelCeilingBand(args.ceilingBand)),
      ),
      ceilingBand: args.ceilingBand,
      setsCeiling: false,
    };
  }
  const band = tenthsToLevelBand(
    Math.round(Number(formatLevel(args.level)) * 10),
  );
  return {
    level: args.level,
    ceilingBand:
      LEVEL_BANDS.indexOf(band) > LEVEL_BANDS.indexOf(PADEL_LEVEL_CEILING_BAND)
        ? band
        : null,
    setsCeiling: true,
  };
}

/**
 * Writes a Level override. The set Level is a new baseline: μ from the chosen
 * Level, φ lowered to at most the override ceiling so the Rating is
 * confirmed, σ and `last_rated_at` kept. The Level is continuous, so a
 * football OVR set by hand reads back as itself. Every set appends a
 * `level_overrides` row with who set it, by which door, and why; nothing
 * reads its before-values back. `groupId` is the Group a Level setter set it
 * from, null when an Operator or a Verifier set it; `venueId` is the Venue a
 * Verifier calibrated from. On padel the Level ceiling applies
 * (`padelOverrideCeiling`): an Operator's override may place a player unless
 * `mayPlace` is false, as for an upheld Level dispute's restore.
 */
export async function applyLevelOverride(
  database: DbClient,
  args: {
    sport: Sport;
    setterUserId: string;
    setByRole: LevelOverrideSetByRole;
    targetUserId: string;
    groupId: string | null;
    venueId?: string | null;
    level: number;
    reason: LevelOverrideReason;
    note?: string | null;
    mayPlace?: boolean;
    locale?: Locale;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  assertLevel(args.level, locale);
  assertLevelOverrideReason(args.reason, locale);
  const sport =
    args.sport === "football" ? GroupSportEnum.FOOTBALL : GroupSportEnum.PADEL;

  return database.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(ratings)
      .where(
        and(eq(ratings.userId, args.targetUserId), eq(ratings.sport, sport)),
      )
      .for("update");

    const before = existing ?? initialRatingFromChoice("unknown", args.sport);
    const ceiling =
      sport === GroupSportEnum.PADEL
        ? padelOverrideCeiling(
            {
              setByRole: args.setByRole,
              mayPlace: args.mayPlace ?? true,
              level: args.level,
              ceilingBand: existing?.ceilingBand ?? null,
            },
            locale,
          )
        : null;
    const level = ceiling?.level ?? args.level;
    const after = {
      mu: muFromLevel(level),
      phi: confirmedPhiForOverride(existing?.phi ?? null),
      sigma: before.sigma,
      levelBand: bandFromLevel(level),
      // Whoever set it vouches for it, so Reliability starts over (ADR-0095).
      reliability: FULL_RELIABILITY,
      ...(ceiling?.setsCeiling ? { ceilingBand: ceiling.ceilingBand } : {}),
    };
    const now = new Date();

    await tx
      .insert(ratings)
      .values({
        userId: args.targetUserId,
        sport,
        ...after,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [ratings.userId, ratings.sport],
        set: { ...after, updatedAt: now },
      });

    const [override] = await tx
      .insert(levelOverrides)
      .values({
        userId: args.targetUserId,
        sport,
        setByUserId: args.setterUserId,
        groupId: args.groupId,
        venueId: args.venueId ?? null,
        setByRole: args.setByRole,
        reason: args.reason,
        note: levelOverrideNote(args.note),
        hadRating: existing !== undefined,
        muBefore: before.mu,
        phiBefore: before.phi,
        sigmaBefore: before.sigma,
        levelBandBefore: before.levelBand,
        muAfter: after.mu,
        phiAfter: after.phi,
        sigmaAfter: after.sigma,
        levelBandAfter: after.levelBand,
        ceilingBand:
          args.setByRole === "operator" ? (ceiling?.ceilingBand ?? null) : null,
        createdAt: now,
      })
      .returning({ id: levelOverrides.id });
    if (!override) {
      throw new Error("Failed to record the Level override");
    }

    return {
      overrideId: override.id,
      before: existing
        ? sport === GroupSportEnum.FOOTBALL
          ? formatOvr(ovrFromMu(existing.mu))
          : formatLevel(levelFromMu(existing.mu))
        : null,
      level: {
        level: formatLevel(levelFromMu(after.mu)),
        ovr:
          sport === GroupSportEnum.FOOTBALL
            ? formatOvr(ovrFromMu(after.mu))
            : null,
        levelBand: after.levelBand,
        provisional: false as const,
      },
      ceilingBand: ceiling?.ceilingBand ?? null,
    };
  });
}
