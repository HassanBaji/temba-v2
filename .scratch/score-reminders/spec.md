# Score reminders

The Add the score prompt leaves Home 24 hours after a Game ends. It waits in a Reminders section at
the top of Notifications until the score is in. Design: "Temba Sports Community App, Score
reminders". Decision record: ADR-0129. Term: **Score reminder** in `CONTEXT.md`.

## Home

- Up next lists only Games the viewer is a player on, also for an Organizer.
- An ended Game stays for 24 hours after its window ends. Top right: `Ended 1 hour ago`.
- A strip under the buttons: `On Home until tomorrow, 10:00 PM. After that it waits in Reminders.`,
  and in the last hour `On Home for 1 more hour.`
- When the other side entered the score, the card asks the viewer to check it, without the strip.

## Notifications

- Reminders is the first section, above Requests. No section when nothing waits.
- The two newest, under the full count (`5 waiting on you`). With more than two, a last row
  `See all 5 reminders`, `3 more`.
- A row: the Game's day, time and Venue, who played, its age, then **Not played** and
  **Add the score**.
- Other Notifications are grouped into Today, Yesterday and Earlier. Mark all read sits beside the
  page title and never touches a reminder.
- The bell's dot is on while a Notification is unread, an invite waits or a reminder waits.

## All reminders

`/dashboard/reminders` on the web, `/reminders` on mobile. Every reminder, newest Game first.

## Not played

| Who may                                | When                                 | What it does                                                  |
| -------------------------------------- | ------------------------------------ | ------------------------------------------------------------- |
| A player on the Match, or an Organizer | The window has ended, no score is in | Clears the reminder for all, tells the others, keeps the Game |

A score entered later removes the mark. Moving the Game to a later time removes it too.

## API

- `notifications.scoreReminders`: the viewer's reminders, newest first.
- `games.markMatchNotPlayed`: marks one Match.
- Notification types `score_added` (in-app only) and `match_not_played`.
