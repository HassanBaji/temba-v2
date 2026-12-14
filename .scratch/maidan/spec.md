# Maidan: spec

Status: first draft 2026-12-10, built in the same branch. Design: `.scratch/design/maidan/Maidan.html` (open it in a browser), its text in `.scratch/design/maidan/screens.md`, overview in `overview.webp`. Decisions and open questions: `decisions.md`. Tickets: `tickets.md`.

## 1. What changes

The owner's ask, 2026-12-10:

> Change the challenges to be almaidan, which will be the highlighted section in the nav bar, containing teams, play and other features. Almaidan will be a place for the verified games on temba, where games will be posted and players will be able to challenge each other through different game modes. All games will be posted by operator, and people can request games to be created, then the operator can agree with them and post games.

So:

1. The **Challenges** tab becomes **Maidan** (الميدان): the middle tab, always marked.
2. Maidan is a **hub**. It holds what needs the player, its sections (My team, Play, Requests) and an Actions sheet. Each section has its own page.
3. Everything played in Maidan is **posted by Temba** (an Operator). There are two **Game modes**: **Versus** (Team against Team) and **Rush** (join on your own).
4. A Team no longer posts a Challenge. It sends a **Challenge request**: a Venue and a start. An Operator agrees (or suggests another time, or declines), books the field and **posts** it. Other Teams see it only then.
5. A posted Challenge has a set Venue and start, so there is nothing to propose: the first eligible Team to **accept** it gets the Game.

Out of scope here, specified later (section 12): Competitions (tournaments and leagues), the Season table and points, Official Rank.

## 2. Terms

Added to `CONTEXT.md`:

- **Maidan**: the competitive side of Temba, where every game is posted by Temba. Arabic الميدان. Never translated to "arena" or "field".
- **Game mode**: a way to play in Maidan. Versus and Rush today.
- **Versus**: Team against Team. A Versus game on the board is a Challenge; accepted, it is a Challenge Game.
- **Rush**: join on your own. A Rush game is a Public Game (ADR-0122) with no Group, posted by an Operator.
- **Challenge request**: a Team's ask to Temba for a Versus game at a Venue and a start. Product copy says "request".
- **Accept**: a Team taking a posted Challenge. It creates the Challenge Game at once.

Amended: **Challenge** (posted by an Operator from a Challenge request, with a set Venue, start, optional Court and price; a Team may hold several), **Proposal** (only on Challenges posted before ADR-0125), **Challenge Game** (created by an accept as well as by a confirmed Proposal), **Rematch** (a Challenge request that names the Team to nudge), **Operator** (answers Challenge requests and posts Challenges).

"Verified games" in the owner's ask means games Temba posted. It is not a glossary term: "Verified" stays with Verified Group.

## 3. Data

Migration `0150`. Nothing existing is rewritten.

### 3.1 `challenge_requests` (new)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid pk | |
| `team_id` | uuid → teams, cascade | indexed |
| `sport` | `group_sport` | the Team's sport when asked |
| `status` | `challenge_request_status` | default `requested` |
| `requested_by` | uuid → user, restrict | who acted for the Team |
| `side_size` | int null | football only; 5, 6 or 7 |
| `level_min_tenths`, `level_max_tenths` | int null | Level wanted, as on a Challenge |
| `venue_id` | uuid → venues, restrict | the Venue asked for |
| `starts_at` | timestamp | the start asked for |
| `duration_minutes` | int | the sport's default at create |
| `note` | varchar(140) null | |
| `nudge_team_id` | uuid → teams, set null | Rematch |
| `suggested_venue_id` | uuid → venues, restrict, null | the Operator's suggestion |
| `suggested_starts_at` | timestamp null | |
| `suggested_at` | timestamp null | |
| `suggestion_accepted_at` | timestamp null | set when the Team accepts it |
| `handled_by` | uuid → user, set null | the Operator who last acted |
| `agreed_at`, `posted_at`, `declined_at`, `withdrawn_at`, `expired_at` | timestamp null | |
| `decline_reason` | varchar(280) null | |
| `challenge_id` | uuid → challenges, set null, unique | set when posted |
| `created_at`, `updated_at` | timestamp | |

`challenge_request_status`: `requested`, `suggested`, `booking`, `posted`, `declined`, `withdrawn`, `expired`.

Indexes: `(team_id)`, `(status, starts_at)` for the Operator queue, unique `(challenge_id)`. Check: `side_size` null or in (5, 6, 7); the two suggestion columns are set together.

### 3.2 `challenges` (posted terms)

New nullable columns: `venue_id` (→ venues, restrict), `court_id` (→ courts, set null), `starts_at`, `price_per_player_fils`. A Challenge is **posted** when `starts_at` is set; `venue_id` is set with it (check constraint). A posted Challenge has `status = open`, `expires_at = starts_at − 60 minutes`, empty `days`, `timings` and `exact_slots`, one `challenge_venues` row for its Venue, and `posted_by` = the User who requested it (the Operator is on the request, `handled_by`).

`challenges_team_open_uq` becomes partial on `status = 'open' and starts_at is null`: one open Challenge per Team still holds for the ones Teams posted; a Team may hold several posted ones.

### 3.3 `notifications`

New column `challenge_request_id` (→ challenge_requests, cascade, indexed). Eight new `notification_type` values, section 7.

## 4. Rules (`@repo/domain/challenge-request`)

- `CHALLENGE_REQUEST_MIN_LEAD_HOURS = 24`: a request asks for a start at least a day ahead.
- `CHALLENGE_REQUEST_MAX_DAYS_AHEAD = 30`.
- `POSTED_CHALLENGE_CLOSES_MINUTES = 60`: a posted Challenge can be accepted until an hour before its start. Posting and suggesting need a start later than that.
- `CHALLENGE_REQUEST_LIVE_CAP = 3`: a Team holds at most three live requests and open posted Challenges together.
- **Standing terms** of a request: the suggestion once the Team accepted it, or while it waits for an answer; otherwise what was asked.
- **Deadline**: standing start − 60 minutes. Past it, a request still `requested`, `suggested` or `booking` reads `expired` at once; the job stamps it and tells the Team.
- **Step** for the stepper: `requested` 1, `suggested` and `booking` 2, `posted` 3.

State machine:

```text
requested ──agree──▶ booking ──post──▶ posted
    │  ▲                │  ▲
 suggest               suggest
    ▼  │accept          ▼
suggested ──────────────┘
requested | booking ──post──▶ posted          (an Operator may post without agreeing first)
requested | suggested | booking ──decline (Operator)──▶ declined
requested | suggested | booking ──withdraw (Team)────▶ withdrawn
suggested ──decline the new time (Team)──▶ withdrawn
requested | suggested | booking ──deadline──▶ expired
```

## 5. API

One procedure per file. All new paths; none renamed.

### 5.1 `challengeRequests` (new router)

Shared loader `packages/api/src/challenge-requests/load-request-rows.ts` returns `ChallengeRequestRow` for every list. Its type is `ChallengeRequestRowInput` in `@repo/domain/challenge-request`:

```ts
{
  id: string;
  sport: "padel" | "football";
  /** Read-time: the status, or `expired` once the deadline passed. */
  state: ChallengeRequestState;
  team: { id: string; displayName: string };
  requestedBy: { id: string; name: string | null };
  sideSize: number | null;
  levelMinTenths: number | null;
  levelMaxTenths: number | null;
  durationMinutes: number;
  note: string | null;
  asked: { venue: { id: string; name: string; city: string | null }; startsAt: Date };
  suggestion: { venue: { id; name; city }; startsAt: Date; accepted: boolean } | null;
  /** What stands now: section 4. */
  terms: { venue: { id; name; city }; startsAt: Date };
  declineReason: string | null;
  rematchTeam: { id: string; displayName: string } | null;
  challenge: {
    id: string;
    state: "open" | "confirmed" | "expired" | "withdrawn";
    gameId: string | null;
    pricePerPlayerFils: number | null;
    court: { id: string; name: string } | null;
    opponent: { id: string; displayName: string } | null;
  } | null;
  createdAt: Date;
  updatedAt: Date;
}
```

| Procedure | Who | Input | Does |
| --- | --- | --- | --- |
| `listCreateOptions` (query) | signed in | none | The viewer's Teams that may request (padel with both players, football with five or more), each with `liveCount` and `canRequest`, what its review card shows and the Teams it played (Rematch); Venues per sport; `defaultDurationMinutes`; the rule numbers. Same shape as `challenges.listPostOptions` plus `liveCount`, `canRequest`. |
| `create` | acts for the Team | `teamId, sideSize?, levelMinTenths?, levelMaxTenths?, venueId, startsAt, note?, nudgeTeamId?` | Checks section 5.3. Writes the request, enqueues its expiry at the deadline, tells every Operator. Returns `{ id }`. |
| `listMine` (query) | signed in | none | `{ requests }` of the Teams the viewer acts for: live first, then closed in the last 30 days, at most 30. |
| `withdraw` | acts for the Team | `requestId` | From `requested`, `suggested`, `booking`. Tells Operators unless it was still `requested`. |
| `acceptSuggestion` | acts for the Team | `requestId, seen?` | `suggested` → `booking`. Moves the expiry. Tells Operators. |
| `declineSuggestion` | acts for the Team | `requestId, seen?` | `suggested` → `withdrawn`. Tells Operators. |
| `listForOperator` (query) | Operator | none | `{ requests, venues }`: every live request, plus posted and closed ones of the last 14 days; Venues per sport with their Courts. |
| `agree` | Operator | `requestId` | `requested` → `booking`. Tells the Team. |
| `suggest` | Operator | `requestId, startsAt, venueId?` | From `requested`, `booking`, `suggested`. The new terms must differ from the standing ones. → `suggested`. Moves the expiry. Tells the Team. |
| `post` | Operator | `requestId, courtId?, pricePerPlayerFils?, seen?` | From `requested`, `booking`. Reads the Team's rules again, writes the Challenge (3.2), its expiry job, links the request, tells the Team, and sends the Rematch nudge when one was asked. Returns `{ id, challengeId }`. |
| `decline` | Operator | `requestId, reason?` | From `requested`, `suggested`, `booking`. Tells the Team. |

Refusals: not acting for the Team is `FORBIDDEN`; a wrong state is `BAD_REQUEST` with the request's own copy; a missing request is `NOT_FOUND`. Every mutation locks the request row.

`seen: { startsAt, venueId }` is the Venue and start on the page the door was pressed from. A suggestion can be replaced, and a Team can take one, while that page is open; when `seen` is sent and no longer matches the standing terms, the door refuses ("This request has moved on. Refresh and try again.") and nothing is written. Both Apps send it; it is optional so that a client without it keeps working.

### 5.2 `challenges` (changed and added)

- **`accept`** (new): `{ challengeId, teamId }`. The Challenge must be posted and open. The caller acts for `teamId`; that Team passes the same gate as a Proposal (same sport, not the poster, shares no member, fields the Format, inside the Level wanted). A caller who also acts for the posting Team is refused (`FORBIDDEN`, "You act for both Teams, so someone else has to accept this challenge"), and their card of that Challenge lists no eligible Team. A card says why its viewer may not accept (`viewer.ineligibleReason`): a football player who acts for no Team of theirs reads `not_acting` ("Your captain accepts for your team"), anyone on the posting Team reads `own`, and only someone with no Team of the sport reads `no_team` and is led to create one. In one transaction it writes a confirmed `challenge_proposals` row carrying the Challenge's Venue, Court, start and price, so every reader of `confirmed_proposal_id` keeps working, then creates the Challenge Game exactly as a confirmed Proposal does. Both Teams are told ("It's a game: you play X"). Returns `{ gameId }`. Two Teams accepting at once: the row lock lets one through; the other reads "no longer open".
- The Game-creating core of `confirmProposal` moves to `packages/api/src/challenges/challenge-game.ts`, used by both doors.
- **`post`**: the procedure refuses (`PRECONDITION_FAILED`, "Temba posts challenges now. Request one in Maidan."). The plain `postChallenge` function stays for the Challenges that Teams already posted and their tests.
- **`propose`**, **`changeProposal`**: refuse a posted Challenge ("This challenge has a set time. Accept it instead.").
- **`withdraw`**: on a posted Challenge it also tells Operators, so the field can be released.
- **`teams.dissolve`**: refuses while the Team has a request still with Temba ("Withdraw this Team's challenge requests before dissolving it"), as it does for an open Challenge.
- **Cards** (`loadChallengeCards`, so `listOpen`, `listMine`, `byId`): each gains `posted: { venue, court, startsAt, pricePerPlayerFils } | null`. `listOpen` lists posted Challenges first, soonest start first.
- `challenge.expire` is unchanged; its Notification's subline reads for a posted Challenge.
- **Accepted, read back.** Nobody proposed or confirmed a posted Challenge, so its confirmed state says so. `challenges.byId` adds `game.posted: { requestedBy: { name, isViewer } } | null` and `games.byId` adds `challenge.posted: boolean`. The Challenge then reads "Accepted, now a game" with "Requested by" (the Team that asked) and "Accepted by" (the Team that took it); the Game reads "Posted by Temba for X"; and the Pitch or Court row ends "Booked by Temba" where a Game between two Teams says "Book it yourselves".

### 5.3 What `create` checks

The caller acts for the Team. Padel: the Team has both players and no `sideSize`. Football: `sideSize` is given and the Roster fields it. The Level wanted is a valid range. The Venue is live and offers the sport. The start is at least 24 hours ahead and within 30 days. The Team is under the cap of three. A Rematch names another Team of the sport that this Team has completed a Match against. The note is trimmed; empty is null.

### 5.4 `maidan` (new router)

- **`hub`** (query, `{ sport }`), type `MaidanHubInput` in `@repo/domain/maidan`:

```ts
{
  sport: "padel" | "football";
  team: {
    /** The viewer's Teams of the sport. */
    count: number;
    /** Oldest Team the viewer acts for, else the oldest they are on. */
    primary: {
      id: string; displayName: string; rosterCount: number; rosterMax: number;
      /** The other members, for a padel pair's "With Khalid". */
      otherMemberNames: string[];
      viewerActs: boolean;
    } | null;
    /** Teams of the sport the viewer acts for. */
    actingCount: number;
    /** Of those, the Teams with the players it takes to ask (padel both, football five). */
    askingCount: number;
    pendingInvites: number;
  };
  play: {
    /** Open posted Challenges of the sport, other than the viewer's Teams'. */
    versusOpen: number;
    /** Rush games still to start that the viewer can take a seat in: registration open, a seat free, not already in. */
    rushOpen: number;
    nextRush: { gameId: string; startsAt: Date; seatsLeft: number | null } | null;
  };
  requests: {
    /** Live requests and open posted Challenges of the viewer's Teams. */
    live: number;
    needsAnswer: number;
    /** The oldest unanswered suggestion. */
    suggestion: { requestId: string; startsAt: Date; venueName: string; teamName: string } | null;
  };
  /** Operators only: requests waiting for Temba. */
  operator: { waiting: number } | null;
}
```

- **`listRush`** (query, `{ sport }`): the Public Games with no Group of that sport that have not ended, soonest first, as Games hub rows (`HubListRow`), the viewer's own included.

## 6. Domain view models

Pure, in `@repo/domain`, `locale` last. Both Apps render only these.

- `maidan.ts`: `MAIDAN_SECTIONS`, `maidanHubView(hub, now, locale)` → `{ needsYou, sections, actions }`. A section is `{ key, title, lines: [string, string], target }`; an action is `{ key, title, line, section, target }`. `target` is a `MaidanTarget` each App maps to its own route: `team | team_home(teamId) | team_new | team_invite(teamId) | play | versus | rush | game(gameId) | requests | request_new | operator_queue`.
  - Sections: My team (padel: My pair) and Play always; Requests when the viewer acts for a Team of the sport. A player with no Team and a Team invite reads that the invite waits. Requests reads how many are open, then what needs an answer, else the invitation to ask, else what the Team lacks to ask.
  - Open counts are what the viewer could join: Versus counts only for someone who acts for a Team.
  - Needs you: an unanswered suggestion first; for an Operator, requests waiting.
  - Actions: Join a game; Take a seat in Rush (when one is coming up); Request a challenge (a Team the viewer acts for can ask); Add a player (football, acts, Roster not full); Start another pair (padel, has a pair); Create a team or pair (has none).
- `maidan-play.ts`: `maidanModesView(hub, locale)`: the two mode cards.
- `challenge-request-card.ts`: `challengeRequestCardView(row, now, locale)` → title, subline, stepper (three steps, each `done | current | todo`), footnote, `needsAnswer`, the Team's actions, and the closed line. `operatorRequestRowView(row, now, locale)` → the same facts with the Operator's actions.
- `challenge-request-form.ts`: form state, defaults and problems for the request form; `requestRematchDefaults`.
- `challenge-card.ts`: a posted card reads its day, time, Venue and price in place of preferences, and its action is Accept.

## 7. Notifications

| Type | To | Title | Subline | Lands on |
| --- | --- | --- | --- | --- |
| `challenge_request_received` | Operators | **Gooz FC** asked for a challenge | Agree, suggest another time, or decline. | Operator queue |
| `challenge_request_suggestion_accepted` | Operators | **Gooz FC** accepted the new time | Book the field, then post it. | Operator queue |
| `challenge_request_withdrawn` | Operators | **Gooz FC** withdrew their request | Release the field if you booked one. | Operator queue |
| `challenge_request_agreed` | the Team | Temba is booking your challenge | It goes on the board once the field is booked. | Requests |
| `challenge_request_suggested` | the Team | Temba suggested a new time | Accept it or decline. | Requests |
| `challenge_request_posted` | the Team | Your challenge is posted | Teams can accept it now. | the Challenge |
| `challenge_request_declined` | the Team | Temba could not book your challenge | Ask for another time. | Requests |
| `challenge_request_expired` | the Team | Your request ran out of time | Ask for another time. | Requests |

"The Team" is everyone who acts for it. Operator rows are `audience: "admin"`. The accept door reuses `challenge_proposal_confirmed`. `challenge_expired` keeps its type; for a posted Challenge its subline is "No team accepted. Ask for another in Maidan." `NotificationItem` gains `challengeRequest: { id } | null` and `challenge.posted`. The mobile App has no Operator queue, so the three Operator types have no link there.

## 8. Navigation

Order on both Apps: Home, Games, **Maidan**, Groups, Profile. Maidan is a solid block (ink with a paper swords icon; in dark a light block) lifted over the bar's top edge, on every tab. The other four keep the thin line above the active one. On Maidan its label turns dark and heavier.

Mobile routes (`apps/mobile/app/(app)/maidan/`, moved from `challenges/`):

| Route | Screen | Tab bar |
| --- | --- | --- |
| `index` | hub | shown |
| `team` | My team | shown |
| `play` | Play (modes) | shown |
| `play/versus` | Versus: Open and Mine | shown |
| `play/rush` | Rush games | shown |
| `requests` | Requests | shown |
| `requests/new` | request form | hidden |
| `challenges/[id]` | Challenge detail | hidden |
| `teams/*`, `players/*`, `series/*` | as before | shown |

Web routes, all under `/dashboard`:

| Route | Page |
| --- | --- |
| `/dashboard/maidan` | hub |
| `/dashboard/maidan/team` | My team |
| `/dashboard/maidan/play` | Play (modes) |
| `/dashboard/maidan/play/versus` | Versus: Open and Mine |
| `/dashboard/maidan/play/rush` | Rush games |
| `/dashboard/maidan/requests` | Requests |
| `/dashboard/maidan/requests/new` | request form |
| `/dashboard/maidan/challenges/[id]` | Challenge detail |
| `/dashboard/operator/requests` | Operator queue, behind the Operator gate |

Old links redirect: `/dashboard/challenges` → `/dashboard/maidan/play/versus` (`?tab=mine` kept, `?tab=teams` → `/dashboard/maidan/team`), `/dashboard/challenges/new` → `/dashboard/maidan/requests/new`, `/dashboard/challenges/:id` → `/dashboard/maidan/challenges/:id`.

Team pages keep their paths (`/dashboard/teams/new`, `/dashboard/teams/:id`) and light the Maidan item, as on mobile where they sit inside the Maidan tab. `/dashboard/teams` itself opens My team.

## 9. Screens

Copy is the design's unless marked. Padel says "pair" where football says "team".

- **Hub.** Sport eyebrow, "Maidan", "الميدان" beside it (in Arabic the title alone). Needs-you row with its button. "Sections" with the picture cards, two a row; a lone last card takes the full width. An "Actions" button above the tab bar opens the sheet "What do you want to do?"; each action has a small square in its section's colour, a title and one line. On web the actions are cards under the sections at desktop width.
- **My team.** Picture, title, then the viewer's Teams of the sport: record, last five, Roster count, each opening the Team's own page; pending invites to answer; "Create a team". The rank, points and Season rows of the design wait for the Season (section 12).
- **Play.** Picture, "Play", "Every game mode in Maidan. More get added here.", the buttons "Join a game" and "Request a challenge", then the two mode cards with their pictures: Versus ("Team against team", "5 challenges open") and Rush ("Join on your own", "3 games open").
- **Versus.** The Open board and Mine, as the Challenges tab had them, without Teams. A posted card reads "Fri 11 Dec, 9:00 PM", the Venue, the Format and the price; its button is Accept. Accept opens a sheet: the terms, a Team picker when more than one may accept, and "Accept, make it a game".
- **Rush.** The Rush games as Game cards; a card opens Game details. Empty: "No Rush games yet. Temba posts them here."
- **Requests.** Picture, "Requests", "Ask for a time and a place. Temba books the field, then posts it.", "Request a challenge", then "Open" with a card per live request: title, line, the stepper Requested, Booking, Posted (done solid, the rest hatched), and either the two buttons of a suggestion ("Decline", "Accept the new time") or the footnote ("With Temba. Other teams see it once the field is booked and it is posted."). Below, "Earlier" with the closed ones. A card's menu withdraws it.
- **Request a challenge.** Team (when more than one), Format (football), Venue, day and time, Level wanted, a note, then review and "Send to Temba".
- **Operator queue** (web). Sections New, Waiting for the team, Booking, Posted, Closed. A row shows the Team, the terms asked and standing, the Format, the Level wanted, the note and who asked. Actions: Agree, Suggest another time (day, time, Venue), Post (Court, price per player), Decline (reason).

## 10. Colour

Black and white stays the rule for chrome. A section picture is data, like a Mark coin (ADR-0126): each section has one picture in two colours taken from the Mark coins, `@repo/design-tokens/maidan`. The same colour marks the section's actions as a small square. Nothing else on these screens takes colour. The mode pictures are black and white.

## 11. Challenges posted before this

They keep working until they run out (seven days): the Proposal doors, the detail and Mine are unchanged for them. Nothing new can be posted the old way. Retiring the Proposal doors and screens is a later ticket.

## 12. Later

- **Season**: the Versus table, points (3, 1, 0; best three results a week; the same opponent counts twice), days left, the Team's standing on My team and the hub. Needs the Official Rank decision (rating-redesign U4, ADR-0065).
- **Competitions**: tournaments and leagues run by Temba, joined by a Captain for the Team.
- "Name Thursday's squad" in Actions; "Join with a code"; the Operator queue on mobile; an Operator posting a Rush game from Maidan (today: Create Game, "No group").
- Retire Proposals.
