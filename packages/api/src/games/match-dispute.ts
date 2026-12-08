import { and, eq } from "drizzle-orm";

import { MatchStatusEnum, matchDisputes } from "@repo/db";

import { MATCH_DISPUTE_DAYS } from "@repo/domain/match-dispute";

import { type db } from "#src/db";
import { userIsOnMatchSlots } from "#src/games/user-is-on-match-slots";
import { type MatchRow } from "#src/games/utils";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type MatchDisputeRefusal =
  | "not_seated"
  | "not_completed"
  | "too_late"
  | "already_open";

export async function openMatchDisputeOf(database: DbClient, matchId: string) {
  return database.query.matchDisputes.findFirst({
    where: and(
      eq(matchDisputes.matchId, matchId),
      eq(matchDisputes.status, "open"),
    ),
    columns: { id: true, raisedByUserId: true, createdAt: true },
  });
}

/**
 * Why the User may not dispute the Match now, or `null` when they may: a
 * seated player of a completed Match, within seven days of its completion,
 * while no other dispute on it is open. A score counts as soon as it is
 * entered, so every Match can be disputed, whether or not it counted for
 * Temba Level (ADR-0123).
 */
export async function matchDisputeRefusal(
  database: DbClient,
  args: { match: MatchRow; userId: string; now: Date },
): Promise<MatchDisputeRefusal | null> {
  if (!(await userIsOnMatchSlots(database, args.match, args.userId))) {
    return "not_seated";
  }
  if (
    args.match.status !== MatchStatusEnum.COMPLETED ||
    args.match.completedAt == null
  ) {
    return "not_completed";
  }
  if (
    args.now.getTime() - args.match.completedAt.getTime() >
    MATCH_DISPUTE_DAYS * MS_PER_DAY
  ) {
    return "too_late";
  }
  if (await openMatchDisputeOf(database, args.match.id)) {
    return "already_open";
  }
  return null;
}
