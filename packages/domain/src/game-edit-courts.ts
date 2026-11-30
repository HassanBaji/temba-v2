import type { GameEditDraft } from "@repo/domain/game-edit-form";
import { socialCourtCount } from "@repo/domain/social-courts";
import { americanoTeamCountOfPlayers } from "@repo/domain/tournament-americano";

/** What the Edit game sheet needs of a Social to cap the naming of its Courts. */
export type GameEditSocial = {
  tournamentShape: string | null;
  /** The Court count the Social holds now (ADR-0116). */
  courtCount: number;
  /** An Americano's size is its players, edited as such. */
  americano: boolean;
};

type SizedDraft = Pick<
  GameEditDraft,
  "venueId" | "teamCount" | "playersAllowed"
>;

function teamCountOf(draft: SizedDraft, americano: boolean) {
  if (!americano) {
    return draft.teamCount;
  }
  return draft.playersAllowed == null
    ? null
    : americanoTeamCountOfPlayers(draft.playersAllowed);
}

/**
 * The Court count naming is capped at while the sheet is open. It is the
 * Social's own count until the draft moves the Venue or changes the size:
 * saving either works the count out again, so the cap follows the draft.
 */
export function gameEditCourtCount(input: {
  social: GameEditSocial;
  saved: SizedDraft;
  draft: SizedDraft;
  /** Courts the drafted Venue has on record in the Social's sport. */
  venueCourtCount: number;
}) {
  const { social, saved, draft } = input;
  const teamCount = teamCountOf(draft, social.americano);
  if (
    saved.venueId === draft.venueId &&
    teamCountOf(saved, social.americano) === teamCount
  ) {
    return social.courtCount;
  }
  return socialCourtCount({
    tournamentShape: social.tournamentShape,
    teamCount,
    venueCourtCount: input.venueCourtCount,
  });
}
