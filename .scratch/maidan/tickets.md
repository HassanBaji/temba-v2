# Maidan: implementation slices

Status: built on `claude/tender-brahmagupta-5q9upz` on 2026-12-10, straight from `spec.md`. **Not published to Linear**: nobody asked for tickets, and the work was done in one branch. This file records the slices as they were built, so they can be published, reviewed or split into pull requests. Decisions: `decisions.md`. ADRs: 0125 and 0126.

Every slice ships with its tests, its strings in `en/` and `ar/`, and passes `pnpm exec turbo run typecheck lint test`.

```text
MD-1 ─▶ MD-2 ─▶ MD-4 ─▶ MD-6 ─▶ MD-8
   │       └──▶ MD-5 ─▶ MD-7 ─▶ MD-9
   └──▶ MD-3 ──────────▶ (MD-6, MD-7)
MD-10 (docs) follows all of them
```

---

## MD-1. The ground: Challenge requests, posted Challenges, tokens

**Outcome.** The database, the rules and the picture data exist; nothing a player sees changes.

- Migration `0150`: `challenge_requests`, the posted terms on `challenges` (`venue_id`, `court_id`, `starts_at`, `price_per_player_fils`), `challenges_team_open_uq` narrowed to Challenges with no set start, `notifications.challenge_request_id` and eight Notification types.
- `@repo/domain/challenge-request`: the statuses, the four numbers, standing terms, the deadline, read-time state, who may do what in each state, and the row type every list returns.
- `@repo/domain/maidan`: sections, Game modes, `MaidanTarget`, the hub's input type.
- `@repo/design-tokens/maidan`: the five section pictures (two sports where they differ), the two Game mode pictures, the section colours.
- `notify-challenge-request.ts`: the eight emitters. Empty `challengeRequests` and `maidan` routers mounted.

**Acceptance.** The migration applies on a fresh database and on one with Challenges in it. The foreign-key index test and the enum parity check pass. Two posted Challenges of one Team can coexist; two Team-posted ones still cannot.

## MD-2. A Team asks and Temba answers (API)

**Outcome.** The whole request life works through the API: ask, agree, suggest, accept or decline the new time, post, decline, withdraw, expire.

- `challengeRequests.listCreateOptions`, `create`, `listMine`, `withdraw`, `acceptSuggestion`, `declineSuggestion` for whoever acts for the Team; `listForOperator`, `agree`, `suggest`, `post`, `decline` behind the Operator check.
- `challenge-request.expire` job: enqueued at the deadline, moved when the standing terms change, removed when the request closes.
- `teams.dissolve` refuses while a request is still with Temba.
- The seed opens every Challenge through a request an Operator posted. The signed-in persona meets each state: a declined request, another time to answer, one still with Temba, one being booked, a posted one of his own Team, two of other Teams for his to accept (one a Rematch addressed to his pair), and one already accepted that is a Game in four days. Only the two Rematches already played are Challenges the Teams posted themselves.

**Acceptance.** Spec sections 4 and 5.1 to 5.3, each rule with a test against PGlite: the 24 hour and 30 day bounds, the cap of three, every state transition and every refused one, the Operator gate on each Operator door, the job's schedule after each move, each Notification's recipients, and a request that reads `expired` before the job stamps it.

## MD-3. A Team accepts a posted Challenge (API)

**Outcome.** The first eligible Team to accept a posted Challenge gets the Challenge Game.

- `challenges.accept`; the Game-creating core shared with `confirmProposal` in `challenges/challenge-game.ts`. A User who also acts for the posting Team is refused and their card lists no eligible Team: nobody settles a Challenge for both sides.
- A card says why its viewer may not accept. A football player who acts for no Team of theirs reads "Your captain accepts for your team" (`not_acting`), anyone on the posting Team reads "Your Team's challenge", and only someone with no Team of the sport is led to create one.
- `challenges.post` refuses everyone; `propose` and `changeProposal` refuse a posted Challenge; `withdraw` tells Operators when the Challenge was posted.
- Cards (`listOpen`, `listMine`, `byId`) carry `posted`; the board lists posted Challenges first, soonest start first.
- `maidan.hub` and `maidan.listRush`.

**Acceptance.** Spec sections 5.2 and 5.4. A padel accept seats both pairs; a football accept opens two empty sides and schedules the squad reminder. Two accepts at once: one Game, one refusal. A Team that shares a member, is outside the Level wanted or cannot field the Format is refused with the reason. Every existing Challenge test still passes unchanged.

## MD-4. View models and copy (domain, i18n)

**Outcome.** Both Apps can render Maidan from `@repo/domain` alone.

- `maidanHubView`, `maidanModesView`, `maidanTeamView`, `challengeRequestCardView`, `groupMyRequests`, `operatorRequestRowView`, `groupOperatorQueue`, the request form's state and problems, `versusSegments`, the posted variants of the Challenge card, detail and Mine, `postedAcceptView`.
- Notification copy for the eight types and the posted reading of `challenge_expired`; email destinations; `NotificationItem.challengeRequest`.
- Copy that sent a player to "Challenges" or told a Team to post now says Maidan and "request".

**Acceptance.** Spec sections 6, 7 and 9, in English and Arabic; every count through `plural`; key parity holds.

## MD-5. Navigation: the marked tab and the route move (mobile, web)

**Outcome.** The Challenges tab is Maidan on both Apps, in the middle and always marked; every old link still lands.

- Slot `challenges` → `maidan`, order Home, Games, Maidan, Groups, Profile, the `ink` block lifted over the bar (ADR-0126).
- Mobile routes moved under `app/(app)/maidan/`; web pages under `/dashboard/maidan/`; redirects for `/dashboard/challenges*`.
- `MaidanPicture`, `ModePicture`, `SectionSquare` on both Apps; a dev-only preview of the pictures.

**Acceptance.** Spec section 8. Tab titles in both languages; the bar hides on the request form and the Challenge detail; path helper tests cover every moved route and every Notification type.

## MD-6. Mobile: the hub, My team, Play, Versus, Rush

**Outcome.** A player on the phone lands on the hub, opens each section, and reaches the board and the Rush games.

**Acceptance.** Design rows 1, 2b, 2d, 3a, 3b, 7a to 7d without the Season parts. The Actions sheet lists what `maidanHubView` returns and each action opens its target. The mobile design rules hold: only section pictures and their squares carry colour.

## MD-7. Web: the hub, My team, Play, Versus, Rush

**Outcome.** The same on the web, with the actions on the page at desktop width, and a fixture-fed preview at `/dashboard/design/maidan`.

**Acceptance.** As MD-6, plus the preview renders every hub state with no query.

## MD-8. Mobile: Requests, the request form, Accept

**Outcome.** Whoever acts for a Team asks Temba for a Challenge, follows it through Requested, Booking and Posted, answers a suggested time, and accepts another Team's posted Challenge.

**Acceptance.** Design row 3c; spec section 9. The old post form is gone and nothing calls `challenges.post`. A Challenge posted the old way still shows its Proposals.

## MD-9. Web: Requests, the request form, Accept, the Operator queue

**Outcome.** The same on the web, plus the queue where an Operator agrees, suggests, posts and declines.

**Acceptance.** As MD-8. `/dashboard/operator/requests` is behind the Operator gate and linked from Settings; each action's dialog validates before it sends; a fixture-fed preview shows the pages and the queue.

## MD-10. Records

`CONTEXT.md` (Maidan, Game mode, Versus, Rush, Challenge request, Accept, Section picture; Challenge, Proposal, Challenge Game, Rematch, Team, Operator amended), ADR-0125, ADR-0126, the mobile design rule for section pictures in `CLAUDE.md`, this folder.

---

## Later, not built

- The Season (table, points, days left) and Competitions (tournaments, leagues): each needs its own spec.
- "Name Thursday's squad" as a hub action; "Join with a code".
- An Operator creating a Rush game from inside Maidan; the Operator queue on mobile.
- Tying a post to a Court Booking.
- Telling Operators when a posted Challenge runs out with no Team, so the field can be released. Today the queue's row says so; nobody is notified.
- A single player asking for a Rush game (Q4), and an Operator posting a Versus game nobody asked for (Q5).
- Retiring the Proposal doors and screens once the Challenges posted the old way have run out.
