import { levelCheckResults, type DbTx } from "@repo/db";

import { type db } from "#src/db";
import {
  replayPadelLedger,
  type PadelLedger,
  type PadelReplay,
  type PadelReplayRules,
} from "#src/ratings/padel-replay";
import {
  loadLevelMinimumsAboveCeiling,
  loadOpenLevelDisputes,
  loadPadelLedger,
  loadUpcomingLevelRangeSeats,
} from "#src/ratings/padel-replay-load";
import {
  buildPadelReplayReport,
  type PadelReplayReport,
} from "#src/ratings/padel-replay-report";

export type DbClient = typeof db;

/** The rule set the command's dry run reports (spec 9.1 of the Level ceiling). */
export const PADEL_REPLAY_COMMAND_RULES: PadelReplayRules =
  "lower-band-ceiling";

/**
 * Loads the padel ledger in `tx`, its settled Level checks included, replays
 * it under `rules` and the baseline, and under the Declared band rules too
 * when `rules` is another rule set, and builds the report.
 */
export async function replayAndReport(
  tx: DbTx,
  args: { host: string; now: Date; rules: PadelReplayRules },
): Promise<{
  ledger: PadelLedger;
  replay: PadelReplay;
  report: PadelReplayReport;
}> {
  const loadStart = performance.now();
  const held = args.rules === "lower-band-ceiling";
  const ledger = await loadPadelLedger(tx);
  const upcoming = await loadUpcomingLevelRangeSeats(tx, args.now);
  const openDisputes = held ? await loadOpenLevelDisputes(tx) : [];
  const levelMinimumsAboveCeiling = held
    ? await loadLevelMinimumsAboveCeiling(tx, args.now)
    : [];
  const loadMs = performance.now() - loadStart;

  const computeStart = performance.now();
  const replay = replayPadelLedger(ledger, args.rules);
  const baseline = replayPadelLedger(ledger, "baseline");
  const declaredBand =
    args.rules === "declared-band"
      ? undefined
      : replayPadelLedger(ledger, "declared-band");
  const computeMs = performance.now() - computeStart;

  const report = buildPadelReplayReport({
    host: args.host,
    ledger,
    replay,
    baseline,
    declaredBand,
    upcoming,
    openDisputes,
    levelMinimumsAboveCeiling,
    loadMs,
    computeMs,
  });
  return { ledger, replay, report };
}

/**
 * Why a Level recalculation under `rules` can no longer run, or null. Settled
 * Level checks are part of the "lower-band-ceiling" recalculation; a command
 * under an earlier rule set, or one naming none, was built for a ledger
 * without them and refuses once any Level check has settled.
 */
export async function levelCheckRefusal(
  database: DbClient | DbTx,
  rules?: string,
): Promise<string | null> {
  if (rules === "lower-band-ceiling") {
    return null;
  }
  return (await database.$count(levelCheckResults)) > 0
    ? "a Level check has settled, and the recalculation does not replay one"
    : null;
}

/**
 * The dry run: reads the padel ledger in one read-only, repeatable-read
 * transaction, replays it under `rules` (the command's, the Lower-band rule
 * and the Level ceiling, by default) and under the baseline, and reports what
 * would change. Writes nothing.
 */
export async function dryRunPadelReplay(
  database: DbClient,
  args: { host: string; now?: Date; rules?: PadelReplayRules },
): Promise<PadelReplayReport> {
  const now = args.now ?? new Date();
  const rules = args.rules ?? PADEL_REPLAY_COMMAND_RULES;
  const { report } = await database.transaction(
    (tx) => replayAndReport(tx, { host: args.host, now, rules }),
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
  return report;
}
