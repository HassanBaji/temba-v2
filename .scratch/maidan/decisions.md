# Maidan: decisions and open questions

Status: drafted 2026-12-10 with the build, for the owner's review. Each decision names the choice, the reason and whether it has an ADR. Section 6 lists the questions where the owner may well overrule; the default there is what the branch does. Spec: `spec.md`. Design: `.scratch/design/maidan/Maidan.html`.

The owner's ask, 2026-12-10:

> Change the challenges to be almaidan, which will be the highlighted section in the nav bar, containing teams, play and other features. Almaidan will be a place for the verified games on temba, where games will be posted and players will be able to challenge each other through different game modes. All games will be posted by operator, and people can request games to be created, then the operator can agree with them and post games.

## 1. What Maidan is

**D1. Maidan replaces the Challenges tab; there is no sixth tab.**
The tab slot is renamed from `challenges` to `maidan` and moves to the middle: Home, Games, Maidan, Groups, Profile. Every old link redirects (D31). Why: the owner's words are "change the challenges to be almaidan", and the design draws five tabs. **ADR-0126.**

**D2. Maidan is a hub with a page per section. Three sections ship: My team, Play, Requests.**
The design draws five. Competitions (tournaments and leagues run by Temba) and the Season (a table with points) need rules nobody has written: the Season needs the Official Rank decision that rating-redesign U4 reserved (ADR-0065), and Competitions need their own spec. Their pictures are already in the tokens. The hub shows no card for a section that does not exist (Q9). **ADR: no** (scope).

**D3. "Verified games" means games Temba posted. It is not a glossary term.**
"Verified" already belongs to the Verified Group, where it is a status an Operator grants. A second meaning would make "verified game" ambiguous in every sentence. Product copy says "posted by Temba". **ADR: no** (glossary note under Maidan).

**D4. A Game mode is derived, not stored.**
Versus is a Challenge and, once accepted, a Challenge Game (`games.challenge_id`). Rush is a Public Game with no Group (ADR-0122). There is no `game_mode` column to keep in step with those facts. A third mode gets a column when it needs one. **ADR-0125** (Rush needs no new record).

**D5. Rush is what an Operator can already create.**
"Only an Operator creates a Public Game" has been the rule since ADR-0122. Maidan lists those Games of the Sport context under Play › Rush and counts them on the hub. An Operator still creates one from Create Game, "No group"; a create entry inside Maidan is a later ticket.

## 2. The request

**D6. A Challenge request is its own table, not a `challenges` row in a new status.**
Every reader of `challenges` (the board, Mine, the dissolve guard, the expiry job, the Team page) treats a row as something other Teams can see and answer. A request has a different life (an Operator's states, a suggestion to answer) and must never reach the board. A separate `challenge_requests` table keeps both simple. **ADR-0125.**

**D7. A request is one Venue and one start.**
The old Challenge held preferences: several Venues, days, timings. An Operator cannot book "weekends, evenings". The design says "Pick a time and a place, Temba books it". The Level wanted, the Format (football) and the Team's line carry over unchanged. **ADR-0125.**

**D8. The numbers: 24 hours ahead, within 30 days, closes 60 minutes before the start, three at once.**
24 hours gives Temba a day to book. 30 days is the Proposal's own horizon. 60 minutes is the Proposal's own minimum lead, so a Challenge Game is never created less than an hour before kick-off, as today. Three live per Team (requests with Temba plus open Challenges) stops one Team filling the queue while letting it ask for more than one evening. All four are constants in `@repo/domain/challenge-request` (Q2). **ADR-0125.**

**D9. The states are requested, suggested, booking, posted, declined, withdrawn, expired.**
"Agree" moves a request to booking, which is what the Team's stepper shows (Requested, Booking, Posted). An Operator may post straight from requested: when the field is already free, a separate agree step is a click for nothing. An Operator never posts over a suggestion the Team has not answered. **ADR-0125.**

**D10. A suggestion may change the Venue as well as the start, and declining it withdraws the request.**
The design shows a suggested time "At Galali Soccer Complex". The usual reason to suggest is that the field asked for is taken, so the Operator needs both levers. When the Team declines the new time, the time it asked for is already off the table, so the request ends and the Team asks again. **ADR-0125.**

**D11. Expiry is checked on read and stamped by a job.**
The ADR-0061 pattern. `challengeRequestState(row, now)` is asked by every read and door; `challenge-request.expire` runs at the deadline with `mode: "replace"`, stamps the row and tells the Team. Accepting a suggestion or receiving one moves the job. **ADR-0125.**

**D12. Whoever acts for the Team asks.**
ADR-0059 unchanged: on padel both players, on football the Captain and the Organizers of the tagged Group. A padel Team needs both players; a football Team needs a Roster that fields the Format.

## 3. Posting and accepting

**D13. Posting writes a `challenges` row with posted terms.**
`starts_at`, `venue_id`, optional `court_id` and `price_per_player_fils`. `posted_by` stays the User who asked, so Mine, the Challenge Game's Organizers and the Notifications read the row as before; the Operator is `handled_by` on the request. `expires_at` is the start less an hour, so the existing `challenge.expire` job and `isChallengeOpen` close it with no new code. **ADR-0125.**

**D14. The first eligible Team to accept gets the Game.**
The terms are booked, so a Proposal would negotiate nothing. Eligibility is the Proposal's gate, unchanged. The door writes a confirmed `challenge_proposals` row with the Challenge's terms, so `confirmed_proposal_id` and everything that reads it (Game access, the Challenge detail, Mine) keep working without a second code path. The Game is built by the core that `confirmProposal` used, now shared (Q1). Accepting is final, so one User does not settle it for both sides: someone who also acts for the posting Team, as an Organizer of a Group both Teams are tagged to does, is offered none of their other Teams on the card and is refused at the door. `confirmProposal` keeps the same rule for a Proposal. **ADR-0125.**

**D15. Nothing new is posted the old way; what was posted runs out.**
`challenges.post` refuses. Challenges that Teams posted before this keep their Proposals until they expire, seven days at most. Cutting them off at release would strand Teams mid-negotiation. Removing the Proposal doors and screens is a later ticket (Q7). **ADR-0125.**

**D16. The Operator names the Court and the price when posting; both are optional.**
The price is per player, in fils, as on a Proposal and a Game. A Team sees it before it accepts.

**D17. Posting does not create a Booking.**
A Court Booking belongs to a Venue that accepts bookings, with a Customer and a Payment. Most fields a request names will be booked by phone. The Operator books as they do today and names the Court. Tying a post to a Booking is a later change (Q3). **ADR-0125** (consequence).

**D18. A Rematch is a request that names the Team; the nudge goes out when it is posted.**
Before the post there is nothing for the other Team to accept. The nudge and the nudged Team's view of the Challenge are the existing ones.

**D19. A withdrawal tells Operators once a field may be booked.**
Withdrawing a request that is still `requested` tells nobody. From `suggested` or `booking`, and for a posted Challenge, every Operator is told so the field can be released.

**D20. A Team with a request still with Temba is not dissolved.**
The same rule as an open Challenge: withdraw first. Otherwise the cascade would delete a request an Operator has booked a field for, and nobody would be told.

## 4. The Operator

**D21. The Operator queue is on the Web App only.**
`/dashboard/operator/requests`, behind the Operator gate, beside the Match dispute queue. The Mobile App has no Operator surface today. The three Operator Notifications open the queue on the web and have no link on mobile (Q8).

**D22. Every Operator is told; nobody is assigned.**
The `user.is_operator` directory (ADR-0081) and `audience: "admin"`, as for a Match dispute. `handled_by` records the Operator who last acted. A claim step is not worth building for a handful of Operators.

## 5. Screens

**D23. Section pictures are data in the tokens, in the Series badge colours.**
The design's blue, red, purple, gold and teal are the badge colours to the hex. So Maidan adds no colour to the palette. The picture's white moves to `#e6e6e6` in dark through the `onControl` role. **ADR-0126.**

**D24. The Maidan tab block is `ink`, not Solid.**
The design draws it black in light and light in dark. `control` is a dark grey in dark and would sink into the bar. **ADR-0126.**

**D25. The hub's rows, sections and actions are computed once, in `@repo/domain/maidan`.**
Both Apps render `maidanHubView`. Each row carries a typed target (`MaidanTarget`) that the App maps to its own route, as the Package boundary rule asks.

**D26. Padel says "pair" where football says "team".**
"My pair", "Pair against pair", "Start another pair". It is the design's copy and what padel players say.

**D27. Requests appears only for someone who acts for a Team of the sport.**
A player with no Team, or a football member who is not the Captain, cannot ask, and has nothing to answer. The design's no-team hub drops the card the same way.

**D28. My team shows one Team in full and lists the rest.**
The Team shown is the one the hub leads with: its record, its last five, the buttons that fit the viewer (ask for a challenge, add a player or invite the partner, join a game) and the first five of the Roster, with a row that opens the Team's own page. The viewer's other Teams, invites to answer and "Create a team" sit below, where the Challenges tab's Teams segment had them. The rank, points and Season rows of the design wait for the Season. Both Apps render `maidanTeamView` from `@repo/domain/maidan-team`.

**D29. Versus keeps the board and Mine.**
They are the Challenges tab's Open and Mine. A posted card reads its day, time and Venue in place of preferences and its button is Accept. The Teams segment moved to My team.

**D30. The hub header has no book button.**
The design draws a bordered square with a book in the hub's header. The prototype gives it no behaviour and no page. It is left out until it has somewhere to go.

**D31. Old links redirect.**
Web: `/dashboard/challenges` to `/dashboard/maidan/play/versus` (`?tab=teams` to `/dashboard/maidan/team`), `/dashboard/challenges/new` to `/dashboard/maidan/requests/new`, `/dashboard/challenges/:id` to `/dashboard/maidan/challenges/:id`. Mobile: the `challenges` routes moved under `maidan`; a Notification that pointed at Challenges opens the same Challenge at its new path.

## 6. Open questions for the owner

Each has a default, and the branch does the default.

**Q1. Should the asking Team approve who accepts?** Default: no, the first eligible Team gets the Game. The Level wanted is the Team's filter. The other way adds a wait and a third party's "no" after Temba has booked.

**Q2. Are 24 hours, 30 days, 60 minutes and three at once the right numbers?** Default: as D8. Each is one constant.

**Q3. Should a post book the Court in Temba when the Venue accepts bookings?** Default: no. The Operator books outside the post and names the Court.

**Q4. Should a single player be able to ask for a Rush game?** The ask says "people can request games to be created". The design has one request, "Request a challenge", and it is a Team's. Default: only a Team asks, and only for Versus. A Rush request would need its own rule for who fills the other seats.

**Q5. Should an Operator be able to post a Versus game nobody asked for?** Default: no. A Versus game needs a Team on one side, and that Team has to want it.

**Q6. Who pays, and when?** Default: the price per player is shown on the Challenge and on the Game, and money changes hands at the field, as on every Game today.

**Q7. Should Challenges posted the old way be cut off at release?** Default: no, they run out within seven days. To cut them off, withdraw them in a migration and tell the Teams.

**Q8. Do Operators need the queue on the phone?** Default: web only.

**Q9. Should the hub show Competitions and the Season as hatched "coming" cards?** Default: no card until the section exists, so nothing on the hub is a dead end.

**Q10. Is "Maidan" right in English?** Default: "Maidan" in English and "الميدان" in Arabic, never "Al Maidan" and never translated, as the design has it.

**Q11. Should a request that sits unanswered warn anyone before it expires?** Default: no. It shows in the queue's New section, oldest start first, and expires an hour before its start.

**Q12. Should Requests and the hub's needs-you row cover both sports at once?** Default: they follow the sport the App is in, like every other list. A request Notification opens Requests in its request's sport.

**Q13. Is accepting a suggestion on one tap right, when declining asks first?** Default: yes. Accepting keeps the request alive; declining withdraws it.

**Q14. Should Temba read as masculine or feminine in Arabic?** Default: masculine, as the older catalog has it. One pass changes it.

**Q15. Should "Join a game" count Versus for a player who is on a Team but does not act for it?** Default: no. They can read the board but cannot accept.

## 7. Known gaps, left for later

- **Season and Competitions** are in the design and not built. Each needs its own spec.
- **A suggestion that only moves the Venue** still reads "a new time" on the hub, the request card and the Notification.
- **Operators are not told** when the Game of a posted Challenge is cancelled, and cannot take a posted Challenge down themselves.
- **A Team may hold two posted Challenges for the same start.** Nothing checks the overlap.
- **The Operator queue keeps a withdrawn or expired posted Challenge under Posted.**
- **Mobile back rows** are named for the page above ("Maidan", "Play") but go back one step in history, so a page reached another way returns there.
- **Mobile duplication:** the Rush list repeats the Games tab's list, and the request button repeats the Button primitive.
- **Copy:** "Squad of N" on the hub against "Roster" elsewhere; Notification sublines say "Teams" and "field" to a padel pair; `m.challenge.goToTeams`, `m.challenge.post.cta` and four more keys have no user left.
- **Not seen running:** the mobile App on a device, and the web pages signed in. The web previews under `/dashboard/design/maidan` are the only screens that were looked at.
