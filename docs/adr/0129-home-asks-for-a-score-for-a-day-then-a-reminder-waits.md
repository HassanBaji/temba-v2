# Home asks for a score for a day, then a reminder waits

**Status:** accepted. Amends ADR-0085 (Home's Up next) on which Games Home shows.

Home kept asking for a score until somebody entered it. One forgotten Game sat on Up next for days, ahead of the next one, and an Organizer saw every Game of their Groups there, including Games they were not playing.

## Decision

- **Up next is the viewer's own Games.** Home lists a Game only when the viewer is a player on it. Organizing a Game, or approving for its Group, does not put it there; those Games stay on the Games hub and the Group page, and requests keep their own section on Home.
- **Home asks for 24 hours.** The clock starts when the Game's window ends, not when it starts. The card says how long ago the Game ended and when Home stops asking.
- **After that it is a Score reminder.** Reminders is a section above everything else on Notifications: the newest two, a count of all of them, and an All reminders page for the rest. The bell's dot stays on while one waits. Mark all read does not touch them.
- **A reminder is read from the Game, not stored.** It exists while a Match the viewer played has ended with no score and is not marked as not played. A score, a cancelled Game or Not played clears it for all of its players at once, with nothing to clean up.
- **Every player is reminded, and nobody else.** Either side may enter the score. An Organizer who did not play is not reminded.
- **Not played is a mark on the Match, not a cancellation.** It sets `matches.not_finished_at`, the column a Friendly tournament already uses for a Match that ran out of time. Any player on the Match or an Organizer may set it once the window has ended and no score is in. The other players are told, and a score entered later removes the mark.
- **Both answers leave a Notification for the player who gave it.** "Score added" names who can confirm it, and "Marked as not played" says the others were told. These two are in-app only.

**Considered options**: a scheduled Notification row per player at 24 hours (it needs a job, goes stale when someone else enters the score, and Mark all read would clear it); cancelling the Game on Not played (it cannot be undone by the other side, and one player could remove a Game that three others played); an end date on reminders (the design keeps one until it is answered).

## Consequences

- On release, a player with old Games that never got a score sees all of them as reminders, and the dot stays on until each is answered.
- Up next for a player whose side has not confirmed an entered score still shows that Game for the same 24 hours, asking them to check it. It does not become a reminder: the score is in.
- A Friendly tournament has one reminder per unscored Match, so a player can hold several from one evening.
