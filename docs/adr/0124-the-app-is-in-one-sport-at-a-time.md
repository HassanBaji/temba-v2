# The App is in one sport at a time

**Status:** accepted. Amended by
[ADR-0127](./0127-the-player-switches-sport-from-every-main-screen.md): the player switches from every
main screen, not Home only. Spec: `.scratch/sport-context/spec.md`. Amends
[ADR-0085](./0085-home-up-next-is-a-lifted-card-and-shows-only-your-sports.md): Home no longer opens
on the sport of the next Game and has no inline sport switch.

Every screen chose its sport on its own. Home had a switch that opened on the next Game's sport,
Games and Groups each had an All, Padel, Football filter, Challenges had a board filter and the
Profile had chips. A player in both sports set the same thing four times, and nothing said which
sport a list was showing. The owner's design makes padel and football two worlds inside one App.

## Decision

- **One Sport context per device.** The App is in one sport. Home, Games, Groups, Challenges and the
  standings on them show only that sport. The account, the Profile header, marks, Notifications and
  payments are shared.
- **Football first.** Where the two sports are listed for the Sport context, football leads, and it
  is the sport a User with both starts in.
- **A User's sports are their Sports played and the sports of their Groups.** Joining a Group of the
  other sport is enough; nothing is set up. With one sport there is no switch at all.
- **The player switches from Home only.** The sport name in the Home header opens a sheet. The tab
  bar never changes.
- **Opening something of the other sport switches the App.** A Game, a Group, a Team, a Challenge or
  an Invite link to one. The App says so once, in a toast with no button. Reading Notifications or
  the other Profile segment does not switch.
- **Stored on the device, not the account.** Like Appearance. Two devices may be in different
  sports.
- **The sport coin is the fourth place colour appears.** A flat green coin for football and a gold
  ball for padel, in the Home header and on a Game's top bar. Marks, the MVP coin and the Series
  badge are the other three ([ADR-0106](./0106-a-series-badge-is-the-third-place-colour-appears.md)).
- **One model, two Apps.** The rule is pure in `@repo/domain/sport-context` and its copy is the
  `sportContext` catalog. Each App keeps the active sport in its own storage and draws the header,
  the sheet and the toast with its own components.

**Considered Options**: keeping a filter per screen and only syncing them (the design's point is that
nothing is filtered: the App is in a sport); storing the active sport on the account (a phone at the
pitch and a laptop at home should not fight over it, and it would add a write to every switch);
switching without saying so (a player who taps a football Notification from padel would go back to a
different App with no explanation); asking before switching (the design asks for no button and
nothing to confirm).

## Consequences

- A screen that lists Games, Groups, Teams or Challenges reads the Sport context instead of holding
  its own sport state.
- A deep link or Notification never lands on a list that hides what it opened: the App is already in
  that sport when the player goes back.
- A Booking belongs to its Court's sport, so Up next lists it under that sport.
