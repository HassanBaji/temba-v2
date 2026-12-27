# A Game's registered players may approve a join request by a unanimous vote

**Status:** accepted. Amends ADR-0121 (Game approval), which left every Game join request to the Organizers.

On a Game that requires approval, a request waited until an Organizer answered it. The players already on the Game are the ones who will play with the requester, and they could neither see the request nor let them in while the Organizer was away.

## Decision

- **Two ways in.** An Organizer's answer decides at once, as before. Without one, the request is approved when every registered player approves it.
- **The voters are the registered players with an account, Organizers left out.** An Organizer who plays already decides alone, so counting them would mean the players never get anywhere without them. An Unclaimed player and a Guest player cannot answer, so nobody waits for them. A Waitlist entry has no vote.
- **The vote is counted on the roster as it stands.** A player who joins while a request waits is asked too. A player who leaves or is kicked no longer counts, and the votes are counted again then, so a request that only waited for them is approved. A Game with no voter left never approves by itself.
- **A no stops the vote, not the request.** The players can then no longer let the requester in, and the request keeps waiting for an Organizer. Only an Organizer's decline ends it and tells the requester. Clients say that a player said no, never who.
- **The same doors.** `games.approveJoinRequest` and `games.rejectJoinRequest` take a player's answer as a vote. Approve answers `seated: "voting"` while others still have to approve. The vote that passes seats the requester exactly as an Organizer's approval does, and is recorded as the decider.
- **Players do not open a Group its Organizers guard, and do not waive a Level range.** A request from a Game Invite link that would also bring the requester into a Group that requires approval stays with the Organizers. Where the link would have opened the Group by itself, so does the vote.
- **A new ask is a new vote.** Asking again after a decline, or naming another partner, clears the votes.
- **Players see what they decide.** A request waiting for a player's vote is one of their Waiting requests, and they get `game_join_requested` with the `player` audience. The Game's Requests queue shows registered players every waiting request, how many approved and who has not answered.
- **The invite message names who is waiting for approval.** Under the roster and the waiting list, for anyone who may read the requests: the Organizers and the registered players.

**Considered options**: counting an Organizer who plays among the voters (the literal "all registered players", but then nobody joins without the Organizer, which is what this fixes); a majority (one player who minds has no say); a player's no declining the request (one player could turn anyone away in the Organizer's name); a vote on Game Level range requests as well (the range is the Organizer's own rule, and waiving it stays theirs).

## Consequences

- New table `game_join_request_votes`, one row per request and User.
- On a Game with one player besides the Organizer, that player's approval is enough.
- `games.byId` returns `pendingJoinRequests` to registered players while registration is open, each with its `vote`.
- An Organizer who lowers players allowed moves players to the Waitlist without counting the votes again; the Organizer or the next vote settles what waits.
- Not built: changing a vote once it is sent. An answer is sent as it is given (ADR-0128), and an Organizer can always decide.
