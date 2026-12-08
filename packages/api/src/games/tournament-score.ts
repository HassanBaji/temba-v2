import { eq } from "drizzle-orm";

import { matchResultConfirmations } from "@repo/db";

import { matchOutcome } from "@repo/domain/match-outcome";
import {
  scoreStandsAt,
  tournamentMatchState,
  type TournamentMatchState,
} from "@repo/domain/tournament-round-state";

import { type db } from "#src/db";
import {
  matchSideSeats,
  type MatchSideSeats,
  type MatchSlot,
} from "#src/games/match-result-confirmations";
import { type MatchRow } from "#src/games/utils";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type EnteredScore = {
  slot: MatchSlot;
  userId: string;
  enteredAt: Date;
  standsAt: Date;
};

function slotOfUser(
  sides: readonly MatchSideSeats[],
  userId: string,
): MatchSlot | null {
  return sides.find((side) => side.userIds.includes(userId))?.slot ?? null;
}

/**
 * Who entered a pending tournament score and when it stands: the seated
 * confirmations all sit on one side until the other team answers.
 */
export async function enteredScore(
  database: DbClient,
  match: MatchRow,
  sides?: readonly MatchSideSeats[],
): Promise<EnteredScore | null> {
  const seats = sides ?? (await matchSideSeats(database, match));
  const rows = await database.query.matchResultConfirmations.findMany({
    where: eq(matchResultConfirmations.matchId, match.id),
    columns: { userId: true, confirmedAt: true },
  });
  const seated = rows.flatMap((row) => {
    const slot = slotOfUser(seats, row.userId);
    return slot ? [{ ...row, slot }] : [];
  });
  const slots = new Set(seated.map((row) => row.slot));
  if (slots.size !== 1) {
    return null;
  }
  const latest = seated.reduce((left, right) =>
    right.confirmedAt > left.confirmedAt ? right : left,
  );
  return {
    slot: latest.slot,
    userId: latest.userId,
    enteredAt: latest.confirmedAt,
    standsAt: scoreStandsAt(latest.confirmedAt),
  };
}

export function seatedSlot(
  sides: readonly MatchSideSeats[],
  userId: string,
): MatchSlot | null {
  return slotOfUser(sides, userId);
}

/**
 * A pending score waits on the other team; any Organizer, playing or not, may
 * confirm it in their place (ADR-0062, ADR-0075).
 */
export function mayConfirmEnteredScore(args: {
  state: TournamentMatchState | "draft";
  viewerSlot: MatchSlot | null;
  enteredSlot: MatchSlot | null;
  organizer: boolean;
}) {
  return (
    args.state === "awaiting_confirmation" &&
    (args.organizer ||
      (args.viewerSlot != null && args.enteredSlot !== args.viewerSlot))
  );
}

export async function viewerMayConfirmEnteredScore(
  database: DbClient,
  match: MatchRow & {
    sets: readonly {
      slot1GamesWon: number | null;
      slot2GamesWon: number | null;
    }[];
  },
  args: { userId: string; organizer: boolean; now: Date },
) {
  const state = tournamentMatchState({
    status: match.status,
    notFinishedAt: match.notFinishedAt,
    hasResult: matchOutcome(match.sets).result !== "none",
    // Only a waiting score is asked about, which no Round order changes.
    started: true,
  });
  if (state !== "awaiting_confirmation") {
    return false;
  }
  const sides = await matchSideSeats(database, match);
  const viewerSlot = slotOfUser(sides, args.userId);
  if (viewerSlot == null && !args.organizer) {
    return false;
  }
  const entered = await enteredScore(database, match, sides);
  return mayConfirmEnteredScore({
    state,
    viewerSlot,
    enteredSlot: entered?.slot ?? null,
    organizer: args.organizer,
  });
}
