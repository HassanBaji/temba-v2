import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { z } from "zod";

import { protectedProcedure } from "#src/trpc";
import { resolveAppUser } from "#src/auth/resolve-app-user";
import { type db } from "#src/db";
import { approveGameJoinRequest } from "#src/games/approve-game-join";
import {
  castJoinRequestVote,
  joinRequestTally,
  joinVotePassed,
} from "#src/games/join-request-votes";
import { requirePendingGameJoinRequest } from "#src/games/join-requests";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * An Organizer's approval decides at once. A registered player's is a vote,
 * and the request is approved once every player has given theirs (ADR-0127);
 * until then `seated` is `voting`.
 */
export async function approveJoinRequest(
  database: DbClient,
  args: { requestId: string; userId: string; locale?: Locale; now?: Date },
) {
  const locale = args.locale ?? DEFAULT_LOCALE;
  const now = args.now ?? new Date();
  const seated = await database.transaction(async (tx) => {
    const { request, game, decidesAs } = await requirePendingGameJoinRequest(
      tx,
      args.requestId,
      args.userId,
      "approve",
      locale,
    );
    if (decidesAs === "player") {
      await castJoinRequestVote(tx, {
        requestId: request.id,
        userId: args.userId,
        approved: true,
        now,
      });
      const tally = await joinRequestTally(tx, game, request);
      if (!tally || !joinVotePassed(tally)) {
        return "voting" as const;
      }
    }
    return approveGameJoinRequest(tx, {
      game,
      request,
      approverUserId: args.userId,
      locale,
      now,
    });
  });
  return { ok: true as const, seated };
}

export const approveJoinRequestProcedure = protectedProcedure
  .input(z.object({ requestId: z.string().uuid() }))
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return approveJoinRequest(ctx.db, {
      requestId: input.requestId,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
