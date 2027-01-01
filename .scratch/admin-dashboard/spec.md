# Admin dashboard

An internal dashboard at `/admin` in the web App: see what is happening on Temba, look up any player,
and fix problems. Decisions: ADR-0130 (roles, audit log, suspension) and ADR-0131 (activity log).
Terms: **Admin**, **Support**, **Admin audit log**, **Activity log**, **Suspended player**,
**Played without a score** in `CONTEXT.md`.

Owner decisions, 2027-01-01: desktop only, no phone-sized layout. English only, so its strings live in
the components, an exception to ADR-0052. Support never sees a phone number.

## 1. Access

| Role    | Clerk `publicMetadata.admin` | Reads                     | Actions | Reveal a phone number |
| ------- | ---------------------------- | ------------------------- | ------- | --------------------- |
| Admin   | `"system"`                   | All                       | All     | Yes, logged           |
| Support | `"support"`                  | All, phone numbers masked | None    | No                    |

- Every `admin.*` procedure checks the role itself. Every `/admin` page also checks it on the server
  and answers not found to anyone else. An Operator is not an Admin.
- Reads return phone numbers masked (`+973 •••• 1234`). `admin.revealPhone` is the only door that
  returns one.
- Searching by phone matches the full number only, so a masked number cannot be worked out digit by
  digit.

## 2. What the numbers mean

- **Time.** Every day, week and hour is Asia/Bahrain.
- **Account.** A player with an account: not a Guest player and not an unclaimed one. A claimed player
  signed up when they claimed.
- **Played Game.** Not cancelled, started, and has a result: a completed Match, a posted Final order, or
  closed as Played without a score. Ended Games with nothing entered are counted apart, as unscored.
- **Active.** An account that opened Temba or was registered on a played Game in the period. Opens are
  tracked from the migration on, so every affected number shows that date.
- **Periods.** Today is compared with yesterday up to the same time. 7 and 30 days are rolling days
  ending now, compared with the 7 and 30 before.
- **Sport.** `?sport=football|padel`, absent for All. Signups under a sport are the accounts who play
  it, so Football plus Padel can exceed All. App opens have no sport, so under a sport an open counts
  for a player of that sport. The two sports' ratings are always separate columns.
- **Game status**, derived at read time, in this order: cancelled, final, played without a score, not
  played, upcoming, live, score to confirm, needs score. Not played: every Match is marked so, or too
  few players for a score (2 in football, 4 in padel). Score to confirm: every open Match has a score
  that nobody has confirmed yet.
- **Quiet Group.** Its latest Game that was not cancelled was 14 or more days ago. One that never had a
  Game is not quiet.
- **Went inactive.** Played at least once, and last active 30 to 90 days ago.
- **Cohort week.** Starts on Sunday.
- **Rating changes** in the feed include Level checks and changes by hand.

## 3. New data

| Table or column                | What for                                                                 |
| ------------------------------ | ------------------------------------------------------------------------ |
| `user.suspended_at`            | A Suspended player is refused by every signed-in procedure               |
| `games.played_without_score_*` | An Admin closed the Game: it was played, nobody has the score            |
| `user_active_days`             | One row per player per Bahrain day, first and last seen                  |
| `activity_events`              | Append-only feed, written by database triggers, backfilled once          |
| `match_score_entries`          | Append-only history of every score a Match has held, and who entered it  |
| `tracking_starts`              | When opens, the activity log and the score history began                 |
| `admin_audit_log`              | Who, role, what, target, before, after, reason, time                     |

Leaves, dissolved Teams and score changes from before the migration are not recoverable.

## 4. Pages

Overview, Activity, Players (and one player), Games (and one Game), Groups (and one Group), Socials
(each opens its Game page), Teams (and one Team), Venues (and one Venue), Retention, Audit log (both
sports, whatever the filter says). Tables sort, filter and
page on the server, 50 rows at a time, and export CSV without phone numbers, 5,000 rows at most.

## 5. Actions

| Action                                         | Rule                                                                                                                                                                                                 |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Suspend, restore                               | Not oneself. Seats and history stay.                                                                                                                                                                 |
| Verify, unverify a Group                       | A Group linked to a Venue is verified through it, so unverify is refused.                                                                                                                            |
| Correct a score                                | The Match is reopened the way an upheld dispute reopens it, then completed with the new score. Refused in padel when a seated player has a later Rated Match, and when the next Knockout Match has begun. |
| Close as Played without a score, and undo that | An ended Game with no result. A score entered later replaces it.                                                                                                                                     |
| Set a public rating                            | The Temba Level of one sport, through the Operator's Level override. The player is told, never who or why.                                                                                           |

Each needs a confirmation and a written reason of at least 5 characters, and writes its audit row in
the same transaction. Official Rank has no data and no door. Group Tiers are shown read-only.

## 6. Not built, because Temba has no data for it

Official ratings, football tournaments and Socials, padel Group ratings (retired), booking use of a
Venue outside Temba.
