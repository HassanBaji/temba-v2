# The player switches sport from every main screen

**Status:** accepted. Amends [ADR-0124](./0124-the-app-is-in-one-sport-at-a-time.md), which let the
player switch from Home only. Spec: `.scratch/sport-context/spec.md`.

Games, Groups and Maidan already named the sport above their title, but as plain text: a player who
opened Games in the wrong sport had to go to Home, switch and come back. The Profile had a Football
and Padel segment that looked like a switch and changed only that screen.

## Decision

- **Every main screen switches the Sport context.** Home, Games, Maidan, Groups and Profile.
- **The sport name in the header is the switch.** On Games, Groups and Maidan the line above the title
  gets a small chevron and opens the same "Your sports" sheet as the Home header. Versus and Rush
  carry the same line, so it works there too: one line, one behaviour.
- **The player stays where they are.** The screen redraws in the other sport. A pick says nothing; the
  toast stays for automatic switches.
- **The Profile segment switches the App.** It no longer holds a pick of its own. A second control
  beside it would give one screen two sport switches that can disagree.
- **One sport, no affordance**, as before: the line is plain text.

**Considered options**: a switch in the tab bar (ADR-0124 keeps the bar the same in both sports, and
it has no room beside the marked Maidan tab); the full Home header with the Sport coin on every screen
(it pushes the title down and adds places colour appears); leaving the Profile segment local (it would
be the one main screen that cannot switch).

## Consequences

- A screen that reads the Sport context must handle it changing while mounted: state picked in one
  sport, such as the Versus board filters, does not follow into the other.
- A User whose second sport comes only from a Group has no segment on the Profile, because that sport
  has nothing to show there. They switch from the other four tabs.
- The Sport coin stays in the Home header and on a Game's top bar only.
