import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { venues } from "@repo/db";
import { type Sport } from "@repo/domain/sport";
import {
  DEFAULT_VENUE_SPORTS,
  venueSportsInOrder,
} from "@repo/domain/venue-sports";
import { messagesFor } from "@repo/i18n/messages";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { venueSportsSchema } from "@repo/validators/venue-sports";

import { operatorProcedure } from "#src/trpc";
import { type db } from "#src/db";
import { isUniqueViolation } from "#src/db/is-unique-violation";
import { coordToDecimal } from "#src/venues/helpers/coord-to-decimal";
import { venueIdentityTaken } from "#src/venues/helpers/venue-identity-taken";

type DbClient = typeof db;

export async function createVenue(
  database: DbClient,
  args: {
    name: string;
    city: string;
    country: string;
    latitude?: number | null;
    longitude?: number | null;
    sports?: readonly Sport[];
    locale?: Locale;
  },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  if (await venueIdentityTaken(database, args.name, args.city, args.country)) {
    throw new TRPCError({
      code: "CONFLICT",
      message: messagesFor(locale).venue.errors.duplicateVenue,
    });
  }

  try {
    const [created] = await database
      .insert(venues)
      .values({
        name: args.name,
        city: args.city,
        country: args.country,
        latitude: coordToDecimal(args.latitude),
        longitude: coordToDecimal(args.longitude),
        sports: venueSportsInOrder(args.sports ?? DEFAULT_VENUE_SPORTS),
      })
      .returning({
        id: venues.id,
        name: venues.name,
        city: venues.city,
        country: venues.country,
        latitude: venues.latitude,
        longitude: venues.longitude,
        sports: venues.sports,
        createdAt: venues.createdAt,
        updatedAt: venues.updatedAt,
      });

    if (!created) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to create Venue",
      });
    }

    return created;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new TRPCError({
        code: "CONFLICT",
        message: messagesFor(locale).venue.errors.duplicateVenue,
      });
    }
    throw error;
  }
}

export const create = operatorProcedure
  .input(
    z.object({
      name: z.string().trim().min(1).max(255),
      city: z.string().trim().min(1).max(255),
      country: z.string().trim().min(1).max(255),
      latitude: z.number().gte(-90).lte(90).nullable().optional(),
      longitude: z.number().gte(-180).lte(180).nullable().optional(),
      /** Venue sports. Omitted = padel only. */
      sports: venueSportsSchema.optional(),
    }),
  )
  .mutation(async ({ ctx, input }) => {
    return createVenue(ctx.db, {
      name: input.name,
      city: input.city,
      country: input.country,
      latitude: input.latitude,
      longitude: input.longitude,
      sports: input.sports,
      locale: ctx.locale,
    });
  });
