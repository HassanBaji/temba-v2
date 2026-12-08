import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { bahrainDate } from "./bahrain-date.test-support";
import { createCreateGameFixtures } from "./create-game-fixtures";
import {
  validateFriendlyGameSubmit,
  validateFriendlyTournamentSubmit,
  validateTournamentStepThree,
  validateTournamentStepTwo,
} from "./create-game-submit";
import { levelRangeInvertedMessage } from "./level-range";
import { socialCourtCount } from "./social-courts";

const NOW = bahrainDate(2026, 9, 4, 12, 0, 0);
const fixtures = createCreateGameFixtures(NOW);
const drafts = fixtures.drafts;
const withDay = (draft: (typeof drafts)["emptyGame"]) => ({
  ...draft,
  day: "2026-10-09",
});

describe("create game fixtures", () => {
  it("submits the complete game and tournament drafts", () => {
    assert.ok(
      validateFriendlyGameSubmit(withDay(drafts.gameReview), NOW, "en").ok,
    );
    for (const key of [
      "tournamentGroupsOnly",
      "tournamentKnockoutOnly",
      "tournamentGroupsThenKnockout",
      "tournamentReview",
    ] as const) {
      assert.ok(
        validateFriendlyTournamentSubmit(withDay(drafts[key]), NOW, true, "en")
          .ok,
        key,
      );
    }
  });

  it("names no more Courts on a Social than its Court count", () => {
    const venueCourtCount =
      fixtures.pickers.loose.venues.find(
        (venue) => venue.id === drafts.tournamentGroupsOnly.venueId,
      )?.courts.length ?? 0;
    assert.equal(venueCourtCount, 4);
    for (const key of [
      "tournamentWhere",
      "tournamentGroupsOnly",
      "tournamentKnockoutOnly",
      "tournamentGroupsThenKnockout",
      "tournamentReview",
    ] as const) {
      const draft = drafts[key];
      assert.ok(
        draft.courtIds.length <=
          socialCourtCount({
            tournamentShape: draft.tournamentShape,
            teamCount: draft.teamCount,
            venueCourtCount,
          }),
        key,
      );
    }
  });

  it("starts every Social draft with no Game length, which passes steps 2 and 3", () => {
    const draft = withDay(drafts.tournamentGroupsOnly);
    assert.equal(draft.matchMinutes, "");
    assert.equal(validateTournamentStepTwo(draft, NOW, "en"), null);
    assert.equal(validateTournamentStepThree(draft, "en"), null);
    assert.equal(
      validateTournamentStepTwo(withDay(drafts.tournamentWhere), NOW, "en")
        ?.step,
      2,
    );
  });

  it("carries the failing states the validation messages describe", () => {
    const level = validateFriendlyGameSubmit(
      withDay(drafts.invertedLevelRange),
      NOW,
      "en",
    );
    assert.ok(!level.ok);
    if (!level.ok) {
      assert.equal(level.message, levelRangeInvertedMessage("en"));
    }
    const price = validateFriendlyGameSubmit(
      withDay(drafts.badPrice),
      NOW,
      "en",
    );
    assert.ok(!price.ok);
    assert.equal(
      validateTournamentStepThree(withDay(drafts.teamCountDoesNotFit), "en")
        ?.message,
      "Pick a groups count",
    );
  });

  it("locks a Club Group to its linked Venue", () => {
    assert.equal(fixtures.pickers.club.locked, true);
    assert.equal(fixtures.pickers.club.venues.length, 1);
  });
});
