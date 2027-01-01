# The database writes the activity log

**Status:** accepted.

The Admin dashboard needs a feed of what happened: signups, Games created, joined and left, scores, rating changes, Groups, Teams and Socials. The tables keep the present state. A player who leaves a Game takes the row with them, and a corrected Set overwrites the old one.

## Decision

- **Database triggers write `activity_events`.** Dozens of procedures, jobs and scripts seat players and enter scores. A trigger on the table sees all of them, in the same transaction, and a new procedure cannot forget.
- **`match_score_entries` keeps every score a Match has held**, and who entered it. A Set added after the ones before it is a score added; a changed Set is a score edited.
- **An open is one row per player per Bahrain day** in `user_active_days`, with the first and last time seen. It is written by the API on a signed-in call, at most once in five minutes for one player, so it costs no request of its own. It holds no page, device or place.
- **`tracking_starts` records when each kind of tracking began.** A number that depends on opens names that date.
- **The migration backfills once** from what the tables still hold. What they do not hold (players who left, dissolved Teams, earlier versions of a score) is not recoverable, and the dashboard says so.

**Considered options**: writing an event in each procedure (the first one to forget leaves a hole nobody notices); an analytics service (player data leaves Temba, and the feed could not link to or filter by our records); reading the feed from the existing tables (no leaves and no edits).

## Consequences

- A new kind of event needs a migration, not only code.
- Merging an Unclaimed player into an account moves their events and writes no false leave.
- **Played** means: not cancelled, started, and with a result or closed as Played without a score.
- Under one sport, a day opened counts for a player of that sport, because an open has none.
