/**
 * Lets the Friendly game scores entered before ADR-0123 stand. Those scores
 * have no `match.friendly-score-stands` Job, so until someone opens the Game
 * they wait on the other side for good. Every score still waiting stands
 * (the Match completes and counts) when its two hours have run out, and gets
 * its Job when they have not. Public Games, Challenge Games and tournaments
 * are left alone.
 *
 * Dry run (the default): writes nothing and lists what would happen.
 *
 * --apply: completes the Matches, oldest Game first, and enqueues the Jobs.
 * Safe to rerun. The Jobs need the worker's schema, which the API creates
 * when it boots with the worker on.
 *
 * Needs DATABASE_URL (read from .env if present).
 *
 * Run: pnpm --filter @repo/api db:backfill-friendly-score-stands
 *      pnpm --filter @repo/api db:backfill-friendly-score-stands -- --apply
 */
import { db } from "#src/db";
import { standWaitingFriendlyScores } from "#src/games/friendly-score-stands";

const USAGE = "Usage: [--apply]";

function databaseHost() {
  try {
    return new URL(process.env.DATABASE_URL ?? "").hostname;
  } catch {
    return "an unknown host";
  }
}

function parseApply(args: string[]) {
  const flags = args.filter((arg) => arg !== "--");
  if (flags.some((flag) => flag !== "--apply") || flags.length > 1) {
    throw new Error(USAGE);
  }
  return flags.length === 1;
}

async function main() {
  const apply = parseApply(process.argv.slice(2));
  console.log(
    `${apply ? "Applying to" : "Dry run on"} ${databaseHost()}: Friendly game scores waiting on the other side…`,
  );

  const waiting = await standWaitingFriendlyScores(db, new Date(), { apply });
  for (const score of waiting) {
    const what =
      score.outcome === "stood"
        ? apply
          ? "stood"
          : "would stand"
        : apply
          ? "scheduled"
          : "would be scheduled";
    console.log(
      `${what}  match ${score.matchId}  game ${score.gameId} (${score.gameName ?? "no name"})  due ${score.standsAt.toISOString()}`,
    );
  }

  const stood = waiting.filter((score) => score.outcome === "stood").length;
  const scheduled = waiting.length - stood;
  console.log(
    apply
      ? `${stood} scores stood, ${scheduled} got their Job.`
      : `${stood} scores would stand, ${scheduled} would get their Job. Run again with --apply to write.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
