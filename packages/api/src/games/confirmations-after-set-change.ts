import { and, eq, isNotNull } from "drizzle-orm";

import { matches, matchScoreChanges, matchSets } from "@repo/db";

import { isPublicGame } from "@repo/domain/game-rating-scope";
import { matchOutcome } from "@repo/domain/match-outcome";

import { type db } from "#src/db";
import { type GameRow } from "#src/games/access";
import { knockoutMatchIsLevel } from "#src/games/knockout-advance";
import {
  clearMatchResultConfirmations,
  clearMatchResultConfirmationsExceptUser,
  friendlyScoreStands,
  friendlyScoreStandsAt,
  keepMatchResultConfirmation,
  matchResultConfirmedUserIds,
  matchResultFullyConfirmed,
  matchSideSeats,
  publicGameConfirmWindowClosesAt,
  recordMatchResultConfirmation,
} from "#src/games/match-result-confirmations";
import {
  runMatchCompletionEffect,
  standUnconfirmedIfConfirmWindowClosed,
} from "#src/games/run-match-completion-effect";
import { type MatchRow } from "#src/games/utils";
import { enqueueAt, removeJob } from "#src/jobs/enqueue";
import {
  confirmWindowJob,
  confirmWindowJobKey,
  friendlyScoreStandsJob,
  friendlyScoreStandsJobKey,
} from "#src/jobs/specs";
import { notify } from "#src/notifications/notify";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Starts the other side's 24 hours on a Public Game's entered score: the
 * Job that lets it stand, and a Notification to each of their account
 * holders (ADR-0071).
 */
export async function askOtherSideToConfirm(
  tx: Tx,
  args: { game: GameRow; match: MatchRow; userId: string },
) {
  const closesAt = await publicGameConfirmWindowClosesAt(tx, args.match.id);
  if (!closesAt) {
    return;
  }
  await enqueueAt(tx, confirmWindowJob(args.match.id), closesAt);
  await notifyOtherSideOfScore(tx, args);
}

/**
 * Tells the account holders of the side that did not enter the score that
 * it waits on them. An Organizer who is not seated entered it for both.
 */
export async function notifyOtherSideOfScore(
  tx: Tx,
  args: { game: GameRow; match: MatchRow; userId: string },
) {
  const sides = await matchSideSeats(tx, args.match);
  const enteringSide = sides.find((side) => side.userIds.includes(args.userId));
  await notify(tx, {
    type: "match_score_to_confirm",
    recipients: sides
      .filter((side) => side !== enteringSide)
      .flatMap((side) =>
        side.accountHolderIds.map((userId) => ({
          userId,
          audience: "player" as const,
        })),
      ),
    excludeUserIds: [args.userId],
    actorUserId: args.userId,
    groupId: args.game.groupId,
    gameId: args.game.id,
  });
}

/**
 * Keeps a line in the enterer's own Notifications of the score they added and
 * who can confirm it (ADR-0129). In the App only: they were there.
 */
export async function noteScoreAdded(
  tx: Tx,
  args: { game: GameRow; match: MatchRow; userId: string },
) {
  const sides = await matchSideSeats(tx, args.match);
  if (!sides.some((side) => side.userIds.includes(args.userId))) {
    return;
  }
  await notify(tx, {
    type: "score_added",
    recipients: [{ userId: args.userId, audience: "player" }],
    excludeUserIds: [],
    actorUserId: args.userId,
    groupId: args.game.groupId,
    gameId: args.game.id,
    matchId: args.match.id,
    dedupeKey: `score_added:${args.match.id}`,
    emailedAt: new Date(),
  });
}

/** A score replaces the mark that the Match was not played or not finished. */
export async function clearMatchNotFinished(tx: Tx, matchId: string) {
  await tx
    .update(matches)
    .set({ notFinishedAt: null })
    .where(and(eq(matches.id, matchId), isNotNull(matches.notFinishedAt)));
}

/**
 * Records a User's agreement with a Public Game's score as it stands. The
 * first agreement on a Match starts the other side's 24 hours, whichever
 * door records it: a Match reopened by a wrong-score report keeps its Sets
 * and has no confirmation, so no changed score comes to start them
 * (ADR-0071).
 */
export async function keepPublicGameConfirmation(
  tx: Tx,
  args: { game: GameRow; match: MatchRow; userId: string },
) {
  const isFirst =
    (await publicGameConfirmWindowClosesAt(tx, args.match.id)) == null;
  await keepMatchResultConfirmation(tx, args.match.id, args.userId);
  if (isFirst) {
    await askOtherSideToConfirm(tx, args);
  }
}

/**
 * Starts the two hours after which a Friendly game's entered score stands:
 * the Job that completes the Match, and a Notification to the other side's
 * account holders, since a clock nobody was told about is no check
 * (ADR-0123).
 */
export async function askOtherSideBeforeScoreStands(
  tx: Tx,
  args: { game: GameRow; match: MatchRow; userId: string },
) {
  const standsAt = await friendlyScoreStandsAt(tx, args.game, args.match.id);
  if (!standsAt) {
    return;
  }
  await enqueueAt(tx, friendlyScoreStandsJob(args.match.id), standsAt);
  await notifyOtherSideOfScore(tx, args);
}

/**
 * Records a User's agreement with a Friendly game's score as it stands. The
 * first agreement on a Match starts the other side's two hours: a Match
 * reopened by a wrong-score report keeps its Sets and has no confirmation,
 * so no changed score comes to start them (ADR-0123).
 */
export async function keepFriendlyGameConfirmation(
  tx: Tx,
  args: { game: GameRow; match: MatchRow; userId: string },
) {
  const isFirst =
    (await matchResultConfirmedUserIds(tx, args.match.id)).length === 0;
  await keepMatchResultConfirmation(tx, args.match.id, args.userId);
  if (isFirst && !(await matchResultFullyConfirmed(tx, args.match))) {
    await askOtherSideBeforeScoreStands(tx, args);
  }
}

/**
 * The note of what a changed score replaced describes the score as it
 * stands (ADR-0115), so it goes with that score.
 */
export async function clearMatchScoreChange(tx: Tx, matchId: string) {
  await tx
    .delete(matchScoreChanges)
    .where(eq(matchScoreChanges.matchId, matchId));
}

/**
 * ADR-0011: the User who changes a Match's Sets into a result is confirmed
 * automatically, and every other confirmation goes once the score changed, so
 * a changed score needs agreeing again rather than standing on stale ones. A
 * level Knockout Match, or one with no result left, has nothing to confirm.
 * A Set saved with the games it already had confirms nothing: the Apps save
 * a score one Set at a time, so an unchanged first Set from the other side
 * would complete the Match before their corrected Set arrived (ADR-0114).
 * A Public Game is the exception: a changed score restarts the other side's
 * 24 hours, and saving the same score again does not move them: it is an
 * agreement with the score, so after the 24 hours it lets the score stand
 * without counting (ADR-0071). On any other Friendly game but a Challenge
 * Game, a changed score starts the two hours after which it stands and
 * counts (ADR-0123).
 */
export async function settleConfirmationsAfterSetChange(
  tx: Tx,
  args: {
    game: GameRow;
    match: MatchRow;
    userId: string;
    scoreChanged: boolean;
  },
) {
  const sets = await tx.query.matchSets.findMany({
    where: eq(matchSets.matchId, args.match.id),
    columns: { slot1GamesWon: true, slot2GamesWon: true },
  });
  if (args.scoreChanged) {
    await clearMatchScoreChange(tx, args.match.id);
  }
  const outcome = matchOutcome(sets);
  if (
    outcome.result === "none" ||
    knockoutMatchIsLevel(args.match, outcome.result)
  ) {
    await clearMatchResultConfirmations(tx, args.match.id);
    if (isPublicGame(args.game)) {
      await removeJob(tx, confirmWindowJobKey(args.match.id));
    }
    if (friendlyScoreStands(args.game)) {
      await removeJob(tx, friendlyScoreStandsJobKey(args.match.id));
    }
    return;
  }
  if (!args.scoreChanged && !isPublicGame(args.game)) {
    return;
  }
  if (args.scoreChanged) {
    await clearMatchNotFinished(tx, args.match.id);
    await clearMatchResultConfirmationsExceptUser(
      tx,
      args.match.id,
      args.userId,
    );
  }
  if (isPublicGame(args.game) && !args.scoreChanged) {
    if (
      await standUnconfirmedIfConfirmWindowClosed(
        tx,
        args.game,
        args.match.id,
        new Date(),
      )
    ) {
      return;
    }
    await keepPublicGameConfirmation(tx, args);
  } else {
    await recordMatchResultConfirmation(tx, args.match.id, args.userId);
  }
  if (await matchResultFullyConfirmed(tx, args.match)) {
    await runMatchCompletionEffect(tx, args.game, args.match.id);
    return;
  }
  if (args.scoreChanged) {
    await noteScoreAdded(tx, args);
  }
  if (isPublicGame(args.game) && args.scoreChanged) {
    await askOtherSideToConfirm(tx, args);
  }
  if (friendlyScoreStands(args.game)) {
    await askOtherSideBeforeScoreStands(tx, args);
  }
}
