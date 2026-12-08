import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { bahrainDate } from "./bahrain-date.test-support";
import type { CreateTournamentShape } from "./create-game-flow";
import {
  americanoCreateSize,
  applyTeamCountChange,
  createRoundCount,
  friendlyTournamentPlan,
  reclampQualifiersPerPool,
  validateFootballGameSubmit,
  validateFriendlyGameSubmit,
  validateFriendlyTournamentSubmit,
  validateTournamentStepThree,
  validateTournamentStepTwo,
} from "./create-game-submit";
import { levelRangeInvertedMessage } from "./level-range";

const NOW = bahrainDate(2026, 8, 22, 12, 0, 0);

const game = {
  groupId: "group-1",
  venueId: "venue-1",
  courtId: "none",
  day: "2026-09-23",
  startTime: "20:00",
  finishTime: "21:30",
  pricePerPlayer: "",
  levelMin: "none",
  levelMax: "none",
} as const;

const tournament = {
  groupId: "group-1",
  venueId: "venue-1",
  courtIds: ["court-1"],
  day: "2026-09-23",
  startTime: "09:00",
  finishTime: "18:00",
  pricePerPlayer: "",
  levelMin: "none",
  levelMax: "none",
  teamCount: 12,
  tournamentShape: "groups_only",
  poolCount: 3,
  qualifiersPerPool: 2,
  matchMinutes: "45",
  name: " Friday cup ",
  isPublic: false,
  allowSoloRegister: true,
} as const;

const SOCIAL_SHAPES = [
  { tournamentShape: "groups_only", teamCount: 12 },
  { tournamentShape: "rounds", teamCount: 12 },
  { tournamentShape: "knockout_only", teamCount: 12 },
  { tournamentShape: "groups_then_knockout", teamCount: 12 },
  { tournamentShape: "king_of_the_court", teamCount: 8 },
  { tournamentShape: "americano", teamCount: 8 },
] as const satisfies readonly {
  tournamentShape: CreateTournamentShape;
  teamCount: number;
}[];

describe("validateFriendlyGameSubmit", () => {
  it("builds the create input from a complete draft", () => {
    const result = validateFriendlyGameSubmit(game, NOW, "en");
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.groupId, "group-1");
      assert.equal(result.input.courtId, undefined);
      assert.equal(result.input.format, "friendly_game");
      assert.equal("pricePerPlayerFils" in result.input, false);
      assert.equal("rated" in result.input, false);
    }
  });

  it("sends rated false only when the creator picked Unrated", () => {
    const unrated = validateFriendlyGameSubmit(
      { ...game, rated: false },
      NOW,
      "en",
    );
    assert.ok(unrated.ok);
    if (unrated.ok) {
      assert.equal(unrated.input.rated, false);
    }
    const rated = validateFriendlyGameSubmit(
      { ...game, rated: true },
      NOW,
      "en",
    );
    assert.ok(rated.ok);
    if (rated.ok) {
      assert.equal("rated" in rated.input, false);
    }
  });

  it("reports the earliest incomplete step", () => {
    const where = validateFriendlyGameSubmit(
      { ...game, groupId: "" },
      NOW,
      "en",
    );
    assert.ok(!where.ok);
    if (!where.ok) {
      assert.equal(where.step, 2);
      assert.equal(where.message, "Pick a Group");
    }
    const when = validateFriendlyGameSubmit(
      { ...game, startTime: "" },
      NOW,
      "en",
    );
    assert.ok(!when.ok);
    if (!when.ok) {
      assert.equal(when.step, 3);
    }
  });

  it("rejects a bad price and an inverted Level range at step 4", () => {
    const price = validateFriendlyGameSubmit(
      { ...game, pricePerPlayer: "abc" },
      NOW,
      "en",
    );
    assert.ok(!price.ok);
    if (!price.ok) {
      assert.equal(price.step, 4);
      assert.equal(price.field, "pricePerPlayerFils");
      assert.equal(price.message, "Enter a valid amount");
    }
    const level = validateFriendlyGameSubmit(
      { ...game, levelMin: "B", levelMax: "C" },
      NOW,
      "en",
    );
    assert.ok(!level.ok);
    if (!level.ok) {
      assert.equal(level.field, "levelMinTenths");
      assert.equal(level.message, levelRangeInvertedMessage("en"));
    }
  });

  it("sends the price in fils and the Level bounds as tenths", () => {
    const result = validateFriendlyGameSubmit(
      { ...game, courtId: "court-1", pricePerPlayer: "4.5", levelMin: "C" },
      NOW,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.pricePerPlayerFils, 4500);
      assert.equal(result.input.courtId, "court-1");
      assert.equal(typeof result.input.levelMinTenths, "number");
      assert.equal("levelMaxTenths" in result.input, false);
    }
  });
});

const football = {
  groupId: "group-1",
  venueId: "venue-1",
  courtId: "none",
  day: "2026-09-23",
  startTime: "20:00",
  finishTime: "21:30",
  pricePerPlayer: "",
  sideSize: 5,
  playersAllowed: 12,
} as const;

describe("validateFriendlyGameSubmit Public Game", () => {
  it("sends no Group, isPublic and no Rating choice", () => {
    const result = validateFriendlyGameSubmit(
      {
        ...game,
        groupId: "",
        isPublic: true,
        rated: false,
        levelMin: "C",
        levelMax: "B",
      },
      NOW,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal("groupId" in result.input, false);
      assert.equal(result.input.isPublic, true);
      assert.equal("rated" in result.input, false);
      assert.equal(typeof result.input.levelMinTenths, "number");
    }
  });

  it("still asks for a Group when the draft is not public", () => {
    const result = validateFriendlyGameSubmit(
      { ...game, groupId: "" },
      NOW,
      "en",
    );
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.field, "groupId");
      assert.equal(result.step, 2);
    }
  });

  it("asks a Public Game for a Venue", () => {
    const result = validateFriendlyGameSubmit(
      { ...game, groupId: "", venueId: "", isPublic: true },
      NOW,
      "en",
    );
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.field, "venueId");
    }
  });
});

describe("validateFootballGameSubmit Public Game", () => {
  it("sends football with no Group, isPublic, the OVR range and no Rating choice", () => {
    const result = validateFootballGameSubmit(
      {
        ...football,
        groupId: "",
        isPublic: true,
        rated: false,
        levelMin: "C+",
        levelMax: "B",
      },
      NOW,
      "en",
      { levelRange: true },
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal("groupId" in result.input, false);
      assert.equal(result.input.isPublic, true);
      assert.equal(
        "sport" in result.input ? result.input.sport : null,
        "football",
      );
      assert.equal("rated" in result.input, false);
      assert.equal(result.input.sideSize, 5);
      assert.equal(result.input.levelMinTenths, 35);
      assert.equal(result.input.levelMaxTenths, 55);
    }
  });

  it("still needs a Venue", () => {
    const result = validateFootballGameSubmit(
      { ...football, groupId: "", venueId: "", isPublic: true },
      NOW,
      "en",
    );
    assert.equal(result.ok ? null : result.field, "venueId");
  });
});

describe("validateFootballGameSubmit", () => {
  it("sends the side size and cap with no sport, Level range or seats", () => {
    const result = validateFootballGameSubmit(
      { ...football, courtId: "pitch-1", pricePerPlayer: "2.5" },
      NOW,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.format, "friendly_game");
      assert.equal(result.input.registrationMode, "individual");
      assert.equal(result.input.sideSize, 5);
      assert.equal(result.input.playersAllowed, 12);
      assert.equal(result.input.courtId, "pitch-1");
      assert.equal(result.input.pricePerPlayerFils, 2500);
      assert.equal(result.input.isPublic, false);
      assert.equal("sport" in result.input, false);
      assert.equal("levelMinTenths" in result.input, false);
      assert.equal("levelMaxTenths" in result.input, false);
    }
  });

  it("sends a Level range only on a Game that counts for Temba Level", () => {
    const draft = { ...football, levelMin: "C+", levelMax: "B" } as const;
    const ignored = validateFootballGameSubmit(draft, NOW, "en");
    assert.ok(ignored.ok);
    if (ignored.ok) {
      assert.equal("levelMinTenths" in ignored.input, false);
    }
    const counting = validateFootballGameSubmit(draft, NOW, "en", {
      levelRange: true,
    });
    assert.ok(counting.ok);
    if (counting.ok) {
      assert.equal(counting.input.levelMinTenths, 35);
      assert.equal(typeof counting.input.levelMaxTenths, "number");
    }
    const inverted = validateFootballGameSubmit(
      { ...football, levelMin: "B", levelMax: "C+" },
      NOW,
      "en",
      { levelRange: true },
    );
    assert.equal(inverted.ok, false);
  });

  it("sends only the Unrated choice", () => {
    const unrated = validateFootballGameSubmit(
      { ...football, rated: false },
      NOW,
      "en",
    );
    const rated = validateFootballGameSubmit(
      { ...football, rated: true },
      NOW,
      "en",
    );
    assert.ok(unrated.ok && rated.ok);
    if (unrated.ok && rated.ok) {
      assert.equal(unrated.input.rated, false);
      assert.equal("rated" in rated.input, false);
    }
  });

  it("leaves the pitch out when none is picked", () => {
    const result = validateFootballGameSubmit(football, NOW, "en");
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.courtId, undefined);
      assert.equal("pricePerPlayerFils" in result.input, false);
    }
  });

  it("reports the earliest incomplete step", () => {
    const where = validateFootballGameSubmit(
      { ...football, venueId: "" },
      NOW,
      "en",
    );
    assert.ok(!where.ok);
    if (!where.ok) {
      assert.equal(where.step, 2);
    }
    const when = validateFootballGameSubmit(
      { ...football, startTime: "" },
      NOW,
      "en",
    );
    assert.ok(!when.ok);
    if (!when.ok) {
      assert.equal(when.step, 3);
    }
  });

  it("refuses a cap below twice the side size or past 40", () => {
    for (const playersAllowed of [9, 41]) {
      const result = validateFootballGameSubmit(
        { ...football, playersAllowed },
        NOW,
        "en",
      );
      assert.ok(!result.ok);
      if (!result.ok) {
        assert.equal(result.step, 4);
        assert.equal(result.field, "playersAllowed");
        assert.equal(
          result.message,
          "Players allowed must be between 10 and 40",
        );
      }
    }
  });

  it("refuses an unknown side size and a bad price", () => {
    const size = validateFootballGameSubmit(
      { ...football, sideSize: 4 },
      NOW,
      "en",
    );
    assert.ok(!size.ok);
    if (!size.ok) {
      assert.equal(size.field, "sideSize");
    }
    const price = validateFootballGameSubmit(
      { ...football, pricePerPlayer: "abc" },
      NOW,
      "en",
    );
    assert.ok(!price.ok);
    if (!price.ok) {
      assert.equal(price.field, "pricePerPlayerFils");
      assert.equal(price.step, 4);
    }
  });
});

describe("validateFriendlyTournamentSubmit", () => {
  it("trims the name and omits pool fields for knockout only", () => {
    const groups = validateFriendlyTournamentSubmit(
      tournament,
      NOW,
      true,
      "en",
    );
    assert.ok(groups.ok);
    if (groups.ok) {
      assert.equal(groups.input.name, "Friday cup");
      assert.equal(groups.input.poolCount, 3);
      assert.deepEqual(groups.input.courtIds, ["court-1"]);
      assert.equal("qualifiersPerPool" in groups.input, false);
      assert.equal("rated" in groups.input, false);
    }
    const knockout = validateFriendlyTournamentSubmit(
      { ...tournament, tournamentShape: "knockout_only", courtIds: [] },
      NOW,
      true,
      "en",
    );
    assert.ok(knockout.ok);
    if (knockout.ok) {
      assert.equal("poolCount" in knockout.input, false);
      assert.equal("courtIds" in knockout.input, false);
    }
    const then = validateFriendlyTournamentSubmit(
      { ...tournament, tournamentShape: "groups_then_knockout" },
      NOW,
      true,
      "en",
    );
    assert.ok(then.ok);
    if (then.ok) {
      assert.equal(then.input.qualifiersPerPool, 2);
      assert.equal(then.input.poolCount, 3);
    }
  });

  it("never sends a Round count, whatever the shape", () => {
    for (const shape of SOCIAL_SHAPES) {
      const result = validateFriendlyTournamentSubmit(
        { ...tournament, ...shape },
        NOW,
        true,
        "en",
      );
      assert.ok(result.ok, shape.tournamentShape);
      if (result.ok) {
        assert.equal(
          "roundCount" in result.input,
          false,
          shape.tournamentShape,
        );
      }
    }
  });

  it("drops a Round count it is handed", () => {
    const result = validateFriendlyTournamentSubmit(
      { ...tournament, tournamentShape: "rounds", roundCount: 11 },
      NOW,
      true,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal("roundCount" in result.input, false);
    }
  });

  it("sends the Game length only when one is set", () => {
    for (const shape of SOCIAL_SHAPES) {
      if (shape.tournamentShape === "king_of_the_court") {
        continue;
      }
      const set = validateFriendlyTournamentSubmit(
        { ...tournament, ...shape, matchMinutes: "30" },
        NOW,
        true,
        "en",
      );
      const notSet = validateFriendlyTournamentSubmit(
        { ...tournament, ...shape, matchMinutes: "" },
        NOW,
        true,
        "en",
      );
      assert.ok(set.ok && notSet.ok, shape.tournamentShape);
      if (set.ok && notSet.ok) {
        assert.equal(set.input.matchMinutes, 30, shape.tournamentShape);
        assert.equal(
          "matchMinutes" in notSet.input,
          false,
          shape.tournamentShape,
        );
      }
    }
  });

  it("never sends a Game length for King of the court", () => {
    for (const matchMinutes of ["30", ""]) {
      const result = validateFriendlyTournamentSubmit(
        {
          ...tournament,
          tournamentShape: "king_of_the_court",
          teamCount: 8,
          matchMinutes,
        },
        NOW,
        true,
        "en",
      );
      assert.ok(result.ok);
      if (result.ok) {
        assert.equal("matchMinutes" in result.input, false);
      }
    }
  });

  it("sends the Social's window from the day, start and finish of step 2", () => {
    const result = validateFriendlyTournamentSubmit(
      tournament,
      NOW,
      true,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.deepEqual(
        result.input.windowStart,
        bahrainDate(2026, 8, 23, 9, 0, 0),
      );
      assert.deepEqual(
        result.input.windowEnd,
        bahrainDate(2026, 8, 23, 18, 0, 0),
      );
    }
  });

  it("goes back to step 2 for a missing Group, Venue, day, start or finish", () => {
    for (const missing of [
      { groupId: "" },
      { venueId: "" },
      { day: "" },
      { startTime: "" },
      { finishTime: "" },
    ]) {
      const result = validateFriendlyTournamentSubmit(
        { ...tournament, ...missing },
        NOW,
        true,
        "en",
      );
      assert.ok(!result.ok, JSON.stringify(missing));
      if (!result.ok) {
        assert.equal(result.step, 2, JSON.stringify(missing));
      }
    }
  });

  it("goes back to step 3 for a size the shape does not allow", () => {
    const result = validateFriendlyTournamentSubmit(
      { ...tournament, tournamentShape: "king_of_the_court", teamCount: 14 },
      NOW,
      true,
      "en",
    );
    assert.ok(!result.ok);
    if (!result.ok) {
      assert.equal(result.step, 3);
      assert.equal(result.field, "teamCount");
    }
  });

  it("names up to the Courts picked, and sends none when no Court is named", () => {
    const named = validateFriendlyTournamentSubmit(
      { ...tournament, courtIds: ["court-2", "court-1"] },
      NOW,
      true,
      "en",
    );
    const unnamed = validateFriendlyTournamentSubmit(
      {
        ...tournament,
        tournamentShape: "americano",
        teamCount: 8,
        courtIds: [],
      },
      NOW,
      true,
      "en",
    );
    assert.ok(named.ok && unnamed.ok);
    if (named.ok && unnamed.ok) {
      assert.deepEqual(named.input.courtIds, ["court-2", "court-1"]);
      assert.equal("courtIds" in unnamed.input, false);
    }
  });

  it("reports match length at step 3 and the name at step 4", () => {
    const minutes = validateFriendlyTournamentSubmit(
      { ...tournament, matchMinutes: "7" },
      NOW,
      true,
      "en",
    );
    assert.ok(!minutes.ok);
    if (!minutes.ok) {
      assert.equal(minutes.step, 3);
      assert.equal(minutes.elementId, "tournament-match-minutes");
    }
    const name = validateFriendlyTournamentSubmit(
      { ...tournament, name: "  " },
      NOW,
      true,
      "en",
    );
    assert.ok(!name.ok);
    if (!name.ok) {
      assert.equal(name.step, 4);
      assert.equal(name.message, "Name the Social");
    }
  });
});

describe("validateFriendlyTournamentSubmit, King of the court", () => {
  const king = {
    ...tournament,
    tournamentShape: "king_of_the_court",
    teamCount: 8,
  } as const;

  it("keeps the creator's Rating choice", () => {
    const rated = validateFriendlyTournamentSubmit(king, NOW, true, "en");
    const unrated = validateFriendlyTournamentSubmit(
      { ...king, rated: false },
      NOW,
      true,
      "en",
    );
    assert.ok(rated.ok && unrated.ok);
    if (rated.ok && unrated.ok) {
      assert.equal("rated" in rated.input, false);
      assert.equal(unrated.input.rated, false);
    }
  });
});

describe("validateFriendlyTournamentSubmit, Americano", () => {
  const americano = {
    ...tournament,
    tournamentShape: "americano",
    teamCount: 8,
  } as const;

  it("sends the size as pairs, with no Rounds, no Pools and no Rating choice", () => {
    const result = validateFriendlyTournamentSubmit(
      { ...americano, rated: false, poolCount: 2 },
      NOW,
      true,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.tournamentShape, "americano");
      assert.equal(result.input.teamCount, 8);
      assert.equal("roundCount" in result.input, false);
      assert.equal("poolCount" in result.input, false);
      assert.equal("rated" in result.input, false);
    }
  });

  it("needs no Court named", () => {
    const result = validateFriendlyTournamentSubmit(
      { ...americano, courtIds: [] },
      NOW,
      true,
      "en",
    );
    assert.ok(result.ok);
  });

  it("never lets the Organizer make the pairs", () => {
    const result = validateFriendlyTournamentSubmit(
      { ...americano, organizerMakesTeams: true },
      NOW,
      true,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.organizerMakesTeams, false);
    }
  });
});

describe("friendlyTournamentPlan, Americano", () => {
  it("has no Pool sizing, so no Groups control shows", () => {
    const plan = friendlyTournamentPlan({
      teamCount: 8,
      poolCount: 1,
      qualifiersPerPool: 1,
      tournamentShape: "americano",
    });
    assert.deepEqual(plan.americano, {
      players: 16,
      matchesPerRound: 4,
      roundMax: 15,
    });
    assert.equal(plan.sizing, null);
    assert.equal(plan.rounds, null);
  });

  it("plays one Match for every four players and at most players minus one Rounds", () => {
    assert.deepEqual(americanoCreateSize({ teamCount: 12 }), {
      players: 24,
      matchesPerRound: 6,
      roundMax: 23,
    });
    assert.deepEqual(americanoCreateSize({ teamCount: 4 }), {
      players: 8,
      matchesPerRound: 2,
      roundMax: 7,
    });
  });
});

describe("validateFriendlyTournamentSubmit Rating choice", () => {
  it("sends rated false when the creator picked Unrated", () => {
    const result = validateFriendlyTournamentSubmit(
      { ...tournament, rated: false },
      NOW,
      false,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.rated, false);
    }
  });
});

describe("validateFriendlyTournamentSubmit public Games", () => {
  const publicDraft = { ...tournament, isPublic: true };

  it("keeps a public choice on a Verified Group", () => {
    const result = validateFriendlyTournamentSubmit(
      publicDraft,
      NOW,
      true,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.isPublic, true);
    }
  });

  it("never sends public for a Group that is not Verified", () => {
    const result = validateFriendlyTournamentSubmit(
      publicDraft,
      NOW,
      false,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.isPublic, false);
    }
  });
});

describe("validateTournamentStepTwo", () => {
  it("passes with a Group, a Venue, a day, a start and a finish", () => {
    assert.equal(validateTournamentStepTwo(tournament, NOW, "en"), null);
  });

  it("asks for the Group, then the Venue", () => {
    const group = validateTournamentStepTwo(
      { ...tournament, groupId: "", venueId: "" },
      NOW,
      "en",
    );
    assert.equal(group?.step, 2);
    assert.equal(group?.field, "groupId");
    assert.equal(group?.message, "Pick a Group");
    const venue = validateTournamentStepTwo(
      { ...tournament, venueId: "" },
      NOW,
      "en",
    );
    assert.equal(venue?.step, 2);
    assert.equal(venue?.field, "venueId");
    assert.equal(venue?.message, "Pick a Venue");
  });

  it("asks for the day, the start and the finish on the same step", () => {
    for (const missing of [
      { day: "" },
      { startTime: "" },
      { finishTime: "" },
    ]) {
      const issue = validateTournamentStepTwo(
        { ...tournament, ...missing },
        NOW,
        "en",
      );
      assert.equal(issue?.ok, false, JSON.stringify(missing));
      assert.equal(issue?.step, 2, JSON.stringify(missing));
    }
  });

  it("refuses a finish before the start, and a start in the past", () => {
    const finish = validateTournamentStepTwo(
      { ...tournament, startTime: "18:00", finishTime: "17:00" },
      NOW,
      "en",
    );
    assert.equal(finish?.step, 2);
    assert.equal(finish?.field, "windowEnd");
    const past = validateTournamentStepTwo(
      { ...tournament, day: "2026-09-22", startTime: "09:00" },
      NOW,
      "en",
    );
    assert.equal(past?.step, 2);
    assert.equal(past?.field, "windowStart");
  });

  it("asks nothing about the size, the Courts or the Game length", () => {
    assert.equal(
      validateTournamentStepTwo(
        {
          groupId: "group-1",
          venueId: "venue-1",
          day: "2026-09-23",
          startTime: "09:00",
          finishTime: "18:00",
        },
        NOW,
        "en",
      ),
      null,
    );
  });
});

describe("validateTournamentStepThree", () => {
  it("passes a complete step", () => {
    assert.equal(validateTournamentStepThree(tournament, "en"), null);
  });

  it("passes with the Game length not set", () => {
    for (const shape of SOCIAL_SHAPES) {
      assert.equal(
        validateTournamentStepThree(
          { ...tournament, ...shape, matchMinutes: "" },
          "en",
        ),
        null,
        shape.tournamentShape,
      );
    }
  });

  it("flags a Game length that is out of range or off the steps of 5", () => {
    for (const matchMinutes of ["5", "125", "47", "soon"]) {
      const issue = validateTournamentStepThree(
        { ...tournament, matchMinutes },
        "en",
      );
      assert.equal(issue?.field, "matchMinutes", matchMinutes);
      assert.equal(issue?.step, 3, matchMinutes);
      assert.equal(issue?.elementId, "tournament-match-minutes");
      assert.equal(
        issue?.message,
        "Game length must be from 10 to 120 minutes, in steps of 5",
      );
    }
  });

  it("flags Game teams outside 4 to 32 or not in twos", () => {
    for (const tournamentShape of [
      "groups_only",
      "rounds",
      "knockout_only",
      "groups_then_knockout",
    ] as const) {
      for (const teamCount of [2, 34, 13]) {
        const issue = validateTournamentStepThree(
          { ...tournament, tournamentShape, teamCount, poolCount: 1 },
          "en",
        );
        assert.equal(issue?.field, "teamCount", tournamentShape);
        assert.equal(issue?.step, 3);
        assert.equal(issue?.elementId, "tournament-team-count");
        assert.equal(issue?.message, "Pick from 4 to 32 teams, in twos");
      }
      for (const teamCount of [4, 32]) {
        assert.equal(
          validateTournamentStepThree(
            { ...tournament, tournamentShape, teamCount, poolCount: 1 },
            "en",
          ),
          null,
          `${tournamentShape} ${teamCount}`,
        );
      }
    }
  });

  it("flags King of the court outside 4 to 12 Game teams", () => {
    const king = {
      ...tournament,
      tournamentShape: "king_of_the_court",
    } as const;
    for (const teamCount of [2, 14, 7]) {
      const issue = validateTournamentStepThree({ ...king, teamCount }, "en");
      assert.equal(issue?.field, "teamCount");
      assert.equal(issue?.message, "Pick from 4 to 12 teams, in twos");
    }
    for (const teamCount of [4, 8, 12]) {
      assert.equal(
        validateTournamentStepThree({ ...king, teamCount }, "en"),
        null,
      );
    }
  });

  it("ignores a Game length left over from another format on King of the court", () => {
    const king = {
      ...tournament,
      tournamentShape: "king_of_the_court",
      teamCount: 8,
      matchMinutes: "7",
    } as const;
    assert.equal(validateTournamentStepThree(king, "en"), null);
    const result = validateFriendlyTournamentSubmit(king, NOW, false, "en");
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal("matchMinutes" in result.input, false);
    }
  });

  it("flags an Americano outside 8 to 24 players or not in fours", () => {
    const americano = { ...tournament, tournamentShape: "americano" } as const;
    for (const teamCount of [2, 14, 5]) {
      const issue = validateTournamentStepThree(
        { ...americano, teamCount },
        "en",
      );
      assert.equal(issue?.field, "teamCount", String(teamCount));
      assert.equal(issue?.message, "Pick from 8 to 24 players, in fours");
    }
    for (const teamCount of [4, 6, 12]) {
      assert.equal(
        validateTournamentStepThree({ ...americano, teamCount }, "en"),
        null,
        String(teamCount),
      );
    }
  });

  it("reports the size before the groups and the Game length", () => {
    const issue = validateTournamentStepThree(
      { ...tournament, teamCount: 2, poolCount: 9, matchMinutes: "7" },
      "en",
    );
    assert.equal(issue?.field, "teamCount");
    const groups = validateTournamentStepThree(
      { ...tournament, teamCount: 4, poolCount: 3, matchMinutes: "7" },
      "en",
    );
    assert.equal(groups?.field, "poolCount");
  });

  it("flags a groups count that does not fit the Game team count", () => {
    const issue = validateTournamentStepThree(
      { ...tournament, teamCount: 4, poolCount: 3 },
      "en",
    );
    assert.equal(issue?.field, "poolCount");
    assert.equal(issue?.message, "Pick a groups count");
  });

  it("ignores the groups count for knockout only", () => {
    assert.equal(
      validateTournamentStepThree(
        {
          ...tournament,
          tournamentShape: "knockout_only",
          teamCount: 4,
          poolCount: 3,
        },
        "en",
      ),
      null,
    );
  });

  it("asks nothing about the day or the Courts", () => {
    assert.equal(
      validateTournamentStepThree(
        {
          tournamentShape: "groups_only",
          teamCount: 12,
          poolCount: 2,
          matchMinutes: "",
        },
        "en",
      ),
      null,
    );
  });
});

describe("tournament sizing helpers", () => {
  it("keeps a valid groups count and clamps qualifiers when the team count changes", () => {
    const next = applyTeamCountChange(
      { poolCount: 3, qualifiersPerPool: 2 },
      12,
    );
    assert.deepEqual(next, {
      teamCount: 12,
      poolCount: 3,
      qualifiersPerPool: 2,
    });
  });

  it("falls back to the default groups count when the old one no longer fits", () => {
    const next = applyTeamCountChange(
      { poolCount: 6, qualifiersPerPool: 2 },
      4,
    );
    assert.ok(next.poolCount <= 2);
  });

  it("returns the current qualifiers when sizing is invalid", () => {
    assert.equal(reclampQualifiersPerPool(4, 9, 3), 3);
  });

  it("plans each Tournament shape", () => {
    const base = {
      teamCount: 12,
      poolCount: 3,
      qualifiersPerPool: 2,
    };
    const groups = friendlyTournamentPlan({
      ...base,
      tournamentShape: "groups_only",
    });
    assert.ok(groups.sizing && groups.rounds);
    assert.equal(groups.knockoutTree, null);
    const knockout = friendlyTournamentPlan({
      ...base,
      tournamentShape: "knockout_only",
    });
    assert.ok(knockout.knockoutTree);
    assert.equal(knockout.sizing, null);
    const both = friendlyTournamentPlan({
      ...base,
      tournamentShape: "groups_then_knockout",
    });
    assert.ok(both.poolKnockoutTree && both.qualifiersRange);
  });

  it("plans a Groups shape on one Pass", () => {
    const groups = friendlyTournamentPlan({
      teamCount: 12,
      poolCount: 2,
      qualifiersPerPool: 2,
      tournamentShape: "groups_only",
    });
    assert.equal(groups.rounds?.roundCount, 5);
    assert.equal(groups.rounds?.poolMatches, 30);
    assert.deepEqual(groups.rounds?.roundMatches, [6, 6, 6, 6, 6]);
  });

  it("plans King of the court with no Pools, no tree and no Rounds", () => {
    const king = friendlyTournamentPlan({
      teamCount: 8,
      poolCount: 2,
      qualifiersPerPool: 2,
      tournamentShape: "king_of_the_court",
    });
    assert.equal(king.kingOfTheCourt, true);
    assert.equal(king.sizing, null);
    assert.equal(king.rounds, null);
    assert.equal(king.knockoutTree, null);
    assert.equal(king.americano, null);
  });
});

describe("Arabic validation", () => {
  it("reports the issue in Arabic", () => {
    const where = validateFriendlyGameSubmit(
      { ...game, groupId: "" },
      NOW,
      "ar",
    );
    assert.ok(!where.ok);
    if (!where.ok) {
      assert.equal(where.message, "اختر مجموعة");
    }
    const cap = validateFootballGameSubmit(
      { ...football, playersAllowed: 9 },
      NOW,
      "ar",
    );
    assert.ok(!cap.ok);
    if (!cap.ok) {
      assert.equal(
        cap.message,
        "يجب أن يكون عدد اللاعبين المسموح به بين 10 و40",
      );
    }
  });

  it("reports a Social's size and Game length in Arabic", () => {
    assert.equal(
      validateTournamentStepThree({ ...tournament, teamCount: 2 }, "ar")
        ?.message,
      "اختر من 4 إلى 32 فريقًا، بزيادة فريقين",
    );
    assert.equal(
      validateTournamentStepThree(
        { ...tournament, tournamentShape: "americano", teamCount: 14 },
        "ar",
      )?.message,
      "اختر من 8 إلى 24 لاعبًا، بزيادة أربعة",
    );
    assert.equal(
      validateTournamentStepThree({ ...tournament, matchMinutes: "7" }, "ar")
        ?.message,
      "يجب أن تكون مدة المباراة من 10 إلى 120 دقيقة، بخطوات من 5",
    );
    assert.equal(
      validateTournamentStepTwo({ ...tournament, venueId: "" }, NOW, "ar")
        ?.message,
      "اختر ناديًا",
    );
  });
});

describe("track payments on submit", () => {
  it("sends tracking only with a price above zero", () => {
    const priced = validateFriendlyGameSubmit(
      { ...game, pricePerPlayer: "1.5", trackPayments: true },
      NOW,
      "en",
    );
    const free = validateFriendlyGameSubmit(
      { ...game, pricePerPlayer: "0", trackPayments: true },
      NOW,
      "en",
    );
    const off = validateFriendlyGameSubmit(
      { ...game, pricePerPlayer: "1.5", trackPayments: false },
      NOW,
      "en",
    );
    assert.ok(priced.ok && free.ok && off.ok);
    if (priced.ok && free.ok && off.ok) {
      assert.equal(priced.input.trackPayments, true);
      assert.equal("keepersPlayFree" in priced.input, false);
      assert.equal("trackPayments" in free.input, false);
      assert.equal("trackPayments" in off.input, false);
    }
  });

  it("sends the keepers choice with a tracked football Game", () => {
    const result = validateFootballGameSubmit(
      {
        ...football,
        pricePerPlayer: "1.500",
        trackPayments: true,
        keepersPlayFree: true,
      },
      NOW,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.trackPayments, true);
      assert.equal(result.input.keepersPlayFree, true);
    }
  });
});

describe("the join settings on submit", () => {
  it("sends both with a Friendly game, a football Game and a Social", () => {
    const settings = { requiresApproval: true, isHidden: true };
    const friendly = validateFriendlyGameSubmit(
      { ...game, ...settings },
      NOW,
      "en",
    );
    const footballGame = validateFootballGameSubmit(
      { ...football, ...settings },
      NOW,
      "en",
    );
    const social = validateFriendlyTournamentSubmit(
      { ...tournament, ...settings },
      NOW,
      true,
      "en",
    );
    assert.ok(friendly.ok && footballGame.ok && social.ok);
    if (friendly.ok && footballGame.ok && social.ok) {
      for (const input of [friendly.input, footballGame.input, social.input]) {
        assert.equal(input.requiresApproval, true);
        assert.equal(input.isHidden, true);
      }
    }
  });

  it("sends nothing while both are off", () => {
    const unset = validateFriendlyGameSubmit(game, NOW, "en");
    const off = validateFriendlyTournamentSubmit(
      { ...tournament, requiresApproval: false, isHidden: false },
      NOW,
      true,
      "en",
    );
    assert.ok(unset.ok && off.ok);
    if (unset.ok && off.ok) {
      for (const input of [unset.input, off.input]) {
        assert.equal("requiresApproval" in input, false);
        assert.equal("isHidden" in input, false);
      }
    }
  });

  it("never hides a Public Game, which has no Group to be left off", () => {
    const result = validateFriendlyGameSubmit(
      {
        ...game,
        groupId: "",
        isPublic: true,
        levelMin: "C",
        levelMax: "B",
        requiresApproval: true,
        isHidden: true,
      },
      NOW,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.requiresApproval, true);
      assert.equal("isHidden" in result.input, false);
    }
  });

  it("never hides a Group's Game that is shown in Public", () => {
    const result = validateFriendlyGameSubmit(
      { ...game, isPublic: true, isHidden: true },
      NOW,
      "en",
      { groupVerified: true },
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.isPublic, true);
      assert.equal("isHidden" in result.input, false);
    }
  });
});

describe("a Group's Game shown in Public on submit", () => {
  it("sends isPublic with the Group, and asks new players first by default", () => {
    const result = validateFriendlyGameSubmit(
      { ...game, isPublic: true, newPlayersAsk: true },
      NOW,
      "en",
      { groupVerified: true },
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.groupId, "group-1");
      assert.equal(result.input.isPublic, true);
      assert.equal("newPlayersAsk" in result.input, false);
    }
  });

  it("sends Join straight away only when it was picked", () => {
    const friendly = validateFriendlyGameSubmit(
      { ...game, isPublic: true, newPlayersAsk: false },
      NOW,
      "en",
      { groupVerified: true },
    );
    const footballGame = validateFootballGameSubmit(
      { ...football, isPublic: true, newPlayersAsk: false },
      NOW,
      "en",
      { groupVerified: true },
    );
    const social = validateFriendlyTournamentSubmit(
      { ...tournament, isPublic: true, newPlayersAsk: false },
      NOW,
      true,
      "en",
    );
    assert.ok(friendly.ok && footballGame.ok && social.ok);
    if (friendly.ok && footballGame.ok && social.ok) {
      for (const input of [friendly.input, footballGame.input, social.input]) {
        assert.equal(input.isPublic, true);
        assert.equal(input.newPlayersAsk, false);
      }
    }
  });

  it("stays private on a Group that is not Verified", () => {
    const result = validateFriendlyGameSubmit(
      { ...game, isPublic: true, newPlayersAsk: false },
      NOW,
      "en",
      { groupVerified: false },
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.isPublic, false);
      assert.equal("newPlayersAsk" in result.input, false);
    }
  });

  it("leaves the setting out of a Game that is not shown in Public", () => {
    const result = validateFriendlyGameSubmit(
      { ...game, newPlayersAsk: false },
      NOW,
      "en",
      { groupVerified: true },
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.isPublic, false);
      assert.equal("newPlayersAsk" in result.input, false);
    }
  });
});

describe("a Public Game's Level range on submit", () => {
  it("needs both ends on padel", () => {
    for (const range of [
      { levelMin: "none", levelMax: "none" },
      { levelMin: "C", levelMax: "none" },
      { levelMin: "none", levelMax: "B" },
    ] as const) {
      const result = validateFriendlyGameSubmit(
        { ...game, groupId: "", isPublic: true, ...range },
        NOW,
        "en",
      );
      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.field, "levelMinTenths");
        assert.equal(result.step, 4);
      }
    }
  });

  it("needs both ends on football", () => {
    const result = validateFootballGameSubmit(
      { ...football, groupId: "", isPublic: true, levelMin: "C+" },
      NOW,
      "en",
      { levelRange: true },
    );
    assert.equal(result.ok ? null : result.field, "levelMinTenths");
  });

  it("stays optional on a Group's Game shown in Public", () => {
    const result = validateFriendlyGameSubmit(
      { ...game, isPublic: true },
      NOW,
      "en",
      { groupVerified: true },
    );
    assert.ok(result.ok);
  });
});

describe("the Gender tag on submit", () => {
  it("sends a picked tag with a Friendly game, a football Game and a Social", () => {
    const friendly = validateFriendlyGameSubmit(
      { ...game, genderTag: "women" },
      NOW,
      "en",
    );
    const footballGame = validateFootballGameSubmit(
      { ...football, genderTag: "men" },
      NOW,
      "en",
    );
    const social = validateFriendlyTournamentSubmit(
      { ...tournament, genderTag: "mixed" },
      NOW,
      true,
      "en",
    );
    assert.ok(friendly.ok && footballGame.ok && social.ok);
    if (friendly.ok && footballGame.ok && social.ok) {
      assert.equal(friendly.input.genderTag, "women");
      assert.equal(footballGame.input.genderTag, "men");
      assert.equal(social.input.genderTag, "mixed");
    }
  });

  it("sends nothing for an untagged Game", () => {
    const unset = validateFriendlyGameSubmit(game, NOW, "en");
    const cleared = validateFriendlyTournamentSubmit(
      { ...tournament, genderTag: null },
      NOW,
      true,
      "en",
    );
    assert.ok(unset.ok && cleared.ok);
    if (unset.ok && cleared.ok) {
      assert.equal("genderTag" in unset.input, false);
      assert.equal("genderTag" in cleared.input, false);
    }
  });
});

describe("track payments on a tournament", () => {
  it("sends tracking with a price above zero", () => {
    const result = validateFriendlyTournamentSubmit(
      { ...tournament, pricePerPlayer: "2", trackPayments: true },
      NOW,
      true,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.trackPayments, true);
    }
  });
});

describe("the Rounds shape at create", () => {
  it("submits one group and leaves the Round count to the server", () => {
    const result = validateFriendlyTournamentSubmit(
      { ...tournament, tournamentShape: "rounds", poolCount: 3 },
      NOW,
      true,
      "en",
    );
    assert.ok(result.ok);
    if (result.ok) {
      assert.equal(result.input.tournamentShape, "rounds");
      assert.equal(result.input.poolCount, 1);
      assert.equal("roundCount" in result.input, false);
      assert.equal("qualifiersPerPool" in result.input, false);
    }
  });

  it("does not ask for a groups count at step 3", () => {
    assert.equal(
      validateTournamentStepThree(
        { ...tournament, tournamentShape: "rounds", poolCount: 99 },
        "en",
      ),
      null,
    );
  });

  it("plans one Pool on the default Rounds", () => {
    const plan = friendlyTournamentPlan({
      teamCount: 12,
      poolCount: 3,
      qualifiersPerPool: 2,
      tournamentShape: "rounds",
    });
    assert.equal(plan.roundsShape, true);
    assert.deepEqual(plan.sizing?.poolSizes, [12]);
    assert.equal(plan.rounds?.roundCount, 4);
    assert.equal(plan.rounds?.poolMatches, 24);
    assert.equal(plan.qualifiersRange, null);
  });

  it("starts a Groups shape on one Pass and the Rounds shape on its own default", () => {
    assert.equal(createRoundCount("groups_only", [4, 4, 4]), 3);
    assert.equal(createRoundCount("groups_then_knockout", [6, 6]), 5);
    assert.equal(createRoundCount("rounds", [12]), 4);
    assert.equal(createRoundCount("rounds", []), null);
    assert.equal(createRoundCount("groups_only", []), null);
  });
});
