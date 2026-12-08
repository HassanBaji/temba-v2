import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { ratings } from "@repo/db";
import { sportSchema } from "@repo/validators/sport";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { isUniqueViolation } from "#src/db/is-unique-violation";
import { userHasRatedMatch } from "#src/ratings/has-rated-match";
import { readTembaLevelView } from "#src/ratings/level-confirmed";
import {
  initialRatingFromChoice,
  SELF_DECLARE_CHOICES,
  type SelfDeclareChoice,
  type YouRatingView,
} from "@repo/domain/level";
import { displayLabelFromStoredBand } from "@repo/domain/level-bands";
import {
  PADEL_LEVEL_CEILING_BAND,
  padelDeclarationAllowed,
} from "@repo/domain/level-ceiling";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const selfDeclareChoiceSchema = z.enum(SELF_DECLARE_CHOICES);

export async function selfDeclareRating(
  database: DbClient,
  userId: string,
  sport: "padel" | "football",
  choice: SelfDeclareChoice,
  locale: Locale = DEFAULT_LOCALE,
): Promise<YouRatingView> {
  if (sport === "padel" && !padelDeclarationAllowed(choice)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).level.errors.declareAboveCeiling(
        displayLabelFromStoredBand(PADEL_LEVEL_CEILING_BAND),
      ),
    });
  }

  if (await userHasRatedMatch(database, userId, sport)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: messagesFor(locale).level.errors.declareAfterRated,
    });
  }

  const existing = await database.query.ratings.findFirst({
    where: and(eq(ratings.userId, userId), eq(ratings.sport, sport)),
  });

  if (existing) {
    throw new TRPCError({
      code: "CONFLICT",
      message: messagesFor(locale).level.errors.alreadyDeclared,
    });
  }

  const initial = initialRatingFromChoice(choice, sport);
  const now = new Date();

  try {
    const [created] = await database
      .insert(ratings)
      .values({
        userId,
        sport,
        mu: initial.mu,
        phi: initial.phi,
        sigma: initial.sigma,
        levelBand: initial.levelBand,
        declaredBand: choice === "unknown" ? null : choice,
        selfDeclaredAt: now,
        updatedAt: now,
      })
      .returning();

    if (!created) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to declare Level",
      });
    }

    return readTembaLevelView(database, created);
  } catch (error) {
    if (isUniqueViolation(error)) {
      if (await userHasRatedMatch(database, userId, sport)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: messagesFor(locale).level.errors.declareAfterRated,
        });
      }
      throw new TRPCError({
        code: "CONFLICT",
        message: messagesFor(locale).level.errors.alreadyDeclared,
      });
    }
    throw error;
  }
}

/**
 * One-time self-declare of a starting Level band (or “I don’t know”).
 * Refused after a previous declare or after a Rated Match. Does not block
 * Game register.
 */
export const selfDeclare = protectedProcedure
  .input(
    z.object({
      sport: sportSchema,
      choice: selfDeclareChoiceSchema,
    }),
  )
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    const rating = await selfDeclareRating(
      ctx.db,
      appUser.id,
      input.sport,
      input.choice,
      ctx.locale,
    );
    return { rating };
  });
