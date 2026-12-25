import type { Sport } from "@repo/domain/sport";
import { SPORT_CONTEXT_ORDER } from "@repo/domain/sport-context";

/**
 * The You page's sport control (ADR-0124): the sports set up, football first,
 * and the ones the User can still add. Two sports make a segment. It shows the
 * sport the App is in, and a pick switches the App (ADR-0127).
 */
export function youSportControl(input: {
  setUp: readonly Sport[];
  active: Sport;
}) {
  const sports = SPORT_CONTEXT_ORDER.filter((sport) =>
    input.setUp.includes(sport),
  );
  const sport = sports.includes(input.active)
    ? input.active
    : (sports[0] ?? null);
  return {
    sports,
    addable: SPORT_CONTEXT_ORDER.filter(
      (candidate) => !input.setUp.includes(candidate),
    ),
    sport,
    segmented: sports.length > 1,
  };
}
