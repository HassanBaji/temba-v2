import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { SPORTS, type Sport } from "./sport";

export const VENUE_SPORTS_CHOICES = ["padel", "football", "both"] as const;

export type VenueSportsChoice = (typeof VENUE_SPORTS_CHOICES)[number];

export const DEFAULT_VENUE_SPORTS: readonly Sport[] = ["padel"];

/** Venue sports as stored: each sport once, padel before football. */
export function venueSportsInOrder(sports: readonly string[]): Sport[] {
  return SPORTS.filter((sport) => sports.includes(sport));
}

export function venueSportsChoice(
  sports: readonly string[],
): VenueSportsChoice {
  const [first, second] = venueSportsInOrder(sports);
  return second ? "both" : (first ?? "padel");
}

export function venueSportsOfChoice(choice: VenueSportsChoice): Sport[] {
  return choice === "both" ? [...SPORTS] : [choice];
}

export function venueSportsLabel(
  sports: readonly string[],
  locale: Locale,
): string {
  return messagesFor(locale).venue.sports[venueSportsChoice(sports)];
}
