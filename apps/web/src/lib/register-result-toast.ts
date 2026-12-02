import { hubRegisterToast } from "@repo/domain/game-card";
import { gameJoinResultToast } from "@repo/domain/game-copy";
import type { Locale } from "@repo/i18n/locale";

/** What `games.register` did on a Roster registration Game: sent a Game join request, joined the Waitlist, or registered. */
export function registerResultToast(
  result: { waitlisted: boolean; requested?: boolean | null },
  locale: Locale,
) {
  return result.requested
    ? gameJoinResultToast(result, locale)
    : hubRegisterToast(result.waitlisted, locale);
}
