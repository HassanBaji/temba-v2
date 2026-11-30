# Social create, simplified

Design: "Create flow, simplified" (sections 01 to 03 and 05). ADR-0116.

A Social asked for its size in three places and its Courts in three. It now asks
once for the size, works the number of Courts out, and gives no Round or Match a
clock time.

## What changes

| Before                                                       | Now                                                                    |
| ------------------------------------------------------------ | ---------------------------------------------------------------------- |
| The Courts a Social plays on are the ones recorded at create | The **Court count** is worked out from the size and stored on the Game |
| Recording at least one Court is required to post a draw      | Naming Courts is optional, up to the Court count                       |
| Every Round and Match has a start time laid out at the draw  | No Round or Match of a Social has a clock time                         |
| A Match is on court once its start time has passed           | A Round is on court when every Round before it is settled              |
| Game length is required and times the draw                   | Game length is optional and only runs the Live board's Round clock     |
| Rounds, Courts (King), Players (Americano), Play time (King) | Not asked at create                                                    |
| The Live board Round clock follows the schedule              | The Organizer starts and pauses every Round                            |

## Rules

### Court count

- `needed` is two Game teams a Court, rounded up; four players a Court for an
  Americano.
- The Venue caps it: `min(needed, courts the Venue has on record in the sport)`.
  A Venue with none on record does not cap it.
- King of the court is never capped: two Game teams start on each Court.
- Stored as `games.court_count` at create, and again when the size or the Venue
  changes before the draw. A Social from before this change has none: it reads
  the number of Courts it recorded, or `needed` when it recorded none.
- Whoever does not fit waits: `teams - 2 * courts` Game teams a Round, or
  `players - 4 * courts` players.

### Naming Courts

- `courtIds` on create and `updateCourts` take from zero Courts up to the Court
  count. Naming fewer never changes the count.
- Named Courts take Court numbers 1 to k in name order.
- While a Social has fewer named Courts than its Court count, a Match may be
  moved to any Court of the Venue.

### A Match's Court

- `matches.court_number` (1-based) is given when a Round is posted: position
  `i` of the Round takes Court `i + 1`, and a position past the Court count
  takes none.
- `matches.court_id` is the named Court at that number, when there is one.
- The Court a Match reads, in order: the named Court's name; "Court N" when the
  Social names no Court; "Court set on the day" when it names some but not this
  one; "Next free court" for a Match with no number; nothing on a Social from
  before this change.
- The Games hub puts the Court in a sentence, so there a Match reads only a
  named Court or "Court N", and none otherwise.

### No clock times

- A Social's Matches are created with no start time, end time or duration.
  Times stored on older Socials stay in the database and are not read.
- The Round on court is the first posted Round with a Match that is not
  settled. Matches of later Rounds read as scheduled.
- Once the Social's window has started, a score may be entered on any posted
  Match that is not cancelled, scheduled included: a score someone forgot in
  Round 1 must not block Round 2.
- Order inside a Round is Court number, then the Matches waiting for a Court.

### Form and history

- For a member's form and last-played date, a Match with no clock time was
  played when it was completed. One still open counts as not played only once
  its Social's window has ended, so a draw posted days ahead adds nothing.
- Where two Matches of a Social tie on time, the later Round is the later
  Match.

### Game length

- `games.match_minutes` is null when not set. 10 to 120 minutes in steps of 5.
- It is read by the Live board's Round clock, by the estimate ("about 2 h 30
  of play, done around 6:00 PM"), and by an Americano's worked-out Round count
  (below). It times no Match.
- The estimate is `waves * length` summed over the Rounds, where a Round's
  waves are its Matches over the Court count, rounded up. Running past the
  finish is a line in the summary and blocks nothing.
- The Organizer may set, change or clear it until the Social's window ends,
  whether or not a Match is completed. King of the court has none, and a value
  typed for another format is neither validated nor sent for it.

### Round count

- Not asked at create. Groups shapes play one Pass. The Rounds shape starts on
  its default and the Organizer adds or cancels Rounds after the draw
  (ADR-0090). An Americano takes the Rounds that fit the window when it has a
  Game length, else seven, worked out when the Rounds are made.
- The Organizer can still change it before the draw from the edit surfaces, and
  an Americano's from the draw drawer on the web.
- Only a count the Organizer picked is stored for an Americano. One that was
  worked out gives way to the fixed pairs, and undoing the Rounds leaves it
  free to be worked out again.

### Live board Round clock

- There is no schedule to follow. Every Round waits for Start.
- With a Game length the clock counts down from it. Without one it counts up
  from Start.
- The actions are start, pause and resume. "Follow the schedule" is gone.

## Create flow

Four steps. Football and the Friendly game keep their steps 2 to 4.

1. **Type.** A tap on a card goes on to step 2. No Continue.
2. **Where and when.** Group, Venue, Day, Start time, Finish.
3. **Format and players.** Format; Game teams (players for an Americano);
   the Court count card with "Name the courts" (optional, hidden when the
   Venue has none on record); Groups and "Through from each group" for the
   shapes that have them; Game length (Not set, 20, 30, 45, or any value);
   the summary card.
4. **Entry and review.** Name, the entry options as rows that open in place,
   the review.

Size limits by shape: Game teams 4 to 32 in twos; King of the court 4 to 12;
Americano 8 to 24 players in fours. The Mobile App still offers neither King of
the court nor Americano (ADR-0087, ADR-0094).

### Summary card copy

| Shape                | Title                               | Line                                                                    |
| -------------------- | ----------------------------------- | ----------------------------------------------------------------------- |
| Groups only          | "30 matches in 5 rounds"            | "Everyone in a group meets once. One table for each group."             |
| Rounds               | "6 matches a round"                 | "One table. Add rounds for as long as you play."                        |
| Knockout only        | "11 matches in 4 rounds"            | "Lose once and you are done for the day."                               |
| Groups then knockout | "30 group matches, then 3 knockout" | "The best in each group carry on."                                      |
| King of the court    | "6 courts, winners move up"         | "Runs until your 7:00 PM finish. Nothing is scored."                    |
| Americano            | "6 matches a round"                 | "A new partner every round. 23 rounds would be everyone with everyone." |

With a Game length, a fixed draw adds "At 30 min a game, about 2 h 30 of play.
Done around 6:00 PM, before your 7:00 PM finish." or "…30 min past your 7:00 PM
finish." An open shape adds "At 30 min a game, 7 rounds fit before your 7:00 PM
finish."

## Out of scope

- The Friendly game's last step (section 04 of the design).
- An Americano whose players do not divide by four (case 3c). It stays in fours.
- Open shapes that run until the Organizer ends them. The Rounds shape keeps
  add and cancel; an Americano still makes all its Rounds at once.
- Dropping `live_boards.round_clock_by_hand`. It is no longer read.
