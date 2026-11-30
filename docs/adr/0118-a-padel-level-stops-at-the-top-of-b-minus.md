# A padel Level stops at the top of B- unless its Rating carries a higher ceiling

**Status:** accepted. Spec: `.scratch/padel-level-ceiling/spec.md` (section 6 step 5, sections 7, 10.1 and 11, DD4 to DD6, DD8 and DD9). Amends [ADR-0065](./0065-three-ladders-that-never-share-a-shape.md): Official tournaments will lift a Level ceiling, and no points flow between the ladders.

The owner asked that B- be the top a player reaches through Games: "gains points until almost B then gets no points (loses points only)". B and above are to come with Official tournaments, which a later spec introduces.

## Decision

- **The Level ceiling.** No padel Level rises past the top of its ceiling band by a Rated Match. The default band is B- (`PADEL_LEVEL_CEILING_BAND`, stored B3). Pure in `@repo/domain/level-ceiling`.
- **The top of a band is the highest Level every reader calls that band**: `LEVEL_BAND_MAX_TENTHS[band] / 10`. That is **4.80** for B-, 5.50 for B, 6.20 for B+ and 7.00 for A. A Game Level range compares tenths, and B- tops out at 48, so from 4.85 an "up to B-" Game already reads the player as B. At 4.80 the Level card, a Game Level range, Level wanted and Team Level all say B-. In μ the ceiling is computed in whole tenths, so 4.80 is μ 2400 exactly.
- **Held in the step, last.** `rateDoublesMatch` takes `ceilingMu` on each player. After the Glicko-2 step, the weight blend and every win or loss factor (Reliability, the Prove-it rule, the Lower-band rule), μ after is `min(earned, max(μ before, ceilingMu))`. Left out or null, the step is as before.
- **It never lowers a Level.** A Rating already above its ceiling falls on a loss and stays where it is on a win. Lowering is the Level recalculation's job.
- **Losses and draws count in full.** φ and σ are the step's, so a held win still narrows φ. The stored band needs no clamp: a ceiling sits 0.20 under the Level at which hysteresis would promote to the next band.
- **Stored.** `ratings.ceiling_band`, nullable, is the Rating's own ceiling band; null is the default, B-. Nothing writes it yet. `rating_events.ceiling_part`, nullable, is what the ceiling kept out of a Match's move, in μ points, zero or below; null when it kept nothing.
- **Padel only.** `applyTembaRatedMatch` passes the Rating's ceiling for padel and none for football. OVR keeps its own 40 and 99 bounds.
- **Said where it held.** The played Game and the Rating history Match line say "Held at the top of {band}", on both Apps, naming the band whose top the move stopped on, or the Rating's ceiling band when a Rating above it was kept where it was.
- **A wrong-score report takes it back** with the rest of the Match, from the stored before values.
- **The Level recalculation's existing rule sets reproduce it.** `baseline` and `declared-band` pass the Rating's ceiling to a player exactly where their stored rating event has a non-null `ceiling_part`, so a ledger the live writer wrote replays to what it stored. Where the writer applied the ceiling and `ceiling_part` is null, it held nothing, so leaving it out gives the same move. The replay writes `ceiling_part` back with the rest of the event.
- **Official tournaments lift a ceiling and never move a Level.** When they exist, an official result writes `ratings.ceiling_band` through its own door; Games then move the Level as always. This keeps ADR-0065's "points never flow up" and "a Level never moves a Rank" true.

- **A Place award and a Level check are held too** (amends ADR-0089 and ADR-0101). `rateKingPlaces` passes the Rating's ceiling to each placed player, so every step of an award is held; `levelCheckStep` takes the Rating's ceiling and holds the check's move the same way, after the 0.35 cap and the weight blend. A Level check that lowers a Level is untouched. What the ceiling kept out is stored in `king_place_awards.ceiling_part` and `level_check_results.ceiling_part`, and the Rating history line and the played Game's Level check result say "Held at the top of {band}". Taking an award or a check back removes its stored move and never applies the ceiling again. The Level recalculation's existing rule sets pass the ceiling to a Place award exactly where its stored `ceiling_part` is non-null; they do not replay Level checks.

- **A padel declaration stops at B-** (amends ADR-0098). `selfDeclareRating` refuses a padel B, B+ or A with a localized `BAD_REQUEST`, so onboarding, the declare dialog and the add-by-phone doors for Games, Groups and Teams refuse it too; its input enum is unchanged. Every padel declaration picker offers D to B- (`PADEL_DECLARABLE_BANDS`). A Declared band above B- recorded before this stays as it was; the next Level recalculation starts it at the ceiling. Football self-placement is unchanged.

This ADR records the ceiling on a Rated Match, a Place award, a Level check and a padel declaration. The Level override doors meet the same ceiling in a following change, which amends it.

**Considered Options**: a ceiling at 4.89, which shows B- but is refused by "up to B-" Games unless ranges change how they compare; a ceiling on entering B-, which would stop a B- from gaining at all; a ceiling that lowers a Rating above it on its next Match, which would move a Level with no Match behind the move; a ceiling applied before the win and loss factors, which would make "held" a guess about what the bound kept out; deriving a Rating's ceiling on every write instead of storing it.

## Consequences

- A player at the ceiling who keeps winning stays at 4.80, B-, and every win reads "Held at the top of B-". Every loss still counts in full, so in practice they sit just under 4.80.
- Everyone good enough ends within a few hundredths of 4.80, so the Level stops ordering the top players, and By level tables and Make teams see them as equal. Pairs that beat a true 5.3 held at 4.80 are rated as having beaten a 4.80.
- A player above 4.80 today stays where they are and cannot rise until the second Level recalculation.
- B, B+ and A stay in the band list, the enum, Game Level range, Level wanted and the Level check's answers; they match only players whose Rating carries a higher ceiling.
