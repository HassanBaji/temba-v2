# Players never see their Performance rating or Reliability

**Status:** accepted. Amends [ADR-0095](./0095-performance-ratings-move-reliability-and-a-loss-costs-more-below-full.md) on what is shown; the rules it sets are unchanged.

Once a Rating window settled, a player was told what the others rated them ("7.4 of 10, from 11 ratings"), their usual rating, the MVP's rating, and their Reliability with what it did to a loss. Ratings are meant to be honest, and showing each player their score from teammates and opponents works against that.

## Decision

- **The Performance rating and Reliability are internal.** They still settle, move Tier points, OVR and Reliability, and cost more on a loss below full Reliability, exactly as ADR-0095 says. No player-facing surface shows a rating value, a usual rating, a game average, how many players rated someone, or a Reliability value.
- **The result card** on Game details keeps the result and performance parts of the Tier points move, the tier and the MVP. The performance line says where it came from ("From how the players rated you") or why it is zero, without numbers. On a Match that counts for Temba Level it shows only a padel Level check, and nothing when there is none.
- **"What moved your OVR"** keeps the player ratings part with no rating. What low Reliability added to a loss is folded into the result part by `games.byId`, so the rows still add up to the move.
- **Notifications and emails** give the Tier points or OVR move only. A padel player is told only when a Level check settled.
- **Rating history** and the **Level card** drop the rating and the Reliability line.
- **The API stops sending these values to players**: `games.performanceRatingResult`, `games.byId`'s OVR impact, `ratings.history`, `ratings.me` and the Notification items.

**Considered options**: hide the values in the Apps but keep sending them — rejected, a value in the response is a value any player can read.

## Consequences

- The organizer-only ratings summary (`games.performanceRatingSummary`) still shows each player's rating to the Game's organizers, for adjusting Tier points.
- Notifications already stored for a padel Reliability move with no Level check are no longer shown.
