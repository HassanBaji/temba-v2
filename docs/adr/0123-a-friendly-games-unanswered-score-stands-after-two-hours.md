# A Friendly game's unanswered score stands after two hours

**Status:** accepted. Amends [ADR-0011](./0011-match-result-confirmation.md), [ADR-0114](./0114-one-player-from-each-side-confirms-a-padel-score.md) and [ADR-0115](./0115-an-entered-padel-score-is-confirmed-or-disputed.md), which left a Friendly game's score waiting on the other side with no end.

A Group's Friendly game stayed unrated for as long as nobody on the other side opened the app. ADR-0114 rejected a timeout because nobody on the other side would have checked the score, and ADR-0011 before it because nothing told the players a score was waiting. In practice the Match sat pending for days, and on a Friendly game a first entry told the other side nothing either.

## Decision

- **A Friendly game's entered score stands two hours after the Game's finish time.** Once it stands the Match completes and counts exactly as a confirmed one does. One confirmation is enough, whoever gave it.
- **The other side always has two hours.** A score entered or changed after the finish time stands two hours after that entry or change, so a late entry never completes at once and a correction gives the first side two hours to answer it.
- **Which Games.** Every Friendly game, padel and football, except a Public Game, which keeps its 24 hours and stands without counting (ADR-0071), and a Challenge Game, where each Team answers for itself (ADR-0069). A drawn tournament keeps its ten minutes (ADR-0062).
- **A first entry now tells the other side.** Entering a score sends the other side's account holders `match_score_to_confirm`, as a changed score already did, and enqueues the `match.friendly-score-stands` Job for the moment the score stands. A Job that wakes early, because the score changed or the Game's window moved, moves itself.
- **Reading the Game is the fallback.** `games.byId` lets a due score stand before it reads the Match, as it settles a due Rating window, so a late Job never shows a Match waiting past its two hours. A score entered before this rule has no Job: it stands the first time anyone opens the Game.
- **A script settles the scores already waiting.** `pnpm --filter @repo/api db:backfill-friendly-score-stands` lists every Friendly game score still waiting on the other side; with `--apply` those past their two hours stand, oldest Game first, and the rest get their Job. It is run once after the deploy and is safe to rerun.
- **A reopened Match starts again from its first confirmation.** A wrong-score report or an upheld Match dispute leaves the Sets and no confirmation; the first confirmation on it asks the other side and starts the two hours.
- **The Match records that its score stood.** `matches.score_stood_at` is set when the Job completes it and cleared when it reopens. `games.byId` adds `matchResultConfirmation.scoreStood` and `games.footballBoard` adds `match.scoreStood`, so a finished Match reads "The other side didn't answer in two hours" and not "Confirmed by the Organizer".
- **Game details says how long is left.** `games.byId`'s `confirmWindow`, until now a Public Game's, is also returned for these Games with `counts: true`: "1 hour left to confirm or correct it. After that the score stands and counts."
- **Everything else stays.** The other side's confirmation, an Organizer's (ADR-0044) and a Verifier stamp (ADR-0072) still complete the Match at once.

**Considered options**: two hours from the finish time alone — rejected, a score entered after them would complete at once on one player's word, which is what ADR-0011 set out to stop. Standing without counting, as a Public Game's does — rejected, the point is that a Group's Game rates without waiting on a player who never opens the app. Reading whether the score stood from the confirmations — rejected, an Organizer who confirms without playing leaves no row either, so the two could not be told apart. Including Challenge Games — left out: one Team's word would move the other Team's record and Levels, and the two Teams may be strangers.

## Consequences

- A Rated Match can now rate on one player's word once two hours pass. The remedies are the ones a confirmed score has: the Organizer's wrong-score report and, where the Match counted for Temba Level, a Match dispute.
- A Game that ends late at night can stand while the other side sleeps. The Notification and its email are the only warning; push arrives with phase 7.
- Players of older clients that save Set by Set through `games.scoreSet` are asked once per changed Set.
- The Job being late only delays the Match: a confirmation that arrives after the two hours completes it as usual.
- Scores that were already waiting when this shipped stand without their other side ever having been told, when the backfill runs or the first time the Game is opened. A Rated Match among them rates now, after Matches played later.
