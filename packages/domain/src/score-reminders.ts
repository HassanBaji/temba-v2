import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { shortName } from "./football-board";
import { formatGameClock, formatGameStart } from "./format-game-start";
import { productDaysBetween } from "./product-timezone";
import type { Sport } from "./sport";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

/** How long Home keeps asking for an ended Game's score (ADR-0129). */
export const HOME_SCORE_PROMPT_MS = DAY_MS;

/** How many Score reminders Notifications shows before its `See all` row. */
export const NOTIFICATIONS_REMINDER_LIMIT = 2;

type Moment = Date | string;

function millis(value: Moment) {
  return new Date(value).getTime();
}

function homeScorePromptClosesAt(endedAt: Moment) {
  return new Date(millis(endedAt) + HOME_SCORE_PROMPT_MS);
}

export function homeScorePromptOpen(endedAt: Moment, now: Date) {
  return homeScorePromptClosesAt(endedAt).getTime() > now.getTime();
}

/** `Ended 1 hour ago` on Home's card. */
export function homeEndedLabel(endedAt: Moment, now: Date, locale: Locale) {
  const m = messagesFor(locale).reminders.home;
  const minutes = Math.floor((now.getTime() - millis(endedAt)) / MINUTE_MS);
  if (minutes < 1) {
    return m.endedNow;
  }
  return minutes < 60
    ? m.endedMinutesAgo(minutes)
    : m.endedHoursAgo(Math.floor(minutes / 60));
}

/** How long Home keeps the ended Game, and where it waits after that. */
export function homeScorePromptLine(
  endedAt: Moment,
  now: Date,
  locale: Locale,
) {
  const m = messagesFor(locale).reminders.home;
  const closesAt = homeScorePromptClosesAt(endedAt);
  const minutesLeft = Math.max(
    1,
    Math.ceil((closesAt.getTime() - now.getTime()) / MINUTE_MS),
  );
  if (minutesLeft < 60) {
    return m.moreMinutes(minutesLeft);
  }
  if (minutesLeft === 60) {
    return m.oneMoreHour;
  }
  const clock = formatGameClock(closesAt, locale);
  return productDaysBetween(now, closesAt) > 0
    ? m.untilTomorrow(clock)
    : m.untilToday(clock);
}

/**
 * A Match the viewer played whose Game has ended with no score. It is read
 * from the Game itself, so it goes the moment a score is in or the Match is
 * marked as not played, for every player at once.
 */
export type ScoreReminder = {
  matchId: string;
  gameId: string;
  sport: Sport;
  startsAt: Moment;
  endedAt: Moment;
  venueName: string | null;
  /** The viewer's side without the viewer, then the side they played. */
  partners: string[];
  opponents: string[];
};

export type ScoreReminderRow = {
  key: string;
  gameId: string;
  matchId: string;
  sport: Sport;
  when: string;
  who: string;
  age: string;
};

function sideNames(names: readonly string[], locale: Locale) {
  const m = messagesFor(locale).reminders;
  const [first = "", second] = names;
  if (second == null) {
    return first;
  }
  return names.length === 2
    ? m.pair(first, second)
    : m.andMore(first, names.length - 1);
}

/** `now`, `5m`, `1h`, `4d`: how long ago, at the end of a list row. */
export function shortAge(at: Moment, now: Date, locale: Locale) {
  const m = messagesFor(locale).reminders.age;
  const since = Math.max(0, now.getTime() - millis(at));
  if (since < MINUTE_MS) {
    return m.now;
  }
  if (since < HOUR_MS) {
    return m.minutes(Math.floor(since / MINUTE_MS));
  }
  if (since < DAY_MS) {
    return m.hours(Math.floor(since / HOUR_MS));
  }
  return m.days(Math.floor(since / DAY_MS));
}

function scoreReminderRow(
  reminder: ScoreReminder,
  now: Date,
  locale: Locale,
): ScoreReminderRow {
  const m = messagesFor(locale).reminders;
  const start = formatGameStart(reminder.startsAt, locale);
  return {
    key: reminder.matchId,
    gameId: reminder.gameId,
    matchId: reminder.matchId,
    sport: reminder.sport,
    when: reminder.venueName
      ? m.whenAndWhere(start, reminder.venueName)
      : start,
    who: m.match(
      sideNames([m.you, ...reminder.partners.map(shortName)], locale),
      sideNames(reminder.opponents.map(shortName), locale),
    ),
    age: shortAge(reminder.endedAt, now, locale),
  };
}

/** Every waiting reminder, newest Game first. */
export function scoreReminderRows(
  reminders: readonly ScoreReminder[],
  now: Date,
  locale: Locale,
): ScoreReminderRow[] {
  return [...reminders]
    .sort((a, b) => millis(b.endedAt) - millis(a.endedAt))
    .map((reminder) => scoreReminderRow(reminder, now, locale));
}

/** Notifications: the newest two under a count of all of them, then the way to the rest. */
export function notificationsRemindersView(
  reminders: readonly ScoreReminder[],
  now: Date,
  locale: Locale,
) {
  const m = messagesFor(locale).reminders;
  const rows = scoreReminderRows(reminders, now, locale);
  const moreCount = rows.length - NOTIFICATIONS_REMINDER_LIMIT;
  return {
    visible: rows.length > 0,
    countLabel: m.waiting(rows.length),
    rows: rows.slice(0, NOTIFICATIONS_REMINDER_LIMIT),
    more:
      moreCount > 0
        ? { label: m.seeAll(rows.length), countLabel: m.more(moreCount) }
        : null,
  };
}
