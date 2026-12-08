# @repo/api

tRPC routers, procedures and shared server modules. The Package is host-neutral: the host App (`apps/api`) verifies the session and passes `{ userId, getPublicMetadata }` into the context.

## Token contract

Both the Web App and the Mobile App authenticate the same way.

- **Header.** `Authorization: Bearer <Clerk session token>`. The Web App takes the token from Clerk's `getToken()`; the Mobile App takes it from the Clerk Expo SDK. Cookies are ignored. Setting `ACCEPT_SESSION_COOKIE=true` on the API re-enables the Clerk `__session` cookie for one release as a rollback; leave it `false`.
- **Lifetime.** A Clerk session token lives about 60 seconds. Clients ask `getToken()` before every request and never store the token themselves.
- **Refresh.** The API never refreshes a token. The Clerk SDK in the client mints a fresh one from the long-lived client session. A client that gets `UNAUTHORIZED` calls `getToken()` once more and retries once; if that also fails, the session has ended and the client signs out.
- **Authorized parties.** A token that carries an `azp` claim must match `WEB_ORIGIN` or one of the comma-separated `AUTHORIZED_PARTIES`. Tokens without `azp` (the Expo SDK) pass.
- **Verification.** `CLERK_JWT_KEY` (optional) verifies tokens without a network call. Without it, `@clerk/backend` fetches the instance's JWKS.
- **Public metadata.** `ctx.getPublicMetadata()` calls Clerk at most once per request, and only when a procedure asks (the Operator check).

## Operator directory

The Operator check reads the session's public metadata. To find every Operator (the Match dispute Notification), procedures read `user.is_operator`, which the Clerk webhook copies from `public_metadata.operator` on every `user.created` and `user.updated` (ADR-0081).

**One-time step after the `0119_user_is_operator` migration deploys.** Operators granted before it have the column false until Clerk next sends a `user.updated` for them. Run the backfill once against each environment, with that environment's `CLERK_SECRET_KEY` and `DATABASE_URL` in the shell or in `packages/api/.env`:

```bash
pnpm --filter @repo/api db:backfill-operators
```

It pages through every Clerk User and writes what Clerk says now, so it is safe to rerun, for example after a webhook outage.

## Padel Level recalculation

The Level recalculation replays every padel Rated Match, Place award and Level override and rewrites the stored numbers to match. The first run was under the Declared band rules (ADR-0100, `.scratch/padel-declared-band-trust/spec.md`, section 9), after the Prove-it rule was deployed and before the Level check was. The second run, the one the command now makes, is under the Lower-band rule and the Level ceiling (ADR-0119, `.scratch/padel-level-ceiling/spec.md`, section 9). Every command needs `DATABASE_URL` in the shell or in `packages/api/.env`.

```bash
pnpm --filter @repo/api db:replay-padel-ratings                                  # dry run
pnpm --filter @repo/api db:replay-padel-ratings -- --report padel-levels.csv     # dry run with the per-player CSV
pnpm --filter @repo/api db:replay-padel-ratings -- --apply                       # write it
pnpm --filter @repo/api db:replay-padel-ratings -- --apply --carry-unplaced      # write it, carrying rows that cannot be recomputed
pnpm --filter @repo/api db:replay-padel-ratings -- --restore <run id>            # write a run's backup back
```

- **Dry run** (the default). Reads in one read-only, repeatable-read transaction and writes nothing. The report names the database host; counts players, Matches, events, overrides and awards; says how each Declared band was read back (a stored Declared band is kept, and read back from the first row of history only when there is none); lists the largest moves, band letter changes, how many players would be told, players now outside an upcoming Game's Level range and every row placed by a stated rule, under the rule's name: `start-mu-off-midpoint` (a declared start μ that is no band midpoint), `seat-without-event` (a seat with no rating event, played as a Guest player), `carried-over` (a row carried over by its stored move), `rebuilt-from-scores`, `same-instant`, `declared-band-mismatch` (a stored Declared band kept over the one the history would recover), `undeclared-start` and `ledger-without-rating`; compares a baseline pass under the rules before the Declared band; and prints the load and compute time. It exits non-zero if the recalculation would change who is confirmed. `--report` writes one CSV row per player.
- **The second recalculation's rule set** (`lower-band-ceiling`, `.scratch/padel-level-ceiling/spec.md`, section 9). The dry run now replays under the Declared band rules plus the Lower-band rule and the Level ceiling on every Match and Place award. A start declared above B- is replayed from 4.80, and every Level override above the Rating's ceiling that is not a Placement is read as the ceiling, whoever set it; a Placement is kept and the replay derives each ceiling from the Placements (`ceiling-mismatch` names a stored one that differs). The report prints first the baseline pass and a Declared band pass over the stored ledger, then also lists `start-above-ceiling`, `override-above-ceiling` (door, date, Level set, Level today and after; a player placed since leaves the list), the players who lose B or above, open Level disputes on those overrides, and the upcoming Games and open Challenges whose minimum is B or above. `--apply` writes it, the lowered Level of each `override-above-ceiling` row included (its `mu_after` and `level_band_after`), and records the run with `rules` `lower-band-ceiling`; `--restore` writes those two columns back too.
- **`--apply`**. One transaction: takes `LOCK TABLE ratings IN EXCLUSIVE MODE` (waiting at most 5 seconds for it), loads, computes, then for every padel row whose values differ copies the whole row into `rating_replay_backups` under a new `rating_replay_runs` row and writes the replayed values, recording beside the copy the values it wrote. It writes only the columns of the rule set's spec (never Reliability, a Declared band or a ceiling band, and the Level an override set only when the second run lowers one above the ceiling that is not a Placement) and inserts or deletes no row in `ratings`, `rating_events`, `king_place_awards` or `level_overrides`. Reads are not blocked; a Match completing meanwhile waits and is rated on the replayed values. In the same transaction each account holder whose padel Level changes on its two-decimal face, or whose band letter changes, gets one `level_recalculated` Notification that opens Ratings, written for at most 1,000 players per statement. It is written as already emailed, under a dedupe key of the run's own, so no Notification email goes out, a player the first run told is told again, and Rating history gains no line; Unclaimed and Guest players get none. It prints the same report, then the run id. It refuses, writing nothing, while the recalculation would change who is confirmed, or while the report lists rows that cannot be recomputed (`carried-over`) unless `--carry-unplaced` is passed. A second apply finds no difference, writes nothing and records no run.
- **`--restore <run id>`**. Writes back, from the backup, only the columns the run wrote (and `updated_at` on `ratings`), and removes the run. With nothing written since, every table holds its bytes from before the run, except `notifications`: the players told keep their `level_recalculated` Notification. A column the run did not write keeps what it holds now, so a Reliability step taken after the run neither blocks the restore nor is undone by it. It refuses once a later run exists, once a padel Rated Match, Level override, Place award or Level check has been written or removed after the run, or once a column the run wrote no longer holds the value the run wrote: after that the fix is forward, not back.

### Runbook for the first production run (done)

Kept for the record; the command no longer runs these rules. The owner, or a developer with the production database URL, ticked these in order. The Level check's code may already be deployed: it asks nothing, and a padel Public Game opens no Rating window, until `PADEL_LEVEL_CHECK_ENABLED=1` is set on the API in the last step.

1. The Declared band start φ, the Prove-it rule, the recalculation and the recalculation's Notification are deployed to production and their migrations have run. `PADEL_LEVEL_CHECK_ENABLED` is unset (or `0`) on the API.
2. Run the size query below against production and note the counts.
3. Run the dry run against production: `pnpm --filter @repo/api db:replay-padel-ratings -- --report replay.csv`. Note the load and compute time it prints.
4. The owner reads the report: how many players move, the largest moves up and down, who changes band, how many players would be told, the baseline pass, the anomalies. "Players crossing the confirmation line" must be 0.
5. If the report lists rows that cannot be recomputed, the owner decides whether to pass `--carry-unplaced`.
6. Take a database backup on the host.
7. At a quiet hour, apply: `pnpm --filter @repo/api db:replay-padel-ratings -- --apply`. Note the run id. If the dry run's timing was more than a few seconds, pause the API's Job queue and rating doors first. If it stops on the lock timeout, nothing was written: run it again at a quieter moment.
8. Run the dry run again. It must report no rows that would change. If it reports any, stop here and leave the Level check off.
9. Open a few players' Ratings screens and Rating history and check them against the report.
10. Only now set `PADEL_LEVEL_CHECK_ENABLED=1` on the API and restart it. From then on the replay refuses, since a Level check result will exist, so the recalculation is not run again.

```sql
select
  (select count(*) from rating_events where sport = 'padel') as padel_events,
  (select count(distinct match_id) from rating_events where sport = 'padel') as padel_rated_matches,
  (select count(distinct user_id) from rating_events where sport = 'padel') as players_who_played,
  (select count(*) from ratings where sport = 'padel') as padel_ratings,
  (select count(*) from ratings where sport = 'padel' and self_declared_at is not null) as declared,
  (select count(*) from level_overrides where sport = 'padel') as padel_overrides,
  (select count(*) from king_place_awards where sport = 'padel') as place_awards,
  (select count(*) from rating_events where sport = 'padel' and reliability_part is not null) as events_with_reliability,
  (select count(*) from user_merges where summary -> 'ratingKeptBySport' ? 'padel') as merges_that_dropped_a_padel_rating,
  (select min(created_at) from rating_events where sport = 'padel') as first_padel_event;
```

### Runbook for the second production run

The owner, or a developer with the production database URL, ticks these in order (spec sections 9.5 and 15). Nothing here is done by a migration or a deploy: each write is a step below.

1. **Deploy the rules and the bounded doors** (LC-1 to LC-6) and run their migrations. From here new Matches follow the Lower-band rule and the ceiling, a Level setter and a Verifier stop at B-, and an Operator's override above B- is a marked Placement. No Level changes yet.
2. **Deploy the recalculation** (LC-7 to LC-9). If `PADEL_LEVEL_CHECK_ENABLED` is unset or `0` on the API, leave it so until step 9. If it is already on, the run replays each settled Level check in its place, so it may stay on.
3. **Run the four counts** below against production and note them. The third, by door, is how many overrides the run brings down.
4. **Dry run**: `pnpm --filter @repo/api db:replay-padel-ratings -- --report replay.csv`. Note the load and compute time it prints: it includes a Declared band pass the apply does not need, so read it as an upper estimate of how long rating writes will wait behind the lock.
5. **The owner reads the report**: the stored ledger check printed first (if the first run was never applied here, this run applies the Declared band rules to old Matches too); how many players change band and how many lose B or above; the largest moves; `start-above-ceiling`; `override-above-ceiling`; open Level disputes on those overrides; the upcoming Games and open Challenges whose minimum is B or above; anomalies, `ceiling-mismatch` (should be none) and rows that cannot be recomputed. "Players crossing the confirmation line" must be 0. If rows cannot be recomputed, the owner decides whether to pass `--carry-unplaced`.
6. **The Operator places** each player on the `override-above-ceiling` list who should stay above B-, from the Operator levels page (an Operator override above B-). Then dry run again: those players have left the list and are counted as placed since. Repeat until the owner accepts the list.
7. **Take a database backup** on the host.
8. **Apply** at a quiet hour: `pnpm --filter @repo/api db:replay-padel-ratings -- --apply`. Note the run id. If the timing in step 4 was more than a few seconds, pause the API's Job queue and rating doors first. If it stops on the lock timeout, nothing was written: run it again at a quieter moment. A Match completed meanwhile waits and is rated on the recalculated values.
9. **Dry run again.** It must report no rows that would change. If it reports any, stop: restore with `--restore <run id>` before anything rates on top, or ask the owner. Only if it reports none, run `--apply` once more: it must say nothing differs and record no run. Open a few players' Ratings screens and Rating history, a lowered override's player among them, and check them against the report. Only now set `PADEL_LEVEL_CHECK_ENABLED=1` if it was off.

```sql
select level_band, count(*) from ratings where sport = 'padel' group by 1 order by 1;
select count(*) from ratings where sport = 'padel' and mu > 2400;
select set_by_role, count(*) from level_overrides where sport = 'padel' and mu_after > 2400 group by 1;
select count(*) from level_check_results;
```

What to expect afterwards, besides what the first run brought: nobody but a placed player shows B or above, so a Game Level range or a Level wanted whose minimum is B matches only placed players (those filters are not changed); a lowered override's player sees their Level fall with no Match behind it, and an old "Level adjusted" Notification reads the lowered band; an open Level dispute on a lowered override, upheld afterwards, restores at most to the ceiling.

What to expect afterwards (both runs): Levels players have already seen change with no Match behind the change; opponents' histories change too; Rating history is rewritten, not appended, and the old numbers are only in the backup; Notification emails, shared Result cards and shared Standing images already sent keep the old numbers.

## Confirming scores entered before ADR-0123

A score is confirmed by whoever enters it (ADR-0123). Matches whose score was entered before that rule, and were still waiting for the other side, stay pending until this command completes them. It needs `DATABASE_URL` in the shell or in `packages/api/.env`.

```bash
pnpm --filter @repo/api db:confirm-entered-scores              # dry run
pnpm --filter @repo/api db:confirm-entered-scores -- --apply   # complete them
```

- **Dry run** (the default). Names the database host and lists every pending Match that has a result and at least one confirmation, oldest entry first, with its sport, the day it was played and the day the score was entered. It writes nothing. A Match marked not finished, a cancelled Game, a Match with no result and a level Knockout Match are not listed.
- **Scores with no confirmation.** Listed separately and never completed: a Match reopened by a wrong-score report or an upheld Match dispute, or a score entered by an Organizer who was not playing. Each waits for one confirmation in the Apps, or for the Organizer's Complete.
- **`--apply`**. Completes each listed Match in its own transaction, through the completion effect a score entry runs now. So each Match rates at today's Ratings, in the order the scores were entered; opens its Rating window; advances a Knockout winner; and, once every Match of its Game is complete, tells the Game's players and Organizers it finished (`game_finished`, with its Notification email). A Match that fails is printed with its error, the rest go on, and the command exits non-zero. A second run finds only what is still pending.

Runbook:

1. Deploy the change and run its migration (`0148_match_dispute_raised_organizer`).
2. Dry run against production and read both lists with the owner. Each listed Match will move Levels and send Notifications when applied.
3. Take a database backup on the host.
4. Apply. Note the count it prints and any failure.
5. Dry run again: the first list must be empty.

There is no undo. A score confirmed by the run can be disputed by its players for seven days from the run, and an Organizer can report it wrong.

## Error codes

| HTTP | tRPC code           | When                                                                                                              |
| ---- | ------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 401  | `UNAUTHORIZED`      | No bearer token, an expired or malformed token, a token for a party that is not allowed, or a cookie-only request |
| 403  | `FORBIDDEN`         | Signed in but not allowed, for example a non-Operator calling Venue administration                                |
| 404  | `NOT_FOUND`         | The record does not exist or is not visible to the caller                                                         |
| 400  | `BAD_REQUEST`       | Input failed validation                                                                                           |
| 413  | `PAYLOAD_TOO_LARGE` | Body above the host's limit                                                                                       |
