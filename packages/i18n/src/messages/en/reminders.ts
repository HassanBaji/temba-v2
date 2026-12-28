import { plural } from "../../plural";

/**
 * Score reminders: the Games a player was in that ended with no score, on
 * Notifications and on the All reminders screen, and the Home card's line
 * about how long it keeps asking.
 */
export const reminders = {
  title: "Reminders",
  waiting: (n: number) => `${n} waiting on you`,
  seeAll: (n: number) =>
    plural("en", n, {
      one: "See the reminder",
      other: "See all {n} reminders",
    }),
  more: (n: number) => `${n} more`,
  addScore: "Add the score",
  notPlayed: "Not played",
  stillWaiting: "Still waiting",
  addScoreSpoken: (game: string) => `Add the score, ${game}`,
  notPlayedSpoken: (game: string) => `Mark as not played, ${game}`,
  whenAndWhere: (when: string, venue: string) => `${when} at ${venue}`,
  match: (yours: string, theirs: string) => `${yours} v ${theirs}`,
  you: "You",
  pair: (first: string, second: string) => `${first} and ${second}`,
  andMore: (first: string, more: number) => `${first} and ${more} more`,
  footnote:
    "Newest game first. A reminder stays until the score is in or the game is marked as not played.",
  nothingWaiting: "Nothing waiting",
  nothingWaitingNote: "Games that still need a score show up here.",
  loadFailed: "Reminders could not be loaded",
  markFailed: "That could not be saved. Try again.",
  age: {
    now: "now",
    minutes: (n: number) => `${n}m`,
    hours: (n: number) => `${n}h`,
    days: (n: number) => `${n}d`,
  },
  home: {
    endedNow: "Just ended",
    endedMinutesAgo: (n: number) =>
      plural("en", n, {
        one: "Ended {n} minute ago",
        other: "Ended {n} minutes ago",
      }),
    endedHoursAgo: (n: number) =>
      plural("en", n, {
        one: "Ended {n} hour ago",
        other: "Ended {n} hours ago",
      }),
    untilTomorrow: (clock: string) =>
      `On Home until tomorrow, ${clock}. After that it waits in Reminders.`,
    untilToday: (clock: string) =>
      `On Home until ${clock} today. After that it waits in Reminders.`,
    oneMoreHour: "On Home for 1 more hour. After that it waits in Reminders.",
    moreMinutes: (n: number) =>
      plural("en", n, {
        one: "On Home for {n} more minute. After that it waits in Reminders.",
        other:
          "On Home for {n} more minutes. After that it waits in Reminders.",
      }),
    confirmTitle: "The score is in",
    confirmBody:
      "Confirm it, or correct it if something is off. Levels move once it's confirmed.",
    confirmAction: "Check the score",
  },
  errors: {
    notEnded: "The game has not finished yet",
    hasScore: "This game already has a score",
    noScoreKept: "This game keeps no score",
    playersOrOrganizer: "Only its players or an organizer can do that",
  },
};
