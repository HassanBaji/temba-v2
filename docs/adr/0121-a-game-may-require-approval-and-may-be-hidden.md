# A Game may require approval, and a Group's Game may be hidden

**Status:** accepted. Extends ADR-0057 (the Requests queue and the seat a request carries) and ADR-0087 (Waiting requests). Amends one line of ADR-0057: `games.acceptInviteLink` may now answer `requested`. Amended by ADR-0127: the registered players may approve a Game join request together.

An Organizer had two ways to shape who plays a Game: the Game Level range and the Group's own door. Neither covers the two things Organizers ask for most. One is to say yes or no to each player before they take a seat. The other is to run a Game for a few people in a larger Group without the rest of the Group seeing it and joining.

## Decision

Two settings on a Game, both off by default, chosen at create (Game and Social) and changeable from Edit Game through `games.updateJoinSettings`.

### Game approval

- **`games.requires_approval` turns the self-serve doors into a request.** `games.register`, `games.registerSeat`, `games.registerWithPartner` and `games.acceptInviteLink` write a **Game join request** instead of seating the caller, and answer `requested`. Nothing else about the call changes, so every join screen keeps its one button.
- **A request keeps what was asked for**: the seat (a padel Position, or a football role and position), the side asked for on an Alone-only Social, the partner named in a Partner registration, and the Invite link it came through. Stored in `game_join_requests`, one row per Game and User.
- **Approving seats the requester as their own door would have.** The held Position if it is still free, else any free one on that side, else anywhere, else the Waitlist: the same best effort as a Seat hold (`seatRequesterOnGame`). A pair is seated together on a fully vacant side and is never waitlisted. A request that came through the Game's Invite link also opens the Group door, since whoever approves is a Group approver of a Group Game. An approval that could seat nobody still stands, and the requester may then take a seat themselves.
- **Whoever an Organizer chose is not asked again.** The Game's Organizers, a User with a live Lookup invite, a User holding a Game Level waiver, and a User whose Game join request was approved take a seat without a request. An Organizer's add never asks. One rule, `userClearedToJoin`, answers this for every door.
- **Approval is each player's.** A Partner registration asks unless both the caller and the partner they name are cleared, so a cleared player does not bring an unapproved partner in. The request names the partner, and approving it seats both.
- **The Level range is asked first, through its own request.** A User outside it is refused as before and sends a Game Level range request. Approving that waives the range and clears approval at once, so nobody is asked twice.
- **Requests wait in the queue that already exists.** A Game join request is a fourth kind of Waiting request (`game_join`), so it shows on Home, Notifications, All requests and the Game's Requests queue with the same Approve, Decline and Undo. `games.approveJoinRequest` and `games.rejectJoinRequest` are its doors; the requester may take a waiting request back with `games.withdrawJoinRequest`, and may ask again after a decline.
- **Both sides are told**: `game_join_requested` to the Game admins, `game_join_approved` and `game_join_declined` to the requester.
- **A kick takes the approval back.** A kicked player's request row is removed, and so is their Game Level waiver, since on such a Game the waiver clears approval too. They ask again rather than walk back in. A player who leaves keeps both.
- **Turning approval off admits nobody.** Requests still waiting stay in the queue until answered, as on a Group. The requester gets the join action back at once, and taking a seat settles their request.
- **Not on a Game that registers complete Teams**, where a join is a Team's and a request is one User's. No such Game is created today.

### Hidden Game

- **`games.is_hidden` leaves the Game off every Game list** for anyone who is not one of its Organizers and holds neither a seat nor a Waitlist place on it: My Games, the Public tab, the Group page's upcoming Games, a Group's next Game on the Groups list and a Series' next Edition. Lists built from Matches (Standing, Match history, the Group's Played list) are unchanged: once played, a Hidden Game reads like any other.
- **Its join doors are the Invite doors and an Organizer's add.** Register is refused (`FORBIDDEN`) to everyone except its Organizers, a User an Organizer already chose, and the holder of one of its Invite links. The Invite link works as on any Game, and any player on the Game may still mint one (ADR-0110).
- **The Game page still opens for whoever could already see the Game.** A Group member who is sent the page sees it with no join action and a line saying it is invite only. Hiding is about discovery and the join door, not about access to a page someone was given.
- **Only a Group's Game can be hidden.** A Public Game exists to be found, and a Booking Game or Challenge Game is already off every list but its players'.

The two settings combine: a Hidden Game that requires approval turns its Invite link into a request.

**Considered options**: reusing `game_level_range_requests` for both asks (its approved row is a Game Level waiver, which a join approval is not, and its copy and Notifications speak of the Level range); a separate `games.requestJoin` procedure that every join screen would call instead of its own door (about twenty call sites across two Apps would each choose a door, and one that chose wrong would seat nobody and say why only in an error); hiding the Game page itself from Group members (a player who shares the page would send a dead link, the problem ADR-0110 fixed); counting waiting requests against capacity (a declined or lapsed request would need releasing, as ADR-0057 found for Seat holds).

## Consequences

- New table `game_join_requests` and enum `game_join_request_status`; `games` gains `requires_approval` and `is_hidden`; three Notification types.
- `games.register`, `games.registerSeat` and `games.registerWithPartner` answer `requested` beside `waitlisted`. `games.acceptInviteLink` gains the outcome `requested`, only on a Game that requires approval; ADR-0057 had kept that procedure from ever turning into a request. The mobile App is not released yet, so no client meets an outcome it does not know.
- `games.registerWithPartner` takes an optional `inviteToken`, which opens a Hidden Game to the link's holder.
- `games.byId`, the hub rows and `games.previewInviteLink` carry `requiresApproval`, `isHidden`, `viewerNeedsApproval` and the viewer's own request.
- A Game join request is listed among Waiting requests only while its Game has not started, like a Level range request.
- A Game Level range request on a Hidden Game is open only to whoever may register on it, so the Level range is not a second way in.
- Not built: a Hidden Social that takes partners only cannot be joined from its Invite link. The link sends the holder to the Game page to pick a partner, and that page does not know the link brought them, so it offers no join action. Until the partner step carries the link, an Organizer adds the players.
- A request does not hold its seat against other players: the seat may go before the Organizer answers, and the approval falls back as above.
