# From C+, a padel win over a pair a band below counts a quarter and a loss to one counts one and a half times

**Status:** accepted. Spec: `.scratch/padel-level-ceiling/spec.md` (sections 6, 6.1, 7 and 8). Amends [ADR-0070](./0070-a-padel-level-weighs-the-partner-and-reads-from-one.md) (the padel step), [ADR-0095](./0095-performance-ratings-move-reliability-and-a-loss-costs-more-below-full.md) and [ADR-0099](./0099-a-declared-c-or-above-loses-more-at-its-own-level-until-confirmed.md) (the largest of three loss factors applies).

The owner asked that players from C+ up find it harder to gain by beating pairs below them and lose more when they lose to them. Glicko-2 already makes a win over a pair one band lower worth about a quarter of an even win; the rule sharpens that, by band letter, as the owner chose.

## Decision

- **The Lower-band rule.** On a padel Rated Match, a player is covered when the band they show is C+ or above (`LOWER_BAND_FROM_BAND`, stored C1) and the opposing pair's mean Level reads a band letter below their own. A covered win moves μ by 0.25 of the weight-blended step (`LOWER_BAND_WIN_FACTOR`); a covered loss by 1.5 of it (`LOWER_BAND_LOSS_FACTOR`). A draw is untouched.
- **By letter, not by gap.** The pair's letter is the display band of its mean Level. The player's letter is the one they show, or the one their own Level falls in while hysteresis still shows them the band above, so a player at 4.15 still showing B- is not a band above a pair at 4.18. A pair in the player's own band is never below, however far apart.
- **The same for every band from C+**, and neither factor grows with the gap: Glicko-2 already scales the step by it.
- **No partner guard.** The player's own partner plays no part; each of the four players is rated from their own band, and the rule never changes another player's move.
- **The loss factor joins ADR-0099's rule.** The largest of the Reliability factor, the Prove-it rule's and the Lower-band rule's applies, never the product, so a loss still costs at most one and a half times. Parts are attributed in the order the rules were introduced: `reliability_part`, then `prove_it_part` beyond it, then `rating_events.lower_band_part` beyond the larger of those two. When the Prove-it rule and the Lower-band rule cover one loss, the extra is the Prove-it rule's and `lower_band_part` stays null.
- **The win factor stands alone.** Nothing else in padel cuts a win. If a second rule ever does, the smaller factor applies, never the product, mirroring the loss side.
- **`lower_band_part` is stored**, in μ points, zero or below: the gain removed from a win, or what the rule added to a loss. Null when it changed nothing.
- **An opt-in input of `rateDoublesMatch`** (`lowerBand` on each player). A caller that leaves it out gets the step as before. `applyTembaRatedMatch` passes it for the four players of every padel Rated Match. `rateKingPlaces` passes it for each placed player of a King of the court Place award, which is rated as wins against the field, so the field's mean Level stands as the other pair; what it took over every step of the award is stored in `king_place_awards.lower_band_part`.
- **The Level recalculation's existing rule sets reproduce it.** `baseline` and `declared-band` pass the input to a player exactly where their stored rating event, or their stored Place award, has a non-null `lower_band_part`, so a ledger the live writer wrote replays to what it stored. Where the writer applied the rule and `lower_band_part` is null, the rule changed nothing, so leaving the input out gives the same move. The replay writes `lower_band_part` back with the rest of the event. A later rule set that applies the rule to every Match is the second recalculation's.
- **Said where it moved a Level.** The played Game names the band the player showed before the Match: "The other pair was a level below {band}, so this win counted a quarter" or "...this loss counted one and a half times", on both Apps; a Rating history Match line says so too. Nothing is shown when the rule changed nothing.
- **A wrong-score report takes it back** with the rest of the Match.

**Considered Options**: the pair's expected score instead of the letter (no edge at a band boundary, but the owner chose the band); ×0.5 for a win (the owner chose ×0.25); a win that gains nothing from B-; switching the rule off when the player's own pair was not expected to win (the owner declined a partner guard); a factor that scales with the gap (Glicko-2 already does).

## Consequences

- A covered win is usually under the two-decimal face: a settled C+ or B- who beats a pair a band below typically sees +0.00, and the loss to the same pair costs about −0.14. Players will read the rule as "wins against the band below do nothing and losses cost a lot".
- A player from C+ up who mostly plays the band below drifts to the bottom of their own band, where the other pair stops being a band below, whatever their real strength. A player who plays inside their own band is untouched.
- The edge between bands decides more than the gap: 3.55 against 3.45 is covered and 4.15 against 3.55 is not. Hysteresis stops flicker, not the edge, and there is an incentive to sit just under C+.
- A strong player beside a weak partner can face a pair a band below and still be the underdog; the rule covers them all the same.
- Until the second Level recalculation the rule covers new Matches only.
