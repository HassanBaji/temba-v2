# A Verified Group's Game may be shown in Public, and only an Operator creates a Public Game

**Status:** accepted. Amends ADR-0071 (who creates a Public Game, where it is held and when it counts), ADR-0035 (how a new player takes a seat on a Verified Group's public Game), ADR-0057 (where a Seat hold may come from and how long it lives) and ADR-0121 (which Games may be hidden).

The Public tab had one kind of Game on it: a Game with no Group, at a Partner Venue, that any User could create. Two things were wrong with that. Most Games worth finding are a Group's own weekly Game, and its Organizers had no way to put it where a stranger looks. And a Game with no Group, created by anyone, has nobody behind it who answers for the Venue, the level or the result. The create flow also hid the choice: Public game was one more chip in the list of Groups, and nothing said what picking it changed.

## Decision

Create Game asks **who the Game is for** before anything else, and every other rule follows from the answer.

### A Public Game

- **Only an Operator creates one.** `games.create` with no Group refuses anyone else (`FORBIDDEN`). The clients read Clerk's `publicMetadata.operator` to decide whether to offer the choice; the procedure reads the session, which is the check. This is "for now": the rule sits in one place (`createPublicGame`) so it can be loosened later.
- **Any Venue that offers the sport hosts one.** The Partner Venue is no longer a condition, since whoever creates the Game is Temba staff. The Venue must still have a live Court of the Game's sport.
- **It counts for Temba Level only at a Partner Venue.** `ratingFlagsAtCreate` stores `rated` from the Venue's partner mark. Elsewhere it is Unrated, and the App calls it a friendly. ADR-0071's confirmation rules (one account holder from each side, 24 hours, nobody's confirmation final) are unchanged and apply where it counts.
- **It needs a Game Level range, both ends.** Anyone on Temba can take a seat, so the range is the only thing that shapes who does. The submit rules in `@repo/domain/create-game-submit` and `games.create` both refuse one without it.

### A Group's Game shown in Public

- **A Verified Group's Game may be shown in Public too.** `isPublic` together with `groupId` on `games.create` and `games.createTournament`. A Group that is not Verified is refused, as ADR-0035 already had it. The Game stays the Group's Game in every other respect: its Rating scope, its Organizers, its Standing.
- **A new player takes a seat by joining the Group.** `games.joinGroupFromPublicGame` is the door. The Register doors (`games.register`, `games.registerSeat`, `games.registerWithPartner`) refuse a User who is not a member, where before they seated them. The Game's Invite link keeps its own rules (ADR-0057, ADR-0110).
- **The Organizer chooses how new players get in**, per Game: `games.new_players_ask`, on by default.
  - **Ask me first**: the door writes a Group join request with source `public_game` that names the Game. "Join the group and play" adds a Seat hold; "Just join the group" does not. Either way the request waits in that Game's Requests queue and in Waiting requests, and approving it is the approval a Seat hold already had: the requester becomes a member and is seated best effort.
  - **Join straight away**: the door makes the caller a member at once and, when they asked to play, seats them best effort (any vacant seat, a full Game's Waitlist, no seat where Game approval or the Level range still stands between them and one).
- **A Seat hold from Public lasts until the Game starts**, not 24 hours. The screen tells the requester the seat is held until the Organizers answer, and a Public listing is found days ahead, so a 24-hour hold would lapse before most answers. A Game with no start time keeps the 24 hours.
- **A Game shown in Public cannot be a Hidden Game.** Switching Public on clears Hidden in the draft, and both create procedures and `games.updateJoinSettings` refuse the pair.
- **`games.byId` answers `publicDoor`** for a signed-in viewer who is not a member: the Group, whether it asks, who is asked and the viewer's pending request. Hub rows carry `newPlayersAsk`, so a card on the Public tab says "Organizer approves" or "Join straight away".

### Creating from inside a Group

A flow started from a Group shows that Group as a row that cannot be changed, and does not offer the Public game choice. A Club Group's Venue is shown the same way, since its Games are played there (`games.listCreateVenues` already answered `locked`).

**Considered options**: letting a new player register directly on a Group's public Game, as before (the Group then fills with players its Organizers never saw, and the player never sees the Group's next Game); a new table for requests from Public (a Group join request with a Seat hold is already exactly this, with its queue, Notifications and Undo); a Group-wide setting for how new players get in (`groups.require_approval` exists, but an Organizer wants an open door for one quiet Tuesday and a closed one for the full Friday Game); keeping the Partner Venue rule for an Operator's Public Game (it leaves football, which has few partner Venues, with almost nowhere to play); storing "counts" as its own column (`games.rated` already means it).

## Consequences

- `games` gains `new_players_ask`; `group_join_request_source` gains `public_game`. Migration `0147`.
- New procedure `games.joinGroupFromPublicGame`. `games.create` and `games.createTournament` take `newPlayersAsk`. No procedure path is renamed.
- A Public Game created before this ADR keeps the `rated` value it was created with. Existing public Games on Verified Groups ask new players first, the column's default.
- `games.listCreateVenues` with `publicGame` lists every Venue of the sport, partner Venues first, each row saying whether it is one.
- New catalog `publicGames` in `@repo/i18n`; the audience rules and their copy are pure in `@repo/domain/game-audience`.
- The Public tab's cards name where a Game comes from (its Group, or Public game) and how a new player gets in.
- The new screens say "rating" and "verified venue" where the glossary says Level and Partner Venue. That is the design's wording for players, kept in the catalog only; code and docs keep the glossary terms.
