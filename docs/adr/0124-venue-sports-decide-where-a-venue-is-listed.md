# Venue sports decide where a Venue is listed

**Status:** accepted. Amends ADR-0037: a Court still has one sport, but a Venue no longer offers "the sports its Courts have".

ADR-0037 read a Venue's sports off its Courts and rejected a Venue-level list as a second source of truth. In use the Courts turned out to be the wrong source. A padel Game listed every live Venue, football pitches included, because a Venue with no Court on record still had to be pickable. A football Game listed only Venues with a football Court, so a pitch that had not entered its Courts yet could not be picked. Which Venues showed for a sport depended on how complete each Venue's Court list was, not on what the Venue is.

## Decision

- **`venues.sports`** is `group_sport[]`, not null, default `{padel}`: padel only, football only, or padel and football. Stored with each sport once and padel first, which a check constraint holds. Same enum as `courts.sport` and `user.sports`.
- **An Operator sets it**, at `venues.create` (optional `sports`, padel only when omitted) and through `venues.setSports`. A Venue manager reads it and does not change it: it decides where the Venue is listed across Temba, like the partner mark.
- **Every list of Venues for a sport reads Venue sports, never Courts**: the Venues a Game may be created at (`games.listCreateVenues`, for a Group's sport and for a Public Game, which any Venue offering its sport may host since ADR-0122), the Venues a Challenge may name or be proposed at, and the Venues a Customer may book (which still needs a Court of the sport, since a Booking reserves one).
- **The doors that refused a Venue without a Court of the sport now refuse by Venue sports**: a Public Game's Venue (`games.create`) and a Challenge's or Proposal's Venues. A Group's Game is not refused at create: the picker is its gate, a Club Group's Games stay at its linked Venue whatever its sports, and a Game already held somewhere stays editable there.
- **A Court's sport must be one of its Venue's sports.** `venues.addCourt` and `venues.setCourtSport` refuse another, and `venues.addCourt` defaults to the Venue's first sport. `venues.setSports` refuses to drop a sport the Venue still has Courts for. So the two cannot drift apart, which was ADR-0037's objection to a Venue-level list.
- **Court sport keeps its job.** On a Venue with both sports it says which Courts a padel Game and which a football Game may pick; Bookings, Pricing rules and Closures still attach to a Court.

**Considered options**: keeping the Court as the source and requiring at least one padel Court before a Venue shows for padel (every Venue without a Court list would drop out of padel, most of the catalog); a three-value enum `padel | football | both` (a third sport would need new values for every combination, and `sport = any(sports)` is the query every list wants); letting Venue sports and Court sport vary freely (a padel-only Venue could hold a football Court nobody can reach).

## Consequences

- Migration `0149_venue_sports` adds the column and starts each Venue from its Courts: football only when all its Courts are football, both when it has Courts of both, padel only otherwise. `pnpm --filter @repo/api db:tag-venue-sports` then tags the Venues on the Bahrain football pitch list football only and every other Venue padel only, leaving a Venue whose Courts disagree for an Operator.
- A padel Game no longer lists football-only Venues, and a football Game lists a football Venue that has no Court on record.
- `GameCreateVenueOption` gains `sports`; the Venue readers (`venues.list`, `venues.byId`, `venues.managedById`) return it.
- Linking a Group to a Venue does not check the Group's sport against Venue sports, and `games.create` does not refuse a Group's Game at a Venue outside its sport. Both can be tightened later without a schema change.
