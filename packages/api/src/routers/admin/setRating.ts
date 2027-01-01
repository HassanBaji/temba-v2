import { z } from "zod";

import { OVR_MAX, OVR_MIN } from "@repo/domain/football-ovr";
import { LEVEL_TENTHS_MAX, LEVEL_TENTHS_MIN } from "@repo/domain/level-range";
import { LEVEL_OVERRIDE_REASONS } from "@repo/domain/level-slider";

import { adminReason } from "#src/admin/reason";
import { setLevelAsOperator } from "#src/routers/ratings/setLevelAsOperator";
import { systemAdminProcedure } from "#src/trpc";

/**
 * Sets one sport's public rating through the Operator's Level override, so
 * the history, the ceiling and the Notification stay the same. The player is
 * told the new Level, never who set it or why (ADR-0097): `overrideReason`
 * goes on the Level override, `reason` in the Admin audit log. Group Tiers
 * and Official Rank have no admin door.
 */
export const setRating = systemAdminProcedure
  .input(
    z.discriminatedUnion("sport", [
      z.object({
        sport: z.literal("football"),
        id: z.string().uuid(),
        ovr: z.number().int().min(OVR_MIN).max(OVR_MAX),
        overrideReason: z.enum(LEVEL_OVERRIDE_REASONS),
        reason: adminReason,
      }),
      z.object({
        sport: z.literal("padel"),
        id: z.string().uuid(),
        levelTenths: z
          .number()
          .int()
          .min(LEVEL_TENTHS_MIN)
          .max(LEVEL_TENTHS_MAX),
        overrideReason: z.enum(LEVEL_OVERRIDE_REASONS),
        reason: adminReason,
      }),
    ]),
  )
  .mutation(async ({ ctx, input }) => {
    const result = await setLevelAsOperator(ctx.db, {
      operatorUserId: ctx.admin.userId,
      targetUserId: input.id,
      sport: input.sport,
      ovr: input.sport === "football" ? input.ovr : undefined,
      levelTenths: input.sport === "padel" ? input.levelTenths : undefined,
      reason: input.overrideReason,
      adminReason: input.reason,
      locale: ctx.locale,
    });
    return { before: result.before, level: result.level };
  });
