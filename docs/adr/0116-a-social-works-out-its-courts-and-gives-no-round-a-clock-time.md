# A Social works out its Courts and gives no Round a clock time

**Status:** accepted. Amends [ADR-0104](0104-the-organizer-may-run-a-live-boards-round-clock.md),
[ADR-0102](0102-a-live-board-is-a-web-page-a-tv-opens-with-a-board-code.md),
[ADR-0094](0094-americano-is-a-tournament-shape-whose-matches-seat-players.md) and
[ADR-0090](0090-rounds-is-a-shape-and-a-round-is-added-or-cancelled-after-the-draw.md).
Spec: `.scratch/social-create-simplified/spec.md`.

Creating a Social asked for its size in three places (Game teams, Courts for King of the court,
players for an Americano) and for its Courts in three (which ones, how many, and "record at least
one" before a draw could post). The draw then laid every Round out on those Courts at a clock time
worked out from a required Game length. On the day the times were wrong within one Round: pairs
are still finding their court, a Match runs long, and the screen says Round 3 started ten minutes
ago. Organizers at Venues with no Courts on record could not post a draw at all.

## Decision

- **The Court count is worked out and stored.** Two Game teams a Court, rounded up, capped by the
  Courts the Venue has on record; a Venue with none caps nothing, and King of the court is never
  capped. `games.court_count` holds it from create, and it is worked out again when the size or
  the Venue changes before the draw.
- **Naming Courts is optional.** The Organizer names from none up to the Court count. Named Courts
  take Court numbers from 1 in name order. No draw needs one.
- **A Match holds a Court number.** `matches.court_number` is given when its Round is posted, one
  Match a Court from Court 1; a Match past the Court count has none and waits for a free Court.
  `court_id` is set only when that number is named.
- **No Round or Match of a Social has a clock time.** They are created without one. The Round on
  court is the first posted Round with a Match that is not settled, once the Social's own window
  has started.
- **A score goes in on any posted Match once the Social has started**, a Match of a later Round
  included. A score someone forgot in Round 1 must not hold up Round 2.
- **The Game length is optional and times nothing.** It runs the Live board's Round clock and gives
  the estimate on the create flow and the Social's screens. Running past the finish is said and
  never refused.
- **The Round count is not asked at create.** A Groups shape plays one Pass, the Rounds shape
  starts on its default, and an Americano takes the Rounds that fit its window at the Game length,
  or seven without one, when its Rounds are made. The Organizer can still pick a number before
  the draw. Only a picked number is stored for an Americano: one that was worked out gives way to
  its fixed pairs instead of refusing them.
- **The Organizer starts every Round on a Live board.** With no schedule there is nothing to
  follow: the Round on court waits for Start, then counts down from the Game length, or counts up
  when the Social has none.

**Considered options**: working the Court count out on every read from the Game team count and the
Venue (a Venue adding a Court would change a posted Social under its players); keeping the clock
times as a default the Organizer can switch off (two behaviours to keep right, and the default was
the one that misled); holding score entry to the Round on court (one forgotten score would stop
every later Round from being entered); numbering the unnamed Courts "Court 4" next to named ones
(a Venue's own Court 4 may be one of the named Courts); a Live board with no clock at all when the
Social has no Game length (the Organizer still wants to see how long a Round has run).

## Consequences

- A Venue with no Courts on record can host a Social, and "Record at least one Court" is gone.
- Start times stored on Matches of older Socials stay in the database and are no longer read. An
  older Social still in play reads its Rounds in order from the day this ships.
- An older Social has no stored Court count: it reads the Courts it recorded, or what its size
  needs when it recorded none, and its Matches read no Court when they hold none.
- The Game screens and the Live board now agree on which Round is on court; what they can differ on
  is only whether its clock is running.
- A board nobody tends shows the Round on court with its clock waiting, where it used to count
  down by itself.
- `live_boards.round_clock_by_hand` is no longer read and can be dropped later.
- An Americano still plays in fours and makes all its Rounds at once, and the Rounds shape still
  adds a Round after the last one: neither runs "until the Organizer ends it" yet.
