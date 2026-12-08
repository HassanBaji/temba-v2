import {
  formatGameClock,
  formatGameClockWithoutMeridiem,
} from "@repo/domain/format-game-start";
import { friendlyTournamentDayLabel } from "@repo/domain/create-game-flow";
import type { Locale } from "@repo/i18n/locale";
import type { Messages } from "@repo/i18n/messages";

function meridiem(time: Date, locale: Locale) {
  return formatGameClock(time, locale).slice(
    formatGameClockWithoutMeridiem(time, locale).length,
  );
}

/**
 * "Sun 29 Nov, 3:30 to 7:00 PM": a Social's day with its start and finish.
 * The start keeps its AM or PM only when the finish has the other one.
 */
export function socialWhenValue(
  input: { day: string; windowStart: Date; windowEnd: Date },
  messages: Messages,
  locale: Locale,
) {
  const start =
    meridiem(input.windowStart, locale) === meridiem(input.windowEnd, locale)
      ? formatGameClockWithoutMeridiem(input.windowStart, locale)
      : formatGameClock(input.windowStart, locale);
  return messages.socialCreate.review.whenValue(
    friendlyTournamentDayLabel(input.day, locale) ?? "",
    start,
    formatGameClock(input.windowEnd, locale),
  );
}
