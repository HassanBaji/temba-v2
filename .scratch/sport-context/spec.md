# Sport context

Padel and football are two worlds inside one App. The account, the profile header, marks,
notifications and payments are shared. The **Sport context**, the one sport the App is in on this
device, reshapes Home, Games, Groups, Challenges and standings. Football comes first.

Design: the owner's "Sport context" canvas (sections 01 to 07), December 2026. Decision:
[ADR-0124](../../docs/adr/0124-the-app-is-in-one-sport-at-a-time.md), amended by
[ADR-0127](../../docs/adr/0127-the-player-switches-sport-from-every-main-screen.md).

## 1. The rule

Pure in `@repo/domain/sport-context`; copy in the `sportContext` catalog of `@repo/i18n`.

- **Order.** Football, then padel (`SPORT_CONTEXT_ORDER`), wherever the two are listed for the Sport
  context: the switcher sheet and the Profile segment. `SPORTS` keeps its order for everything else.
- **Your sports.** The User's Sports played, plus the sport of every Group they belong to
  (`sportContextSports`). Joining a padel Group is enough to gain padel: nothing to set up. A User
  with no Sports played and no Group has both.
- **The active sport.** The sport stored on this device when it is one of the User's sports, else
  the first of them (`activeSport`). It no longer opens on the sport of the next Game.
- **One sport, no affordance.** A User with one sport sees its name as a plain title: no switch
  square, no sheet, no Profile segment.
- **Switching by hand.** From every main screen (ADR-0127). The sport name in the header of Home,
  Games, Groups and Maidan opens the "Your sports" sheet, and so does the one on Versus and Rush. The
  Profile segment switches directly. The tab bar does not move.
- **Switching automatically.** Opening something that belongs to the other sport (a Game, a Group, a
  Team, a Challenge, or an Invite link to one) puts the App in that sport and says so once:
  "Switched to Football", a toast with no button, gone after a few seconds (`sportOnOpen`). Reading
  Notifications does not switch.
- **Per device.** The active sport is stored on the device, like Appearance. It is not on the
  account.

## 2. Screens

Every screen keeps the features it has today. The Sport context replaces each screen's own sport
filter.

### Home

1. **Header.** The sport coin, the date, the sport name as the title, the bell. With two sports the
   name carries a small switch square and the whole left side opens the sheet. The User's name and
   photo leave Home; they are the Profile header.
2. Requests and the Profile checklist, as today.
3. **Up next.** Only the active sport's Games and Bookings. The list ends with "All football games"
   or "All padel games", which opens the Games tab.
4. **The card's who band draws the sport.** Football: the pitch, one half a side, a chip per player
   and a hatched chip per open seat. Padel: the court, two seats a side either side of the net, a
   hatched seat when open. Before football teams are made, the pool bar stays.
5. Latest, as today.
6. **Rating.** Football: the **Group tier** card when the User is in a tier Group (the big number is
   their Tier points in the first Group of `ratings.myGroupTiers`, then the fish and place, then one
   row per other tier Group; a Provisional Group is hatched with its games of five). A football
   player with no tier Group keeps the Level card. Padel: the Level card.
7. Last 10, Stats and Standing of the active sport, as today.
8. The inline sport switch under Latest is removed.

### The "Your sports" sheet

One row per sport, football first: glyph, name, "3 groups", the headline rating on the right (the
Tier points of the lead tier Group with "group tier", else the OVR with "OVR"; on padel the band
with "level 3.1"), and a tick on the active one. Footer: "Your profile, marks, notifications and
payments are the same in both."

### Games, Groups, Challenges

- The header carries the sport above the title: the glyph and the name, muted. With two sports it
  also carries a small switch chevron and opens the "Your sports" sheet; the player stays on the
  screen, which redraws in the other sport.
- **Games.** My games, Public and History list only the active sport. The All, Padel, Football
  filter row is removed. The empty state names the sport ("No padel games coming up.").
- **Groups.** Your groups and Public groups list only the active sport. The public sport filter is
  removed.
- **Challenges.** The Open board, Mine and Teams list only the active sport. The board's sport
  filter is removed.

### Profile

- The header, the marks cabinet and Latest are the player's and mix both sports.
- With two sports, a Football and Padel segment (football first) swaps the rating layers. It shows
  the active sport, and choosing the other switches the App. It needs both sports set up: a sport the
  User has only through a Group has nothing on the Profile yet, so there the switch is on the other
  tabs.
- Opening a Group from the other segment switches the App, as any Group does.
- Official rank stays the hatched slot: it is reserved (ADR-0065).

### Notifications

One inbox in time order. Each row that belongs to a sport carries a small square with the football
or the racket on the corner of its leading tile; account rows carry none. The sport is the Game's,
else the Level's, else the Group's.

### A Game's top bar

The bar title is the sport coin and the sport name, so the player sees which world they are in
before going back.

## 3. Colour

The sport coin is a flat coin, green for football and a gold ball for padel, the green and gold of
the marks coins. It appears in the Home header and on a Game's top bar only (ADR-0124). Everything
else stays black and white: the glyph squares, the segment and the sheet use the glyphs in ink.

## 4. Not in this spec

- Official rank and Official tournaments (reserved, ADR-0065): the design's "#3 Gooz FC, Division 1"
  and "#12, 430 points" are not built.
- Minutes and MOTM stats, the Tier points trend and the "Shark at 1,400" bar: a Tier band is a
  place, not a threshold (ADR-0067), and no read returns a Tier points trend yet.
- Venue administration and the Venue console.

## 5. API

No procedure path changes. Additive only: `notifications.list` items carry the Group's sport where
they do not already.
