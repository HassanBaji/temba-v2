import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { venues, type DbClient } from "@repo/db";
import { type Sport } from "@repo/domain/sport";
import { venueSportsInOrder } from "@repo/domain/venue-sports";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { venueSportsSchema } from "@repo/validators/venue-sports";

import { operatorProcedure } from "#src/trpc";

/**
 * An Operator sets the sports a Venue is listed under (ADR-0124). A sport the
 * Venue still has Courts for cannot be dropped, so no Court is left on a
 * Venue that no longer offers its sport.
 */
export async function setVenueSports(
  database: DbClient,
  args: { venueId: string; sports: readonly Sport[]; locale?: Locale },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const errors = messagesFor(locale).venue.errors;
  const sports = venueSportsInOrder(args.sports);
  const venue = await database.query.venues.findFirst({
    where: eq(venues.id, args.venueId),
    columns: { id: true },
    with: { courts: { columns: { sport: true } } },
  });
  if (!venue) {
    throw new TRPCError({ code: "NOT_FOUND", message: errors.notFound });
  }

  const stranded = venue.courts.find((court) => !sports.includes(court.sport));
  if (stranded) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: errors.sportHasCourts[stranded.sport],
    });
  }

  await database
    .update(venues)
    .set({ sports, updatedAt: new Date() })
    .where(eq(venues.id, venue.id));

  return { id: venue.id, sports };
}

export const setSportsProcedure = operatorProcedure
  .input(z.object({ venueId: z.string().uuid(), sports: venueSportsSchema }))
  .mutation(async ({ ctx, input }) => {
    return setVenueSports(ctx.db, {
      venueId: input.venueId,
      sports: input.sports,
      locale: ctx.locale,
    });
  });
