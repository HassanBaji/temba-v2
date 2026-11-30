# Padel Level: the Lower-band rule, the B- Level ceiling and a second recalculation

Status: revised 2026-11-30 after the owner's second round of answers. Fifteen decisions are **settled by the owner** (section 5.1). **One question is open** (section 5.2, **[Q1]**: what the recalculation does with an Operator's Level overrides above B- made before this ships), and one is deferred to the Official tournament spec. The rest of the spec is written as if the recommendation for Q1 were accepted, with the tag at every place that depends on it. Tickets are drafted in section 20 and are **not** in Linear. `CONTEXT.md` and `docs/adr/` are unchanged; sections 4 and 16 list what the tickets will change.

Source: the owner's request, in their words:

> I want to update the algorithm, for Players who are C+ and above, I want to make it harder for them to gain points if they win against opponents of lower rankings, but easier to lose more points if they lose, against them, and for players who are B- and above, they should only get a level raise if they beat opponents of a similar or higher rankings and lose more points if they lose against them, and I want the max a user can reach to be B-, in order to get B the user has to play in official tournaments (introduced later)

their first answers of 2026-11-30:

> Lower ranking: a whole level example B- and C+
>
> The B- rule: gains points until almost B then gets no points (loses points only)
>
> At the the top:
>
> Anyone B gets back to B-
>
> Average rating of the team
>
> We want to also apply to past matches and adjust players rating based on it

and their second answers of 2026-11-30, to a numbered list of the questions then open:

> 1- wins counts as 0.25, loses counts as 1.5. and same for B-
> 4- Penalty not off
> 5- operator can place people
>
> other all recommended

The glossary reserves "rank" for Official Rank, so this spec says **Level band** for the owner's "ranking", **a pair a band below** for "opponents of lower rankings", and **Level** for "points".

Builds on `.scratch/user-ratings/spec.md`, `.scratch/rating-redesign/spec.md`, `.scratch/padel-declared-band-trust/spec.md` and ADR-0009, ADR-0065, ADR-0070, ADR-0080, ADR-0089, ADR-0095, ADR-0098 to ADR-0101.

Audited at `868f9e5` on `claude/bold-curie-sb6ung`. Prototype: `.scratch/padel-level-ceiling/prototype/simulate.ts` (sections 2.9, 7, 8 and 9.6).

## 1. Problem

A padel Level moves by Glicko-2, pair against pair. A strong player can hold or nudge up a high Level by playing mostly weaker pairs, and nothing separates a B earned in ordinary Games from a B earned in competition. The owner wants:

1. **From C+, playing a band down pays much less and costs more.** A player showing C+ or above gains a quarter for beating a pair a whole band below them and loses one and a half times for losing to one. B- is treated the same.
2. **B- is the top.** A B- keeps gaining until almost B, then wins add nothing and only losses move the Level. Nobody reaches B through Games. Official tournaments, which a later spec introduces, will be the way up; until then **an Operator may place a player above B-**.
3. **Anyone at B or above today comes back to B-.**
4. **Past Matches count too.** Every padel Level is recalculated from its history under the new rules.

## 2. Discovery: current behaviour

Verified by reading the code at the audited commit, unless marked inferred.

### 2.1 The ladder

- **Stored bands.** Ten thirds, `D3 D2 D1 C3 C2 C1 B3 B2 B1 A` (`packages/domain/src/level-bands.ts:1-12`; Postgres enum `rating_level_band`, `packages/db/src/schema/ratings.ts:16-32`).
- **Shown bands.** Nine letters, `D D+ C- C C+ B- B B+ A` (`level-bands.ts:23-33`, mapping `:38-49`). C+ is stored `C1`, B- is `B3`, B is `B2`. PRO is a reserved display rung that nothing assigns (`level-bands.ts:20-21`).
- **Level and μ.** `Level = 3 + (μ − 1500) / 500`, clamped to 0 to 7 (`packages/domain/src/level.ts:88-98`). Each band is 0.70 Level wide: C+ is 3.50 to 4.20, B- is 4.20 to 4.90, B is 4.90 to 5.60 (`level.ts:133-157`).
- **Hysteresis.** The stored band changes only when the Level passes the neighbouring edge by 0.10 (`bandWithHysteresis`, `level.ts:199-237`). A player becomes C+ at 3.60 and stops being C+ at 3.40; becomes B- at 4.30 and B at 5.00.
- **"B" starts in three different places.** The band table says 4.90. Hysteresis promotes the letter at 5.00. A Game Level range and a Challenge's Level wanted compare the Level rounded to tenths (`packages/api/src/games/user-allowed-by-level-range.ts:34-49`) against `LEVEL_BAND_MAX_TENTHS`, where B- ends at 48 and B starts at 49 (`packages/domain/src/level-range.ts:25-49`), so they read B from 4.85. This decides where "almost B" is (section 5.1, U2).

### 2.2 How a padel Rated Match moves a Level

- `completeMatch` (`packages/api/src/routers/games/completeMatch.ts:130`) and `runMatchCompletionEffect` (`packages/api/src/games/run-match-completion-effect.ts:83`) call `applyRatedMatch` (`packages/api/src/ratings/apply-rated-match.ts:233-344`). For padel it calls `applyTembaRatedMatch` (`:350-486`), which locks the four `ratings` rows, calls `rateDoublesMatch` (`:408`), writes one `rating_events` row per player (`:434-458`) and updates the Rating.
- `rateDoublesMatch` (`packages/domain/src/rate-doubles-match.ts:165-220`): idle φ inflation, then each player takes one Glicko-2 step (`glicko2Step`, `packages/domain/src/glicko2.ts:186-192`) against one composite opponent, blended by the Game's weight (`blendWeightedStep`, `rate-doubles-match.ts:103-113`).
- **A loss multiplier already exists, twice** (`ratePlayer`, `rate-doubles-match.ts:125-155`):
  - Reliability (ADR-0095): `reliabilityLossFactor` is 1 at Reliability 100 and 1.5 at 0 (`packages/domain/src/level-reliability.ts:50-57`).
  - The Prove-it rule (ADR-0099): 1.5 on a loss while a declared C or above is not confirmed and the pair's expected score was 0.25 to 0.75 (`level.ts:282-303`).
  - **The larger applies, never the product**, and each rule's share is stored: `rating_events.reliability_part`, `prove_it_part`, `reliability_loss_factor` (`ratings.ts:125-139`).
- **Nothing today multiplies a win.** Both existing factors are applied only when `score === 0` (`rate-doubles-match.ts:137-145`). Nothing reads a band when rating a Match.
- Weight (`packages/api/src/ratings/game-rating-weight.ts:11-44`): 1 on a Club Group and on a Public Game, 0.5 on any other Verified Group and on a padel Challenge Game. The weight is stored on the event.

### 2.3 What "opponent" means in doubles

- Padel is always two against two. `loadSlotUsers` refuses a Match that does not seat four distinct Users (`apply-rated-match.ts:87-134`). There is no singles path.
- The opponent is the opposing Game team's **mean μ and mean φ** (`compositeOpponent`, `rate-doubles-match.ts:82-90`). That mean is then shifted by half the gap to the player's own partner (`partnerWeightedOpponent`, `:92-101`, `DOUBLES_PARTNER_WEIGHT = 1`, `:57`), so both partners share one expected score, pair against pair (ADR-0070), and each moves by their own φ.
- The expected score is `classicExpectedScore` (`glicko2.ts:66-75`).
- A Guest player stands in at the mean of the account holders and is never rated (`packages/api/src/ratings/guest-stand-ins.ts`, ADR-0079).
- A Team (the Challenge entity) has a Team Level, a mean in tenths; it gates Challenges and never enters a rating step.

### 2.4 Which Games count

A Game's Rating scope is fixed at create (`ratingFlagsAtCreate`, `packages/domain/src/game-rating-scope.ts:53`). A padel Match is a Rated Match when its Game is:

| Game | Weight | Rating window (Reliability, Level check) |
| --- | --- | --- |
| Friendly game on a Club Group | 1 | yes |
| Friendly game on another Verified Group | 0.5 | yes |
| Social (Friendly tournament: Pool, Knockout, Rounds) on a Verified Group | 1 or 0.5 | no |
| Public Game at a partner Venue, both sides confirmed | 1 | yes, while the Level check is on |
| Challenge Game | 0.5 | no |

Not Rated Matches: an Unrated Game, any padel Game on a Group that is not Verified, an Americano (ADR-0094, never rated), a Booking Game. A King of the court has no Matches; its Final order moves Levels by Place awards (2.5). A Series win moves no Level (ADR-0105).

### 2.5 Other doors that move or set a padel Level

| Door | What it does | Where |
| --- | --- | --- |
| Declaration | Starts μ at the band's midpoint. **Offers B, B+ and A**: onboarding lists "B competitor", "B+ expert", "A pro" (`packages/domain/src/onboarding-answers.ts:88-113`); `selfDeclareRating` accepts every band (`packages/api/src/routers/ratings/selfDeclare.ts:27-93`). Also used when an Organizer adds a player by phone (`create-unclaimed-player.ts:63`). | 3 callers |
| Level override | A Level setter, an Operator or a Verifier sets any Level from 0.0 to 7.0 (`applyLevelOverride`, `packages/api/src/ratings/apply-level-override.ts:142`; input bounds `routers/ratings/setLevel.ts:127`, `setLevelAsOperator.ts:92-98`, `setLevelAsVerifier.ts:103-107`). The row keeps the door, `set_by_role` (`packages/db/src/schema/level-overrides.ts:60`). **An upheld Level dispute writes one through the same function, as `operator`** (`routers/ratings/decideLevelDispute.ts:93-101`). | 4 callers |
| Place award | First to fourth place of a King of the court are rated as 2, 1, ½ and ¼ wins against the field, **through `rateDoublesMatch`**; nobody moves down (`packages/domain/src/rate-king-place.ts:20`, `:73-115`; `packages/api/src/ratings/apply-king-place-awards.ts`). | own ledger |
| Level check | The other players' verdict moves μ by up to 0.35 Level, up or down (`levelCheckStep`, `packages/domain/src/level-check.ts:323-352`; `packages/api/src/ratings/level-check.ts:333`). Asked only with `PADEL_LEVEL_CHECK_ENABLED=1`. | own ledger |

### 2.6 Stored, not derived, and the replay that already exists

- A Rating is a stored row (`ratings`: μ, φ, σ, `level_band`, `reliability`, `declared_band`; `ratings.ts:47-82`). Each move appends to a ledger (`rating_events`, `king_place_awards`, `level_check_results`, `level_overrides`) with the before and after. Nothing recomputes a Rating from Matches at read time.
- A wrong-score report restores the event's before-values and deletes the event, so any rule whose effect is inside `mu_after` is taken back with the Match.
- **A replay engine exists** (ADR-0100, the Level recalculation):
  - `packages/api/src/ratings/padel-replay.ts` walks every padel Rated Match, Level override and Place award in order from each player's Declared band, under a named rule set (`PadelReplayRules = "declared-band" | "baseline"`, `:43`), calling `rateDoublesMatch` itself (`:678-695`).
  - `padel-replay-dry-run.ts` reports what would change and writes nothing.
  - `padel-replay-apply.ts` takes `LOCK TABLE ratings IN EXCLUSIVE MODE`, copies every row it changes into `rating_replay_backups` under a `rating_replay_runs` row that names the rule set (`packages/db/src/schema/rating-replay.ts`), writes only rows whose values differ, and tells each account holder whose two-decimal Level or band letter changed with one `level_recalculated` Notification, written as already emailed.
  - `padel-replay-restore.ts` writes a run's backup back while nothing has been written since.
  - Command: `pnpm --filter @repo/api db:replay-padel-ratings` (`packages/api/scripts/replay-padel-ratings.ts`); runbook in `packages/api/README.md:28-57`.
- **Three things stand between that engine and a second run.**
  1. ADR-0100 says "It runs once ... It is not run again".
  2. Every command refuses once any `level_check_results` row exists (`levelCheckRefusal`, `padel-replay-dry-run.ts:53-59`), because the engine does not replay a Level check.
  3. The apply never rewrites "the Level an override set" (`ReplayedOverride`, `padel-replay.ts:146-153`, carries no μ after). Bringing an overridden B back to B- has to.
- Not verifiable from the Workspace: whether the first recalculation was applied in production, and whether the Level check is switched on there.

### 2.7 Football

A football Level is an OVR moved by an additive step with four parts (ADR-0069, `packages/domain/src/football-ovr.ts`), not by `rateDoublesMatch`. Football never shows a band letter (ADR-0087). It already has a bound with copy: a move that would pass 40 or 99 stops there and the played Game shows "Held at 99" (`packages/domain/src/game-rating-impact.ts:317-336`). The replay refuses football rows.

### 2.8 Client surfaces that show a Level, a move or the way to the next band

All read shared view models in `@repo/domain`; the Apps render them.

| Surface | Domain view | Web | Mobile |
| --- | --- | --- | --- |
| What a Match did to the viewer's Level, with the Prove-it line | `ratingImpactView`, `proveItLine` (`game-rating-impact.ts:181-229`), fed by `games.byId` (`routers/games/byId.ts:411`, `:1074-1214`) | `components/games/game-rating-impact-block.tsx`, `components/games/played/played-hero.tsx` | `game-details/rating-impact-card.tsx`, `played-game/played-hero.tsx` |
| Temba Level card: band ring, number, "Next band B, 40% of the way", "Top band" | `ratingsLevelView` (`ratings-screen.ts:352-430`), `homeLevelView` (`home-level.ts:62`), fed by `ratings.me` (`routers/ratings/me.ts:292`) | `components/home/level-card.tsx`, `components/you/you-hero-model.ts` | `home/level-card.tsx`, `profile/profile-model.ts` |
| You page and profile hero: "42% of the way to B" | `profileLevelView` (`profile-level.ts:85-131`), fed by `users.myProfile` (`routers/users/myProfile.ts:409`) | `components/you/*` | `profile/*` |
| Player profile: "0.3 to B, 57% through B-" | `playerLevelCardView`, `distanceToNextRung` (`player-profile-level.ts:84-170`), `player-profile-page.ts:287` | `components/players/player-profile-model.ts` | `player-profile/player-profile-model.ts` |
| Rating history lines | `ratingHistoryLine` (`rating-history.ts:530`), fed by `ratings.history` | Ratings screen | Ratings screen |
| Level check result on the played Game | `levelCheckResultView` (`level-check.ts:485`) | played Game | played Game |
| Declaration pickers | `padelLevelChoices` (`onboarding-answers.ts:103`), `add-player-by-phone.ts:45`, `add-player-from-group.ts:121` | onboarding, `components/you/declare-level-dialog.tsx`, `components/temba/level-choice-grid.tsx`, add by phone | onboarding, add by phone |
| Level override slider | `level-slider.ts` | Group member page, Operator levels page, Verifier tool | profile settings |
| Band pickers that only filter (Game Level range, Level wanted, Level check answers) | `level-range.ts`, `challenge-form.ts`, `level-check.ts` | several | several |
| "Your padel level was recalculated" Notification | `notification-copy.ts`, `packages/i18n/src/messages/en/notification.ts:159`, `:430` | Notifications | Notifications |

The Venue console shows no Level (no Level or rating reader under `apps/console/src`). No client computes a move before a Match: every delta shown is read from a stored ledger row.

### 2.9 Numbers checked against the real step

Run through `rateDoublesMatch` at weight 1, two equal partners, everyone confirmed at φ 100:

| Match | Pair's expected score | Win | Loss |
| --- | --- | --- | --- |
| Against a pair at the same Level | 0.50 | +0.052 | −0.052 |
| Against a pair 0.10 Level lower | 0.57 | +0.045 | −0.059 |
| Against a pair 0.60 Level lower | 0.84 | +0.017 | not run |
| Against a pair 0.70 Level lower (one band) | 0.87 | +0.014 | −0.094 |

So **the current step already makes a win over a pair one band lower worth about a quarter of an even win, and a loss to them cost nearly seven times that win.** The owner's rule sharpens something that exists; it does not introduce it.

### 2.10 Where the request and the code differ

1. **A band letter is a coarse measure of a gap.** A band is 0.70 wide, so "a whole band below" by letter can be a gap of 0.02 (4.21 against 4.19) or 1.38. The owner chose the letter (U1); section 8 shows what the edge does.
2. **The partner.** The step weighs the partner (ADR-0070); the Lower-band rule does not (U4, U7). A strong player beside a weak partner can face a pair a band below them and still be the underdog. Section 7 keeps that case visible.
3. **"Anyone B gets back to B-" and "operator can place people" pull against each other** at one point: an Operator's overrides above B- that already exist. **[Q1]**
4. **An upheld Level dispute is written as an Operator's override** (2.5). Left alone it would count as a placement and lift a ceiling. Section 10.3 separates the two.
5. **Official tournaments feed Official Rank, and ADR-0065 says the ladders never feed each other** ("Points never flow up", Temba Level is "fed only by Games that count for Temba Level"). Lifting a Level's ceiling from official play is a new link between two ladders. It keeps the rule if official results never move a Level and only lift its ceiling. ADR-0065 needs an amendment either way.
6. **A second recalculation contradicts ADR-0100** and meets the three obstacles of 2.6.
7. **"Gets back to B-" and "apply to past matches" can disagree.** A replay puts each player where their history puts them, which for a past B who lost Matches can be below B- (U10, section 9.6).
8. **Bands above B- stay in every filter.** Game Level range, Level wanted and the Level check's answers offer B, B+ and A. They keep working; after this they match only players an Operator has placed.
9. **Players above B- exist in the seed** (padel personas declared at B, B+ and A, `packages/api/scripts/seed.ts:229`, `:257`, `:299`). Production was not readable from this session.

## 3. Solution in one paragraph

On every padel Rated Match, a player who shows C+ or above and faces a pair whose average Level reads a whole band letter below their own gains a quarter as much for a win and loses one and a half times as much for a loss, whatever their own partner is (the **Lower-band rule**); a pair in the same band or above changes nothing. No padel Level rises past its **Level ceiling**, by default the top of B-, Level 4.80: a Rated Match, a Place award and a Level check are each held there, a padel declaration stops at B-, and a Level setter or a Verifier cannot set a Level above it. An Operator can: an Operator's Level override above B- is a **Placement**, which lifts that Rating's ceiling to the top of the band it set (`ratings.ceiling_band`). The same stored ceiling is what a later **Official tournament** feature will write. Once the rules are deployed, a **second Level recalculation** replays every padel Rated Match, Place award and Level override in order under them, reading any start or earlier override above the ceiling as the ceiling and keeping every Placement, and rewrites the padel ledger and Ratings to match; players whose shown Level or band changed are told once, in the app.

## 4. Glossary changes (to land in `CONTEXT.md` with the tickets)

New terms:

- **Lower-band rule**: on a padel Rated Match, a player who shows C+ or above and faces a pair whose average Level reads a whole Level band below their own gains a quarter as far for a win and loses one and a half times as far for a loss. A pair in the same band, however far apart inside it, is not below. The player's band is the one they show before the Match; their own partner plays no part. Draws, the partner and both opponents are untouched. On a loss it never multiplies with Reliability or the Prove-it rule: the largest loss factor applies, so a loss never costs more than one and a half times. What it took is kept on the rating event and named on the played Game (ADR to write). Pure in `@repo/domain/rate-doubles-match`. _Avoid_: penalty, handicap, lower-ranked (rank is reserved for Official Rank), favourite rule.
- **Level ceiling**: the Level a padel Rating cannot rise past: the top of B-, Level 4.80, unless the Rating carries its own (`ratings.ceiling_band`), which only a Placement writes today. A Rated Match, a Place award and a Level check that would pass it stop there, and the played Game says "Held at the top of B-". It never lowers a Level, and losses count in full. A padel declaration stops at B-, and a Level setter or a Verifier cannot set a Level above B-. Later an Official tournament will lift it. Football has none; OVR keeps its own 40 and 99 bounds. Pure in `@repo/domain/level-ceiling`. _Avoid_: cap, max level, level lock, PRO (that is a display rung).
- **Placement**: an Operator's Level override that sets a padel Level above B-. It lifts that Rating's Level ceiling to the top of the band it set (B to 5.50, B+ to 6.20, A to 7.00), and the override row keeps that band (`level_overrides.ceiling_band`), so a later Level recalculation keeps it. A placed player moves by Matches like anyone, under the Lower-band rule, up to their ceiling; they keep the ceiling if they fall under B-. An Operator's later override at or under B- puts the default ceiling back; nothing else changes a ceiling. Told to the player like any Level override, with no name or reason (ADR-0097). _Avoid_: promotion, unlock, PRO, official (that is the tournament).
- **Official tournament** (reserved): a tournament whose results are official: they feed Official Rank (ADR-0065) and lift a player's Level ceiling so that B and above can be reached without a Placement. A later spec designs it; today nothing creates one. Its results never move a Level. _Avoid_: Social, Friendly tournament (those are Game formats and stay friendly), ranked tournament, verified tournament.

Edited terms: **Level** (a padel Level stops at its Level ceiling), **Level band** (B, B+ and A are held only by a Placement until Official tournaments exist), **Declared band** (a padel declaration offers D to B-; one recorded above B- before that starts at the ceiling), **Level override** (a Level setter's and a Verifier's stop at B-; an Operator's above B- is a Placement; an upheld Level dispute restores at most to the Rating's ceiling), **Level dispute** (the restore is held at the ceiling and is never a Placement), **Operator** (may place a player above B-), **Place award** (rated under the Lower-band rule and held at the Level ceiling), **Level check** (held at the Level ceiling), **Prove-it rule** and **Reliability** (the largest of three loss factors applies), **Level recalculation** (run a second time under the Lower-band rule and the Level ceiling; it lowers a Level that an override other than a Placement set above the ceiling), **Rating history** (a Match line may say what the Lower-band rule or the ceiling did), **Official Rank** (official tournaments also lift a Level ceiling).

## 5. Decisions

### 5.1 Answered by the owner (2026-11-30)

First round:

| # | The owner's words | How it is read | Does it fit the code? |
| --- | --- | --- | --- |
| U1 | "Lower ranking: a whole level example B- and C+" | A pair is "lower" when it reads a whole band letter below the player. A pair inside the player's own band is not lower. | Yes. Nothing rates by band today, so the comparison is new (DD2). The edge between two bands now matters a great deal (section 8, R1). |
| U2 | "The B- rule: gains points until almost B then gets no points (loses points only)" | The cap is the top of the B- band: a B- gains until just short of B, then wins add nothing and losses still count. | Yes, with one precision the code forces: "almost B" is **Level 4.80**. From 4.85 a Game Level range already reads the player as B (2.1), so a cap of 4.89 would show B- and be refused by "up to B-" Games. See DD4. |
| U3 | "At the the top: Anyone B gets back to B-" | No player keeps a Level above B- that they declared, earned in Games, or were set to by a Level setter or a Verifier. | Yes, but it reverses something ADR-0100 protected: the recalculation never changed the Level an override set. Whether it covers an Operator's own earlier overrides is **[Q1]**. |
| U4 | "Average rating of the team" | In doubles, the opposing pair's level is the average of its two players. | Yes: `compositeOpponent` already takes the mean μ (2.3). |
| U5 | "We want to also apply to past matches and adjust players rating based on it" | Every padel Level is recalculated from its history under the new rules. | Possible, by running the existing replay engine under a new rule set. It contradicts ADR-0100's "not run again" and meets the three obstacles of 2.6; section 9 says what each needs. |

Second round:

| # | The owner's words | How it is read | Does it fit the code? |
| --- | --- | --- | --- |
| U6 | "wins counts as 0.25, loses counts as 1.5. and same for B-" | Against a pair a band below, a win counts ×0.25 and a loss ×1.5, for every band from C+ up. A B- under the ceiling gains at ×0.25 from such a win: not zero, not ×0.5. Neither factor grows with the gap. | Yes. 1.5 is exactly ADR-0099's limit and joins its "larger applies" rule; nothing else touches a win today, so 0.25 has nothing to combine with (section 6.1). |
| U7 | "Penalty not off" | No partner guard. The rule applies whenever the opposing pair averages a band below the player, whatever the player's own partner is. | Yes. The consequence is in section 7: a B- beside a D+ partner who beats two C+ players gains +0.023 instead of +0.094. |
| U8 | "operator can place people" | The Operator's Level override stays open above B- and places a player there. Declarations stop at B-; a Level setter's and a Verifier's overrides stop at 4.8. | Yes, with three things to build: something stored so the next Match and the next recalculation do not pull the player back (section 10), a way to tell a placement from an upheld Level dispute, which uses the same door (2.5), and a rule for overrides that already exist (**[Q1]**). |
| U9 | "other all recommended": where a player brought back from B lands | Wherever the replay of their history puts them, with any declaration above B-, and any override above the ceiling that is not a Placement, read as the ceiling, 4.80. | Yes. A past B with a losing history can land below B- (9.6). |
| U10 | Place awards and Level checks | A Place award follows both rules: it is rated as wins against the field through the same step, so the field's average is "the other pair". A Level check is only held at the ceiling. | Yes. |
| U11 | Provisional players | Covered, by the band shown. | Yes. Cost: a Provisional C+ at φ 250 who loses to a pair a band below moves −0.74 Level instead of −0.50. |
| U12 | Draws | Untouched. | Yes, as Reliability and the Prove-it rule leave them. |
| U13 | Football | Padel only. | Yes. |
| U14 | Rating history | Rewritten in place by the recalculation; old numbers stay only in the run's backup. | Yes, it is what the engine does. |
| U15 | What players are told | One `level_recalculated` Notification, in the app only, to each account holder whose two-decimal Level or band letter changes. No email, existing copy. | Yes, the type, the copy and the already-emailed write exist. |

### 5.2 Open

| Tag | Question | Recommendation | Why |
| --- | --- | --- | --- |
| **[Q1]** | **An Operator's Level overrides above B- that already exist when the recalculation runs.** The owner said "Anyone B gets back to B-" and later "operator can place people". (a) The recalculation brings them down like every other override, and the Operator places afresh whoever should be above B-. (b) Every earlier override above B- made by an Operator counts as a Placement and is kept. | (a) | Those overrides were routine corrections made when anyone could reach B by playing; none was a decision to hold a player above everyone else. Under (a) "anyone" keeps its plain meaning and a Placement is always a deliberate act made under the new rule. Either way the dry-run report lists every affected player, with who set the Level, when, the Level set and where they would land (9.2). And because a Placement made with the new door before the apply is kept by it, the Operator can read that list, place the players who should stay up, and then apply. (b) is one replay rule: an `operator` row above the ceiling is read as a Placement. |

Deferred to the Official tournament spec: what exactly lifts a ceiling there (taking part or a result; to B only or band by band). The seam in section 10 fits either.

Also for the owner: the Arabic copy of the new keys (section 14), and the dry-run report before anything is applied (section 9.5).

### 5.3 Defaults taken, in force unless the owner says otherwise

| Tag | Default | Why, from the code |
| --- | --- | --- |
| **[D1]** | The rule covers every padel Rated Match: Verified Group Games, Socials, Public Games and Challenge Games. | The Prove-it rule's coverage (ADR-0099). The Game's weight still halves the whole move at 0.5. |
| **[D2]** | A win held at the ceiling still narrows φ. | The step's φ and σ are kept; only μ is held. A Level check that agrees already narrows φ without moving μ. |
| **[D3]** | The recalculation uses today's formula for every Match and keeps who is confirmed, Reliability and every football Rating, as the first one did. | ADR-0100. It adds and removes no Rated Match. |
| **[D4]** | The recalculation runs after the rule tickets are deployed. Matches rated between the deploy and the run are recomputed to the same values. | The engine writes only rows whose values differ. |
| **[D5]** | Taking back a Place award or a Level check never re-applies the ceiling. | `withoutMuMove` subtracts a move, so a Level only goes down. |
| **[D6]** | A placed player's ceiling is the top of the band the Operator set, not the exact Level set and not "no ceiling". | The same rule as the default: a ceiling is the top of a band (DD4). Reaching the next band takes another Placement. |
| **[D7]** | A placed player who falls under B- keeps their ceiling. | The ceiling is a stored fact only an Operator changes; nothing that plays out in Matches removes it, so the replay stays a plain walk of the ledger. An Operator who wants the lift gone sets the Level at or under B-. |
| **[D8]** | A Level setter and a Verifier stop at 4.8 on a placed player too, and never change a ceiling. | "Level setter and Verifier overrides still stop at 4.8". One bound per door is simpler than a bound per player. |

### 5.4 Design decisions

- **DD1.** Both rules enter `rateDoublesMatch` as **opt-in inputs on `DoublesPlayerInput`**, as `proveIt` did: `lowerBand?: boolean` and `ceilingMu?: number | null`. Left out, the step is today's. The replay's existing rule sets pass neither, so their results and tests do not move; the new rule set passes both.
- **DD2.** "A whole band below" compares two letters. The pair's letter is the display band of its mean Level (`displayLabelFromStoredBand(bandFromLevel(levelFromMu(mean μ)))`, as a Guest player's is read). The player's letter is the one they show, or the letter their own Level falls in when hysteresis is still showing them the band above. Without that second clause a player at 4.15 still showing B- would be "a band above" a pair averaging 4.18.
- **DD3.** Who is covered is read from the band the player shows before the Match (`level_band`, with hysteresis), so the played Game's line names the letter they saw.
- **DD4.** The ceiling of a band is the highest Level every reader calls that band: `LEVEL_BAND_MAX_TENTHS[band] / 10`, which is **4.80** for B-, 5.50 for B, 6.20 for B+ and 7.00 for A. At 4.80 the Level card, a Game Level range, Level wanted and Team Level all say B-. Settled from the code; the alternative is 4.89 plus a change to how ranges compare.
- **DD5.** The ceiling is `min(earned μ, max(μ before, ceiling μ))`. It never lowers a Level. Lowering is the recalculation's job.
- **DD6.** Order inside `ratePlayer`: Glicko-2 step, weight blend, then the win or loss factor, then the ceiling. The ceiling is last so "Held at the top of B-" is exactly what the bound kept out.
- **DD7.** Loss parts are attributed in the order they were introduced: `reliability_part` first, then `prove_it_part` for what the Prove-it rule adds beyond it, then a new `lower_band_part` for what the Lower-band rule adds beyond the larger of those two. On a win `lower_band_part` is the gain the rule removed. It is always zero or below.
- **DD8.** What the ceiling kept out is stored as `ceiling_part` (zero or below) on `rating_events`, `king_place_awards` and `level_check_results`, so each surface can say "held" without guessing from the numbers and the recalculation can be checked row by row.
- **DD9.** The stored band needs no clamp. A ceiling sits 0.20 under the Level at which hysteresis would promote to the next band (4.80 against 5.00).
- **DD10.** **A ceiling is stored twice, as a Level is**: on the Rating as it stands now (`ratings.ceiling_band`), which every writer already holds locked, and on the override that set it (`level_overrides.ceiling_band`), which the replay walks in order. Null on both means the default.
- **DD11.** A new pure module `@repo/domain/level-ceiling` holds the ceiling of a band and the hold. It has client callers (the Level card) and several server callers, which is the bar for `@repo/domain`.
- **DD12.** No new procedure and no new Notification type. Existing procedures gain fields.
- **DD13.** The recalculation is the existing command under a third rule set, not a migration. Migrations only add columns.

## 6. Rules and constants

In `packages/domain/src/level-ceiling.ts` (new) and `rate-doubles-match.ts`:

| Constant | Value | Meaning |
| --- | --- | --- |
| `LOWER_BAND_FROM_BAND` | `C1` (C+) | The rule starts here, and is the same for every band above (U6). |
| `LOWER_BAND_WIN_FACTOR` | 0.25 | A win over a pair a band below (U6). |
| `LOWER_BAND_LOSS_FACTOR` | 1.5 | A loss to one (U6). |
| `PADEL_LEVEL_CEILING_BAND` | `B3` (B-) | The default ceiling: Level 4.80, μ 2400. |

The step for one player, with `step` the weight-blended Glicko-2 μ move:

1. `covered = input.lowerBand && band shown ≥ C+ && the opposing pair's letter < the player's letter (DD2)`. The player's partner and the expected score play no part (U7).
2. **Win** when covered: `lowerBandPart = (0.25 − 1) × step`.
3. **Loss**: `factor = max(reliabilityLossFactor, proveItFactor, covered ? 1.5 : 1)`.
4. **Draw**: no factor (U12).
5. `earned = μ before + step + parts`. `after = min(earned, max(μ before, ceilingMu))`, and `ceilingPart = after − earned`.
6. φ, σ and the band's hysteresis are unchanged.

Callers that pass `lowerBand: true` and the Rating's ceiling: `applyTembaRatedMatch` for the four players, `rateKingPlaces` for a placed pair (U10), and the replay's new rule set. `levelCheckStep` takes the ceiling only. Each player is rated from their own inputs, so one player's rule never changes another's move.

### 6.1 How the factors combine, checked against ADR-0099

- **The loss factor.** ADR-0099: "The larger of the two loss factors applies, so a loss costs at most 1.5 times". The Lower-band loss factor is 1.5, the same ceiling as Reliability's maximum and the Prove-it rule's value. It joins the `max`, so **a loss still never costs more than one and a half times**, whatever combination applies. Nothing in ADR-0099 is contradicted; it is amended only to say "the largest of three".
- **Two rules on one loss.** The Lower-band rule is by letter and the Prove-it rule by expected score, so both can cover the same loss (a C+ at 3.55 who loses to a pair at 3.45: expected 0.57, a band below). The loss counts 1.5 once. The Prove-it rule keeps the extra in `prove_it_part` (DD7), `lower_band_part` stays null, and the played Game shows the Prove-it line only.
- **The win factor.** Nothing else in padel multiplies a win: Reliability and the Prove-it rule act only on a loss (2.2), and a Performance rating never moves a padel Level. So ×0.25 is the only win factor, and "larger, never the product" has nothing to arbitrate today. If a second rule ever cuts a win, the smaller factor should apply, never the product, mirroring ADR-0099; the ADR will say so.
- **What a win factor does multiply with**, because these are not rules but the step itself:
  - the Game's weight: a covered win on a weight 0.5 Game moves an eighth of an uncovered Club win of the same expectation;
  - the player's φ: a Provisional player's covered win is still ×0.25 of their larger step;
  - a Place award's share of a win: fourth place is a quarter of a win, and covered, a quarter of that.
- **Then the ceiling**, last. A covered win near the ceiling is first quartered, then held.

## 7. Worked examples

From the prototype, through the real `rateDoublesMatch`, weight 1, two equal partners, everyone confirmed at φ 100. Moves are in Level. "Now" is today's step.

| Match | Gap | Now | New | What changed |
| --- | --- | --- | --- | --- |
| C pair (3.15) beats a C- pair (2.45) | 0.70 | +0.014 | +0.014 | Below C+: untouched |
| **C+ pair (3.85) beats a C pair (3.15)** | 0.70 | +0.014 | **+0.003** | Win counted a quarter |
| **C+ pair (3.85) loses to a C pair (3.15)** | 0.70 | −0.094 | **−0.140** | Loss counted 1.5 times |
| C+ pair beats or loses to a C+ pair (3.85) | 0 | ±0.052 | ±0.052 | Same band: untouched |
| C+ pair (4.15) beats a C+ pair (3.55) | 0.60 | +0.017 | +0.017 | Same band, though far apart |
| C+ pair (3.55) beats a C pair (3.45) | 0.10 | +0.045 | **+0.011** | A band below, though nearly level |
| C+ pair (3.55) loses to a C pair (3.45) | 0.10 | −0.059 | **−0.088** | Loss counted 1.5 times |
| **B- pair (4.55) beats a C+ pair (3.85)** | 0.70 | +0.014 | **+0.003** | Win counted a quarter, as for C+ |
| **B- pair (4.55) loses to a C+ pair (3.85)** | 0.70 | −0.094 | **−0.140** | Loss counted 1.5 times |
| B- pair (4.25) beats a C+ pair (4.15) | 0.10 | +0.045 | **+0.011** | A band below, though nearly level |
| B- pair (4.25) loses to a C+ pair (4.15) | 0.10 | −0.059 | −0.088 | Loss counted 1.5 times |
| **B- pair (4.55) beats a B- pair (4.55)** | 0 | +0.052 | **+0.052** | Same band: untouched |
| B- pair (4.55) loses to a B- pair (4.55) | 0 | −0.052 | −0.052 | Untouched |
| B- pair at 4.76 beats a B- pair (4.55) | 0.21 | +0.037 | +0.037 | Reaches 4.80 on the face |
| **B- pair at the ceiling (4.80) beats a B- pair (4.60)** | 0.20 | +0.038 | **0.000** | Held at the top of B- (−0.038) |
| B- pair at the ceiling loses to a B- pair (4.60) | 0.20 | −0.066 | −0.066 | The ceiling never softens a loss |
| B- pair at the ceiling loses to a C+ pair (3.85) | 0.95 | −0.101 | −0.152 | Loss counted 1.5 times |

**A covered win is close to invisible.** +0.003 is under the two-decimal face, so a settled C+ or B- who beats a pair one band below usually sees +0.00. The loss to the same pair is −0.14.

**A player at the ceiling who keeps winning stays at 4.80, B-.** Every win reads "Held at the top of B-", φ keeps narrowing, and the Level card says B comes with official tournaments. Every loss still counts in full, so in practice they sit just under 4.80.

**The partner (no guard, U7).** The rule looks only at the opposing pair's average against the player's own band.

| Match, the B- player's move | Pair's expected score | Now | New |
| --- | --- | --- | --- |
| B- (4.55) + D+ (1.75) beat two C+ players (3.85) | 0.13 | +0.094 | **+0.023** |
| B- (4.55) + D+ (1.75) lose to them | 0.13 | −0.014 | −0.021 |
| B- (4.55) + C (3.15) beat two C+ players (3.85), an even Match | 0.50 | +0.052 | **+0.013** |
| B- (4.55) + C (3.15) lose to them | 0.50 | −0.052 | **−0.077** |

A B- who usually plays beside a weaker partner against C+ pairs is in the last two rows every time: an even Match that pays +0.013 or costs −0.077. The partner's own move is untouched when the partner shows a band no higher than the other pair's.

**A player an Operator placed at B** (5.25, ceiling 5.50):

| Match | Now | New | What changed |
| --- | --- | --- | --- |
| Beats a B- pair (4.70) | +0.019 | +0.005 | B- is a band below a B |
| Loses to a B- pair (4.70) | −0.087 | −0.130 | Loss counted 1.5 times |
| Beats another placed B pair (5.25) | +0.052 | +0.052 | Same band |
| At 5.48, beats another placed B pair | +0.036 | +0.020 | Held at the top of B (−0.016) |
| Fallen to 4.60, showing B-, beats a B- pair (4.60) | +0.052 | +0.052 | Same band now |
| Back at 4.85, beats a B- pair (4.60) | +0.035 | +0.035 | Passes 4.80: the lifted ceiling is kept |

At weight 0.5 every number halves: a C+ pair beating a C pair moves +0.002, and losing −0.070.

A Provisional player moves much further. A C+ pair at φ 250 that loses to a confirmed C pair moves **−0.743** instead of −0.495, more than a whole band (U11); the same pair winning moves +0.018 instead of +0.073.

## 8. How the rules fit together, and what they add up to

**The B- rule is the ceiling; below it a B- is a C+ with a higher letter.** Read together for a B- player:

- Beat a pair a band below (C+ or lower): a quarter of the gain.
- Beat a B- pair, or anyone above: the full gain. Above 4.80 nothing more is kept.
- Lose to a pair a band below: one and a half times.
- Lose to anyone else: the normal loss.

At the ceiling a player can only hold or fall.

**What the Lower-band rule does over many Matches** (prototype: 2,000 runs, a correctly rated pair of equal players):

| True Level | Who they play | Today, after 60 | New, after 20 | New, after 60 |
| --- | --- | --- | --- | --- |
| 3.60 (C+) | only pairs at 3.40 (C) | 3.61 | 3.48 | **3.49**, and 42% of them show C |
| 3.85 (C+) | only C pairs (3.15) | 3.88 | 3.67 | **3.55** |
| 3.85 (C+) | half C pairs, half C+ pairs | 3.86 | 3.78 | 3.73 |
| 3.85 (C+) | only C+ pairs | 3.85 | 3.86 | 3.85 |
| 4.55 (B-) | only C+ pairs (3.85) | 4.58 | 4.37 | **4.25** |
| 4.55 (B-) | half C+ pairs, half B- pairs | 4.56 | 4.48 | 4.43 |
| 4.55 (B-) | only B- pairs | 4.55 | 4.55 | 4.55 |
| 5.25 | starts at the ceiling, plays pairs at 4.70 | 5.20 | 4.79 | 4.79 |
| 5.25, placed at B | only B- pairs (4.70) | 5.28 | 5.03 | **4.93** |
| 5.25, placed at B | only placed B pairs (5.25) | 5.25 | 5.25 | 5.25 |

Against ×0.5, which the earlier draft assumed, ×0.25 pulls the same players further and sooner: the true 3.85 who plays only C pairs ends at 3.55 instead of 3.62, and the true 4.55 who plays only C+ pairs at 4.25 instead of 4.32. The true 3.60 is unchanged at 3.49, because **the floor of the pull is the bottom edge of the player's own band** (3.50 for C+, 4.20 for B-), where the other pair stops being "a band below". ×0.25 does not move that floor; it gets players there faster.

Three things follow, stated so they are chosen knowingly:

1. **A player from C+ up who mostly plays the band below ends at the bottom of their band**, whatever their real strength. A player who plays inside their own band is untouched.
2. **The edge decides more than the gap.** 3.55 against 3.45 is covered and 4.15 against 3.55 is not. A player just above an edge feels the rule against nearly everyone they play.
3. **A Placement erodes without peers.** Nearly everyone else is B- or lower, so a placed B meets "a band below" in almost every Match. Playing only B- pairs, a correctly placed 5.25 is at 4.93 after 60 Matches, the bottom of B. A Placement holds its Level only where enough placed players play each other.

## 9. The second Level recalculation

### 9.1 What it is

The existing command and engine (2.6), run once more under a third rule set, `"lower-band-ceiling"`: the Declared band rules (ADR-0098, ADR-0099) plus the Lower-band rule and the Level ceiling on every Match and Place award. It is a one-off script run by a developer against production, **not a migration**. Migrations in this change only add columns (section 11).

### 9.2 What the engine has to learn

1. **The rule set.** `PadelReplayRules` gains `"lower-band-ceiling"`; under it `seatInputs` and `placeKingGame` pass `lowerBand: true` and the replayed Rating's ceiling. The two existing rule sets are untouched and keep their tests.
2. **A start above the ceiling.** A player whose Declared band is B, B+ or A starts at the ceiling, μ 2400, with the φ their Declared band sets (U9). `declared_band` itself is never rewritten. Reported under a new rule name, `start-above-ceiling`.
3. **A Level override, by what it is.**
   - **A Placement** (`operator`, `ceiling_band` set on the row): kept exactly, and from that point the replayed Rating carries that ceiling.
   - **An Operator's override with no `ceiling_band`**: sets the replayed ceiling back to the default, as it does live (10.2).
   - **Any override above the replayed Rating's ceiling that is not a Placement**: replayed as an override to the ceiling, and the apply writes the lowered `mu_after` on the `level_overrides` row. This is the one place the second run does what the first refused to: it changes the Level an override set (U3). Reported as `override-above-ceiling`. **[Q1]** decides whether an Operator's earlier rows fall here (recommended) or are read as Placements.
   - **Any other override**: kept exactly, as before.
4. **The report lists the players of `override-above-ceiling`**: name, who set the Level by door (`set_by_role`), when, the Level set, the Level today and the Level after the run. It is the Operator's list of whom to place afresh. A Placement made with the new door before the apply is kept by it, so the list can be worked through first.
5. **The new columns.** The apply writes `lower_band_part` and `ceiling_part` beside the before and after values it already writes. It does not write `ratings.ceiling_band`: the replay derives it from the Placements and reports any Rating whose stored ceiling differs (`ceiling-mismatch`), which should be none.
6. **Level checks, if any exist.** Today every command refuses once a `level_check_results` row exists. Run this on production first:

   ```sql
   select count(*) from level_check_results;
   ```

   - **Zero**: nothing to build. The Level check stays off until the run is done, as the runbook already requires.
   - **More than zero**: the engine gains a fourth unit kind that replays a settled Level check in its place in the time line. The verdict is kept as stored (`verdict_level_hundredths`, `ballots_counted`, `weight`); the step is recomputed with `levelCheckStep` on the replayed Rating and held at its ceiling; `agreed` is read again against the band the replayed Rating shows. The row stores the verdict's Level and not its bands, so a verdict split across two bands has them read back from the Match's stored answers (`level_check_ballots`). `level_check_results` joins `RatingReplayTable`, the loader, the backup and the restore's checks. This is ticket LC-9 and it blocks the apply.

### 9.3 What is rewritten, and what is kept

Rewritten, only where the value differs: each padel Rating's μ, φ, σ, `level_band` and `last_rated_at`; the before and after of every padel `rating_events` and `king_place_awards` row, with their parts; the before-values and the φ and σ after of every padel `level_overrides` row, as today, and now also the `mu_after` of one above the ceiling that is not a Placement; `level_check_results` under LC-9.

Kept: which Matches counted, who won, every Game, Match, Set and Standing, who is confirmed, Reliability and each event's stored Reliability loss factor, `declared_band`, every football Rating and Group Tier, every Placement, every ceiling, and every other Level override at or under the ceiling **[D3]**.

**Rating history is rewritten, not appended (U14)**: every past Match line shows the recalculated move and, where a rule applied, its line. There is no "recalculated" line.

### 9.4 Everything that reads those values

- Follows by itself, because it reads the ledger or the Rating: Rating history, the played Game's rating impact, the Home trend, the profile chart, Group tables, Team Level, a Challenge's Level wanted, and closed Seasons' By level and Most improved tables (derived on every read, ADR-0100).
- **Upcoming Games.** A player already seated on a Game whose Level range they no longer fit keeps the seat; the dry-run report lists them (`loadUpcomingLevelRangeSeats` exists).
- **Games that ask for B or above.** After the run only placed players pass a Game Level range or a Level wanted whose minimum is B. The report gains a list of upcoming Games and open Challenges with such a minimum, for the owner to see before applying.
- **Level disputes.** A dispute open on an override the run lowers is listed in the report; upholding it afterwards restores at most to the ceiling (10.3).
- Not changed: Notification emails, shared Result cards and Standing images already sent.

### 9.5 Safety and order

- The apply is unchanged in shape: one transaction, `LOCK TABLE ratings IN EXCLUSIVE MODE`, a backup of every changed row under a new `rating_replay_runs` row whose `rules` is `"lower-band-ceiling"`, and a refusal if the run would change who is confirmed or leaves rows it cannot recompute.
- `--restore <run id>` works as today, until the next padel Rated Match, Level override or Place award.
- **Order on production** (a human step, written as a runbook checklist):
  1. Deploy the rule tickets and the door tickets (LC-1 to LC-6). From here an Operator's override above B- is a Placement and is marked.
  2. Run the counts (section 15).
  3. Dry run with `--report`. **The owner reads the report**: how many players change band, how many lose B or above, the largest moves, the `start-above-ceiling` and `override-above-ceiling` lists, and the Games of 9.4.
  4. **The Operator places** whoever on the `override-above-ceiling` list should stay above B-, with the new door. Dry run again; those players have left the list.
  5. Database backup, then `--apply` at a quiet hour. Note the run id.
  6. Dry run again: it reports no difference.
- **The first recalculation.** If it was never applied in production, this run also applies the Declared band rules to old Matches, because the new rule set includes them. The report's existing baseline comparison shows whether the stored ledger already matches the `"declared-band"` rules; the report prints that check first.

### 9.6 Where a player above B- lands

From the prototype, a simplified history (equal partners, confirmed opposing pairs):

| Player | Stored today | Replayed |
| --- | --- | --- |
| Declared B, then W 4.55, W 4.55, L 4.55, W 5.25, L 3.85 | 5.25 > 5.32 > 5.38 > 4.97 > 5.21 > **4.88, B** | 4.80 > 4.80 > 4.80 > 4.60 > 4.80 > **4.43, B-** |
| Declared A, never played | **6.65, A** | **4.80, B-** |
| Set to B+ (5.95) by an override that is not a Placement, then three wins over pairs at 4.70 | 5.97, B+ | **4.80, B-** |
| The same player, placed at 5.95 by an Operator with the new door before the apply | 5.97, B+ | 5.95 > 5.95 > 5.95 > **5.96, B+** (three covered wins at a quarter) |

The first row lands at 4.43, well inside B-, because the last loss was to a pair a band below and counted one and a half times. A history with more such losses lands in C+.

### 9.7 Telling players

In the apply's transaction, each account holder whose padel Level changes on its two-decimal face, or whose band letter changes, gets one `level_recalculated` Notification that opens Ratings, written as already emailed, under a dedupe key per run (U15). A player told by the first run is told again by this one. Unclaimed and Guest players get none.

### 9.8 Size

Not knowable from the Workspace. The dry run prints its load and compute time, which is the lower bound for how long rating writes wait behind the lock. The first run's runbook step ("if the dry run's timing was more than a few seconds, pause the API's Job queue and rating doors first") stands.

## 10. The ceiling a Rating carries: Placement now, Official tournaments later

### 10.1 What is stored

- `ratings.ceiling_band`, nullable: the highest band this Rating may hold. Null is the default, B-. Every writer of a Rating already holds the row locked and passes `padelCeilingMu(row.ceilingBand)` into the step. No writer knows why a ceiling is what it is.
- `level_overrides.ceiling_band`, nullable: on an Operator's override, the ceiling it left on the Rating. This is what lets a recalculation walk Placements in order and tell them from every override made before this shipped (DD10).

The per-Rating ceiling was dropped in the last revision, when "Anyone B gets back to B-" left nobody who needed one. U8 brings it back: without it the first Match after a Placement would hold the player at 4.80 from above (they could fall and never rise), and the next recalculation would read the override as the ceiling and pull them down.

### 10.2 How a Placement works

- **Who.** Only an Operator, through `ratings.setLevelAsOperator`.
- **What it writes.** The Level, as any override does, plus the ceiling: the band of the Level set when that is above 4.80 (a Placement), null otherwise. **Every Operator override sets the ceiling**, so an Operator's override at or under B- on a placed player puts the default back. That is the undo; there is no other.
- **How a placed player then moves.**
  - By Matches, Place awards and Level checks, like anyone, under the Lower-band rule: a B is a band above every B- pair.
  - **Up to the top of the band placed** (5.50 for B, 6.20 for B+, 7.00 for A), where they are held. Reaching the next band takes another Placement **[D6]**.
  - **Down without limit.** If they fall under 4.80 they show B- and **keep the lifted ceiling**, so they can climb back into the band they were placed in **[D7]**.
- **What a Level setter or a Verifier can do to a placed player.** Set a Level up to 4.8, never higher, and never change the ceiling **[D8]**.
- **What the player is told.** The existing `level_set` Notification, "Level adjusted based on your performance", with no name or reason (ADR-0097). Their Level card stops saying B comes with official tournaments and says it of the band above theirs.

### 10.3 An upheld Level dispute is not a Placement

`decideLevelDispute` writes its restore through `applyLevelOverride` as `operator` (2.5). `applyLevelOverride` gains one argument that says whether the call may set a ceiling; the dispute passes no. Its restore is held at the ceiling the Rating has at that moment and leaves the ceiling alone. If the disputed override was the one that removed a Placement, the Operator who upholds it places the player again.

### 10.4 Official tournaments

- **Later.** The Official tournament feature writes `ratings.ceiling_band` through its own door and its own ledger, and decides what earns it. The recalculation engine then reads those lifts beside Placements.
- **Rule for the ADR.** An official result never moves a Level. It lifts a ceiling; Games then move the Level as always. This keeps ADR-0065's "points never flow up" and "a Level never moves a Rank" true.
- **Not built now.** No tournament entity, no "official" flag on a Game, no Official Rank points.

## 11. Schema

Generated migrations, numbered at generation time (the next is `0141`). No existing migration is edited, and none of these rewrites a Rating.

- `ratings.ceiling_band rating_level_band NULL`. No default, no index.
- `level_overrides.ceiling_band rating_level_band NULL`.
- `rating_events.lower_band_part double precision NULL`: μ points, zero or below, null when the rule changed nothing.
- `rating_events.ceiling_part double precision NULL`, and the same column on `king_place_awards` and `level_check_results`: μ points the ceiling kept out, zero or below, null when it kept nothing.

No new table. `rating_replay_runs.rules` is text and takes the new rule set's name as it is. `RatingReplayTable` (a TypeScript type over a text column) gains `"level_check_results"` only under LC-9.

## 12. API (all additive, one procedure per file)

No procedure is added or renamed. No input changes shape.

| Procedure or module | Change |
| --- | --- |
| `ratings/apply-rated-match.ts` (shared: two completion doors) | Passes `lowerBand: true` and the Rating's ceiling to the step; writes `lower_band_part` and `ceiling_part`. |
| `ratings/apply-king-place-awards.ts` (shared) | Passes both; writes `ceiling_part`. |
| `ratings/level-check.ts` (shared) | Holds the step at the Rating's ceiling; writes `ceiling_part`. |
| `ratings/apply-level-override.ts` (shared: four doors) | On padel: a `level_setter` or `verifier` Level above 4.8 is refused with a localized `BAD_REQUEST`; an `operator` call that may set a ceiling writes `ceiling_band` on the Rating and on the override row (10.2); one that may not (the dispute) is held at the Rating's ceiling (10.3). |
| `routers/ratings/setLevelAsOperator.ts` | Its input keeps 0.0 to 7.0. The result gains the ceiling band it left. |
| `routers/ratings/decideLevelDispute.ts` | Passes that its restore is not a Placement. |
| `routers/ratings/selfDeclare.ts` | `selfDeclareRating` refuses a padel choice above B- with a localized `BAD_REQUEST`. The input enum is unchanged. |
| `routers/games/byId.ts` | `ratingImpact` gains `lowerBand: { part, outcome: "won" \| "lost" } \| null` and `heldAt: LevelBand \| null`, beside `proveIt`. |
| `routers/ratings/me.ts`, `routers/users/myProfile.ts`, `routers/users/playerProfile.ts` | The padel rating gains `ceilingBand` (the Rating's own, or the default) and `atCeiling`. |
| `routers/ratings/listForOperator.ts` | Each padel row gains `ceilingBand`, so the Operator levels page shows who is placed. |
| `routers/ratings/history.ts`, `ratings/rating-history-entries.ts` | A Level line gains `lowerBandPart` and `ceilingPart`. |
| `routers/games/performanceRatingResult.ts` | The Level check result gains `ceilingPart`. |
| `ratings/padel-replay*.ts`, `scripts/replay-padel-ratings.ts` | Section 9. |

`@repo/api` stays host-neutral; nothing here touches `apps/api`.

## 13. Clients

Web and Mobile; the Venue console is unchanged. Each App renders what the domain view returns, so most of the change is in `@repo/domain`.

- **Played Game** (`ratingImpactView`): one more line under the move, like the Prove-it line. Three cases: a win over a pair a band below, a loss to one, held at the ceiling.
- **Temba Level card, You hero, Player profile** (`ratingsLevelView`, `homeLevelView`, `profileLevelView`, `playerLevelCardView`, `player-profile-page`): a player in their ceiling band never reads "Next band" as a promise or "% of the way to" it; they read that the next band comes with official tournaments. The ring fills to the ceiling (4.20 to 4.80 for B-), not to the band's printed edge, and is full at the ceiling. `distanceToNextRung` is not shown in the ceiling band. A placed player under their band (ceiling B, showing B-) reads as any player below their ceiling does: "Next band B". Bands below B- read as today.
- **Rating history** (`ratingHistoryLine`): a Match, Place award or Level check line that was held says so; a Match line the Lower-band rule touched says so.
- **Level check result** (`levelCheckResultView`): "Players placed you at B" with a move of 0.00 adds the held line.
- **Declaration**: padel onboarding on both Apps, the web declare dialog and the three add-by-phone pickers offer D to B- (`padelLevelChoices`, `level-choice-grid.tsx`, `add-player-by-phone.ts`, `add-player-from-group.ts`). Football self-placement is unchanged.
- **Level override slider** (`level-slider.ts`): on padel a Level setter's and a Verifier's stops at 4.8. An Operator's keeps 7.0; above 4.8 its readout says the player is placed in that band and may rise to its top. The Operator levels page (web) marks placed players.
- **Notification**: the existing `level_recalculated` and `level_set` rows and copy.
- **Unchanged**: Game Level range, Level wanted and Level check answer pickers keep all nine bands (2.10, item 8).

Mobile follows the locked design system: no new colour or primitive. If the next band is drawn at all it is a `Hatch`, the system's "not yet"; the copy carries the rest.

## 14. i18n

New keys in both `packages/i18n/src/messages/en/` and `ar/`, in the catalog files the features already own. English drafts; the Arabic is written with the ticket and confirmed by the owner.

| File | Key | English |
| --- | --- | --- |
| `rating.ts` | `lowerBand.win(band)` | "The other pair was a level below {band}, so this win counted a quarter." |
| `rating.ts` | `lowerBand.loss(band)` | "The other pair was a level below {band}, so this loss counted one and a half times." |
| `rating.ts` | `ceiling.held(band)` | "Held at the top of {band}." |
| `rating.ts` | `ceiling.next(band)` | "{band} comes with official tournaments." |
| `rating.ts` | `screen.level.ceilingReached(band)` | "Top of {band}" |
| `profile.ts` | `level.ceilingCaption(band, next)` | "Top of {band}. {next} comes with official tournaments." |
| `level.ts` | `errors.declareAboveCeiling(band)` | "Pick {band} or below. Higher levels come with official tournaments." |
| `level.ts` | `errors.aboveCeiling(level)` | "Set a level of {level} or below. Only Temba can place a player higher." |
| `level.ts` | `slider.placement(band, top)` | "Places this player in {band}. They can rise to {top} and no further." |
| the catalog file the Operator levels page owns | `placed(band)` | "Placed in {band}" |

The existing "Coming with official tournaments" (`rating.ts:96`) stays the Official Rank slot's line. The `level_recalculated` and `level_set` copy is unchanged. `onboarding.padelLevel.competitor`, `expert` and `pro` lose their only reader in LC-5 and are removed from both catalogs there.

## 15. Rollout

1. **LC-1 to LC-6 deploy.** New Matches follow the rules at once. A player above 4.80 who is not placed stays where they are and cannot rise; no Level changes yet. From here an Operator's override above B- is a marked Placement.
2. **Counts for the owner**, run on production before the dry run:

   ```sql
   select level_band, count(*) from ratings where sport = 'padel' group by 1 order by 1;
   select count(*) from ratings where sport = 'padel' and mu > 2400;
   select set_by_role, count(*) from level_overrides where sport = 'padel' and mu_after > 2400 group by 1;
   select count(*) from level_check_results;
   ```

   The third count, by door, is the size of **[Q1]**.
3. **LC-7 to LC-9 deploy**, then the production run of 9.5, including the Operator's placing step.
4. **The Level check.** If it is off in production, it stays off until the run is done. If it is on, LC-9 is required first.

## 16. Documentation the tickets will change

`CONTEXT.md`: section 4.

`docs/adr/` (next free number is 0117; the directory has reused numbers before, so check at write time):

**ADR-0117, "From C+, a padel win over a pair a band below counts a quarter and a loss to one counts one and a half times."** Amends ADR-0070 (the padel step), ADR-0095 and ADR-0099 (the largest of three loss factors applies; a win has one factor, and a second would take the smaller, never the product). Decision, in short: section 6, steps 1 to 4, and 6.1; the opposing pair's average against the letter the player shows; the partner plays no part; the same for every band from C+; every padel Rated Match and Place award; `rating_events.lower_band_part`. Considered: the pair's expected score instead of the letter (the planner's first recommendation; no edge at a band boundary, but the owner chose the band); ×0.5 for a win (the planner's recommendation; the owner chose ×0.25); a win that gains nothing from B-; switching the rule off when the player's own pair was not expected to win (the planner's recommendation; the owner declined); a factor that scales with the gap (Glicko-2 already does). Consequences: section 8, in words, including that a covered win is usually under the two-decimal face.

**ADR-0118, "A padel Level stops at the top of B- unless an Operator places it higher."** Amends ADR-0065 (official play will lift a Level ceiling; no points flow), ADR-0098 (a padel declaration offers D to B-), ADR-0023 and ADR-0072 (a Level setter's and a Verifier's override stop at B-), ADR-0046 (an Operator's override above B- is a Placement and lifts the Rating's ceiling), ADR-0097 (an upheld dispute's restore is held at the ceiling and is never a Placement), ADR-0089 and ADR-0101 (a Place award and a Level check are held). Decision, in short: the ceiling at 4.80 and why not 4.90; held in the step, last; losses untouched; `ratings.ceiling_band` and `level_overrides.ceiling_band`; section 10.2's rules for a placed player; Official tournament reserved, lifting ceilings and never moving Levels. Considered: a ceiling on entering B-; no exception at all; a Placement with no ceiling; a Placement that is lost on falling under B-; deriving a Rating's ceiling from its overrides on every write; letting a Level setter or a Verifier place.

**ADR-0119, "Padel Levels were recalculated a second time, under the Lower-band rule and the Level ceiling."** Amends ADR-0100 ("It runs once"; "kept as they were: the Level each Level override set"). Decision, in short: section 9, with **[Q1]** as the owner settles it. Considered: new Matches only (the planner's first recommendation); setting everyone above B- to 4.80 without a replay; an appended history line; a migration that rewrites Ratings (no dry run, no backup, no report, and it would run in every environment).

`packages/api/README.md`: the runbook gains the second run, its counts and its checklist.

## 17. Testing

- **Domain, Vitest beside the source.** `rate-doubles-match.test.ts`: each row of section 7, including the two partner tables; the rule off when `lowerBand` is left out; the band edge both ways (3.55 against 3.45 covered, 4.15 against 3.55 not); the hysteresis case of DD2; the Lower-band rule with Reliability, and with the Prove-it rule, on one loss costs 1.5 times and the parts are attributed as DD7 says; a draw is untouched; the ceiling never lowers a Level; a Rating with a B ceiling rises to 5.50 and is held; φ still narrows on a held win. `level-ceiling.test.ts`: 4.80, 5.50, 6.20 and 7.00; a Level at the ceiling passes an "up to B-" range.
- **View models.** `game-rating-impact.test.ts`, `ratings-screen.test.ts`, `profile-level.test.ts`, `player-profile-level.test.ts`, `rating-history.test.ts`, `level-check.test.ts`, `level-slider.test.ts`: the new lines, the ceiling footer for a default and a placed Rating, in `en` and `ar`.
- **API, through the plain function, on PGlite.** `apply-rated-match.test.ts` and a new `lower-band-rule.test.ts` beside `prove-it-rule.test.ts`: the parts written, the wrong-score reversal restoring exactly. `apply-king-place-awards.test.ts`, `level-check.test.ts`, `setLevel.test.ts`, `setLevelAsVerifier.test.ts`, `operatorLevels.test.ts`, `decideLevelDispute.test.ts`, `selfDeclare.test.ts`.
- **Replay.** Every existing `padel-replay*.test.ts` passes unchanged, which proves the step is opt-in. New cases under the third rule set: a declared A who never played lands at 4.80; an unmarked override to 5.95 is rewritten to 4.80 and a later Match steps from there; a Placement at 5.95 is kept and later Matches use its ceiling; an Operator's later override to 4.5 puts the default ceiling back for the Matches after it; an override to 4.5 is kept; a second apply changes nothing; restore writes back an override's old `mu_after`; nobody's confirmation changes.
- Gate: `pnpm exec turbo run typecheck lint test`.

## 18. Non-goals

- Official tournaments themselves: the entity, an "official" Game, Official Rank points, who qualifies, and their own door to lift a ceiling.
- Football, OVR, Group Tier and Tier points.
- Removing B, B+, A or PRO from the band list, the enum, Game Level range, Level wanted or the Level check's answers, or changing how a range compares a Level.
- Changing Glicko-2's constants, the Game weights, idle inflation, Reliability, the Prove-it rule or the Level check's own maths.
- Recomputing Reliability, or who is confirmed.
- Removing players from Games whose Level range they no longer fit.
- A Placement by anyone but an Operator, a Placement on the Mobile App beyond what the existing Operator tools show, or a list of placed players for anyone but Operators.
- A preview of what a Match would move before it is played.
- A Notification email, or a "recalculated" line in Rating history.
- Venue console changes.

## 19. Risks

- **R1 The band edge.** With letters, 3.55 against 3.45 is "a band below" and 4.15 against 3.55 is not. A player just above an edge has most of their wins quartered and their losses multiplied; one just below the same edge is untouched. Hysteresis stops flicker, not the edge. An incentive to sit just under C+ exists, and at ×0.25 it is stronger.
- **R2 A high band becomes partly a statement about who you play.** Section 8: a correctly rated C+ or B- who mostly plays the band below ends at the bottom of their band, and a true 3.60 who plays pairs at 3.40 shows C 42% of the time. In a small community where the best players have few peers, most of the top will read lower than they play.
- **R3 A covered win is invisible.** +0.003 on a face of two decimals reads +0.00. Players will experience the rule as "wins against the band below do nothing and losses cost a lot".
- **R4 No partner guard.** A strong player who partners weaker friends against the band below loses Level in even Matches (+0.013 against −0.077), and gains a quarter for an upset. It makes carrying a weaker partner costly, the opposite of what ADR-0070 set out to reward.
- **R5 The padel pool deflates**, across the whole history: the rule takes Level from the higher band and gives none to their opponents, on top of what Reliability and the Prove-it rule already take.
- **R6 Levels change with no Match behind the change, for the second time.** Every player who was B or above and is not placed loses the letter; players whose own rules did not change move too. Mitigation: the dry-run report the owner reads first, the backup, and the Notification.
- **R7 A past B can land below B-** (9.6).
- **R8 A pile-up at 4.80.** Everyone good enough ends within a few hundredths of the ceiling, so the Level stops ordering the top players, and By level tables and Make teams see them as equal. Pairs that beat a true 5.3 held at 4.80 are rated as having beaten a 4.80. Placements order only the few an Operator placed.
- **R9 A Placement erodes without peers** (section 8, item 3), and is an Operator's judgement with no Match behind it. It is audited like any Level override; it cannot be disputed into existence, and the player can dispute an override that removes it.
- **R10 Two readings of the existing Operator overrides** until **[Q1]** is answered. Under the recommendation, a player an Operator set to B last month is lowered by the run unless placed again first.
- **R11 An override is rewritten.** Level setters and Verifiers who set a player above B- will find that Level lowered. Level disputes on such an override then describe a Level the player no longer has.
- **R12 A Provisional player's loss to a band below is very large**: −0.74 Level at φ 250.
- **R13 Stacked rules on one Match.** Reliability, the Prove-it rule, the Lower-band rule, the ceiling and a Level check can all touch one played Game. The largest loss factor applies once, each rule has its own stored part, and where two rules cover one loss only the earlier one's line shows (6.1).
- **R14 Level checks in history.** If production has settled Level checks, the engine must learn to replay them first (LC-9); that is new engine work on the path of a production rewrite.
- **R15 The first recalculation's state is unknown.** If it was never applied, this run carries two rule changes at once (9.5).
- **R16 The lock and the short life of a restore**, as for the first run (ADR-0100).
- **R17 Vocabulary.** "Lower-band rule", "Level ceiling", "Placement" and "Official tournament" are not in the glossary until section 4 lands with the first ticket of each.

## 20. Tickets

Vertical slices, published to Linear on 2026-11-30: LC-1 to LC-6 are TEM-506 to TEM-511, LC-7 is TEM-512, LC-8 is TEM-514 and LC-9 is TEM-513. Only LC-7 and LC-8 rest on the open question.

| # | Title | Rests on | Blocked by |
| --- | --- | --- | --- |
| LC-1 | From C+, a padel win over a pair a band below counts a quarter and a loss to one counts one and a half times | none | none |
| LC-2 | A padel Rated Match is held at the Rating's Level ceiling, the top of B- by default | none | LC-1 |
| LC-3 | The Level card and profiles show the ceiling instead of the way to the next band | none | LC-2 |
| LC-4 | A Place award and a Level check are held at the ceiling, and a Place award follows the Lower-band rule | none | LC-2 |
| LC-5 | A padel declaration stops at B- | none | LC-2 |
| LC-6 | A Level setter and a Verifier stop at B-, and an Operator's override above it is a Placement | none | LC-2 |
| LC-7 | A dry run reports what recalculating every padel Level under the new rules would change | Q1 | LC-4, LC-6 |
| LC-8 | The second recalculation rewrites padel Ratings, with a backup, a restore and a Notification | Q1 | LC-7; LC-9 if production has Level checks |
| LC-9 | The recalculation replays a settled Level check (only if production has any) | none | LC-7 |

The production run is a human step, written as a runbook checklist on LC-8 (9.5). LC-5 and LC-6 must be deployed before it. LC-9 is cancelled if `select count(*) from level_check_results` is zero on production and the Level check stays off until the run is done.

### LC-1. From C+, a padel win over a pair a band below counts a quarter and a loss to one counts one and a half times

**What to build.** The Lower-band rule (section 6, steps 1 to 4, 6.1, DD2, DD3, DD7) as an opt-in input of `rateDoublesMatch`; `applyTembaRatedMatch` passes it for the four players; `rating_events.lower_band_part`; `games.byId` returns `ratingImpact.lowerBand`; the played Game line on Web and Mobile through `ratingImpactView`; the Rating history Match line; ADR-0117; the **Lower-band rule** glossary entry and the edits to Prove-it rule and Reliability.

**Acceptance criteria.**
- Each Lower-band row of section 7 holds to three decimals in a domain test, including both edge rows and both partner tables.
- The factors are the same for C+, B-, B, B+ and A.
- A player below C+, a draw, a pair in the same band and a caller that leaves `lowerBand` out all move as today.
- A player at 4.15 still showing B- is not "a band above" a pair averaging 4.18.
- A covered loss at Reliability 0 costs 1.5 times, not 2.25. A loss both the Prove-it rule and the Lower-band rule cover costs 1.5 times, with the extra in `prove_it_part` and `lower_band_part` null.
- The partner and both opponents move exactly as without the rule.
- A wrong-score report restores all four Ratings exactly.
- The played Game shows the right line in English and Arabic on both Apps, and none when the rule changed nothing.
- Every `padel-replay*.test.ts` passes unchanged.

### LC-2. A padel Rated Match is held at the Rating's Level ceiling, the top of B- by default

**What to build.** `@repo/domain/level-ceiling`; the `ceilingMu` input and `ceilingPart` result of `rateDoublesMatch` (section 6, step 5); `ratings.ceiling_band` (null everywhere until LC-6) and `rating_events.ceiling_part`; `applyTembaRatedMatch` passes the Rating's ceiling and writes the part; `games.byId` returns `ratingImpact.heldAt`; the "Held at the top of B-" line on the played Game and in Rating history, both Apps; ADR-0118; the **Level ceiling** and **Official tournament** glossary entries and the edits to Level, Level band and Official Rank.

**Acceptance criteria.**
- The ceiling rows of section 7 hold: a win from 4.76 ends at or under 4.80, a win at 4.80 moves 0.000 with `ceiling_part` set, a loss at 4.80 is unchanged.
- A Rating above its ceiling falls on a loss and does not rise on a win; no Rating is lowered by this ticket.
- A Rating whose `ceiling_band` is B rises to 5.50 and is held there with "Held at the top of B".
- A football Rating is never held by it.
- A player at 4.80 shows B- and passes a Game Level range of "up to B-".
- A wrong-score report restores a held Match exactly.

### LC-3. The Level card and profiles show the ceiling instead of the way to the next band

**What to build.** `ratings.me`, `users.myProfile` and the Player profile read return `ceilingBand` and `atCeiling`; `ratingsLevelView`, `homeLevelView`, `profileLevelView`, `playerLevelCardView` and `player-profile-page` use them; the Web and Mobile Level card, You hero and Player profile render the result.

**Acceptance criteria.**
- A confirmed B- with the default ceiling never reads "Next band B" or "% of the way to B"; it reads that B comes with official tournaments.
- The ring is 0% at 4.20, 50% at 4.50 and 100% at 4.80.
- A player placed in B reads that B+ comes with official tournaments while showing B, and "Next band B" while showing B-.
- A C+ player's card is unchanged.
- A Provisional B- still shows the count to confirm.
- English and Arabic, both Apps, light and dark on Mobile with no new colour.

### LC-4. A Place award and a Level check are held at the ceiling, and a Place award follows the Lower-band rule

**What to build.** `rateKingPlaces` passes the Lower-band input and the Rating's ceiling; `levelCheckStep` takes the ceiling; `ceiling_part` on `king_place_awards` and `level_check_results`; the Rating history lines and the Level check result on the played Game say when a move was held.

**Acceptance criteria.**
- A B- pair placed first in a field that reads C+ gains a quarter; the same pair in a B- field moves as today, up to 4.80.
- A Level check with a verdict of B on a player at 4.70 moves them to 4.80 at most, and reads "Held at the top of B-".
- A Level check that lowers a Level is unchanged.
- Correcting a Final order and suspending a Rating window take the moves back as today.

### LC-5. A padel declaration stops at B-

**What to build.** `selfDeclareRating` refuses a padel choice above B-; padel onboarding on both Apps, the web declare dialog and the add-by-phone pickers for Games, Groups and Teams offer D to B-; the Declared band glossary edit.

**Acceptance criteria.**
- No padel declaration surface offers B, B+ or A; football self-placement still offers its four words.
- `ratings.selfDeclare`, `users.completeOnboarding` and the three add-by-phone procedures refuse a padel B, B+ or A with a localized message, and accept B-.
- The seed runs with its padel personas declared at B- or below.

### LC-6. A Level setter and a Verifier stop at B-, and an Operator's override above it is a Placement

**What to build.** `level_overrides.ceiling_band`; `applyLevelOverride` as in sections 10.2 and 10.3; `ratings.setLevelAsOperator` returns the ceiling it left; `ratings.decideLevelDispute` passes that its restore is not a Placement; `ratings.listForOperator` returns `ceilingBand`; the slider's bound and readout per door on both Apps; the Operator levels page marks placed players; the seed places one padel persona at B; the **Placement** glossary entry and the edits to Level override, Level dispute and Operator.

**Acceptance criteria.**
- A Level setter and a Verifier are refused at 4.9 and accepted at 4.8, on a default Rating and on a placed one, and neither changes `ceiling_band`.
- An Operator setting 5.3 leaves `ceiling_band = B2` on the Rating and on the override row; later wins over B pairs move that Rating up to 5.50 and no further.
- A placed player who falls to 4.60 shows B-, keeps `ceiling_band`, and can climb back past 4.80.
- An Operator setting a placed player to 4.5 leaves `ceiling_band` null on both rows.
- An upheld Level dispute on a default Rating restores at most to 4.80 and writes no `ceiling_band`; on a placed Rating it restores at most to that ceiling.
- The player gets the existing `level_set` Notification and nothing new.
- Football overrides are unchanged.

### LC-7. A dry run reports what recalculating every padel Level under the new rules would change

**What to build.** The `"lower-band-ceiling"` rule set in `padel-replay.ts` (9.2, items 1 to 5); the report gains the `start-above-ceiling` list, the `override-above-ceiling` list with the door, the date, the Level set and the Level after (9.2 item 4), the count of players who lose B or above, the baseline check printed first (9.5), the open Level disputes on lowered overrides, and the upcoming Games and open Challenges whose minimum is B or above (9.4). The command's dry run uses the new rule set. Nothing is written.

**Acceptance criteria.**
- A ledger replayed under `"declared-band"` gives the same result as before this ticket.
- Under the new rule set no replayed Rating is above its ceiling, and none shows B, B+ or A except one a Placement put there.
- A declared A who never played is reported at 4.80 under `start-above-ceiling`.
- An unmarked override to 5.95 is reported under `override-above-ceiling` with `set_by_role`, whatever the door **[Q1]**; a Placement at 5.95 is kept and is not on the list.
- Placing a listed player and running the dry run again takes them off the list.
- Nobody's confirmation changes.
- The dry run writes nothing and still refuses while a Level check result exists.

### LC-8. The second recalculation rewrites padel Ratings, with a backup, a restore and a Notification

**What to build.** `--apply` under the new rule set (9.3): the new columns, and the lowered `mu_after` of an override above the ceiling that is not a Placement; the run row's `rules`; `--restore` for it; the `level_recalculated` Notification under the run's dedupe key; ADR-0119; the Level recalculation glossary edit; the runbook and its checklist, with the Operator's placing step, in `packages/api/README.md`.

**Acceptance criteria.**
- After an apply, a dry run reports no difference and a second apply records no run.
- Every row the apply changed is in `rating_replay_backups`, and `--restore` puts every table back byte for byte, including an override's old `mu_after`.
- Reliability, `declared_band`, every `ceiling_band`, every Placement, football Ratings and who is confirmed are untouched.
- Each account holder whose two-decimal Level or band letter changed has exactly one new Notification, written as already emailed; a player told by the first run is told again.
- Rating history shows the recalculated move and the rule line on a past Match.
- A Match completed during the apply waits and is rated on the recalculated values.

### LC-9. The recalculation replays a settled Level check

**What to build.** A Level check unit in the replay's time line (9.2, item 6); `level_check_results` in the loader, the differences, the backup and the restore's checks; the refusal in `padel-replay-dry-run.ts` removed for the new rule set.

**Acceptance criteria.**
- A ledger with a Level check between two Matches replays the check in its place, from the stored verdict, on the replayed Rating.
- A check that agreed with the stored band and no longer agrees with the replayed band moves the Level, and the reverse.
- A check that would lift a Level past the Rating's ceiling is held.
- With no rule change, replaying a ledger with Level checks reproduces the stored values.

## Comments
