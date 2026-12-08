import type { Sport } from "@repo/domain/sport";
import { SPORT_CONTEXT_ORDER } from "@repo/domain/sport-context";

/**
 * The You page's sport control (ADR-0124): the sports set up, football first,
 * and the ones the User can still add. Two sports make a segment. It opens on
 * the sport the App is in, and a pick changes this page only.
 */
export function youSportControl(input: {
  setUp: readonly Sport[];
  active: Sport;
  chosen: Sport | null;
}) {
  const sports = SPORT_CONTEXT_ORDER.filter((sport) =>
    input.setUp.includes(sport),
  );
  const sport =
    [input.chosen, input.active].find(
      (candidate): candidate is Sport =>
        candidate != null && sports.includes(candidate),
    ) ??
    sports[0] ??
    null;
  return {
    sports,
    addable: SPORT_CONTEXT_ORDER.filter(
      (candidate) => !input.setUp.includes(candidate),
    ),
    sport,
    segmented: sports.length > 1,
  };
}
