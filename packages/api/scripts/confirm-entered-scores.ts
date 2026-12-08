/**
 * Confirms the scores entered before one entry was enough (ADR-0123): every
 * pending Match with a result and at least one confirmation is completed
 * through the same completion effect a score entry runs now, oldest entry
 * first, so it rates, opens its Rating window and tells its players the Game
 * finished. Each can be disputed for seven days from the run.
 *
 * Dry run (the default): lists what would be confirmed and writes nothing.
 * It also lists the pending Matches that have a score and no confirmation: a
 * Match reopened by a wrong-score report or an upheld dispute, or a score an
 * Organizer who was not playing entered. Those are left for one confirmation.
 *
 * --apply: completes each Match in its own transaction. One that fails is
 * reported and the rest go on. Safe to rerun: a run finds only what is still
 * pending.
 *
 * Needs DATABASE_URL (read from .env if present).
 *
 * Run: pnpm --filter @repo/api db:confirm-entered-scores
 *      pnpm --filter @repo/api db:confirm-entered-scores -- --apply
 */
import { db } from "#src/db";
import {
  confirmEnteredScores,
  enteredScoresToConfirm,
  type EnteredScoresReport,
} from "#src/games/confirm-entered-scores";

const USAGE = "Usage: [--apply]";

function databaseHost() {
  try {
    return new URL(process.env.DATABASE_URL ?? "").hostname;
  } catch {
    return "an unknown host";
  }
}

function day(date: Date | null) {
  return date ? date.toISOString().slice(0, 10) : "no date";
}

function printReport(report: EnteredScoresReport) {
  console.log(`${report.entered.length} entered scores to confirm:`);
  for (const entry of report.entered) {
    console.log(
      `  ${entry.matchId}  ${entry.sport}  played ${day(entry.startsAt)}  entered ${day(entry.enteredAt)}  ${entry.gameName ?? "(no name)"}  game ${entry.gameId}`,
    );
  }
  console.log(
    `${report.unconfirmed.length} scores with no confirmation, left as they are:`,
  );
  for (const entry of report.unconfirmed) {
    console.log(
      `  ${entry.matchId}  ${entry.gameName ?? "(no name)"}  game ${entry.gameId}`,
    );
  }
}

async function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== "--");
  if (args.some((arg) => arg !== "--apply")) {
    throw new Error(USAGE);
  }
  const apply = args.includes("--apply");
  console.log(
    `${apply ? "Confirming" : "Dry run of"} entered scores on ${databaseHost()}…`,
  );
  if (!apply) {
    printReport(await enteredScoresToConfirm(db));
    console.log("Nothing was written. Run again with --apply to confirm them.");
    return true;
  }
  const result = await confirmEnteredScores(db);
  printReport(result);
  console.log(`Confirmed ${result.confirmed.length} Matches.`);
  for (const failure of result.failed) {
    console.error(`  failed ${failure.matchId}: ${failure.error}`);
  }
  return result.failed.length === 0;
}

main()
  .then((ok) => process.exit(ok ? 0 : 1))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
