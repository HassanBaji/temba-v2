import { bahrainDate } from "@repo/domain/bahrain-date.test-support";
import {
  createKnockoutTournamentFixtures,
  createTournamentFixtures,
} from "@repo/domain/tournament-details-fixtures";
import { describe, expect, it } from "vitest";

import {
  matchHeading,
  plannedRoundMatches,
  scorableMatches,
  socialCourtCountOf,
  socialPlayLine,
  tournamentPlayer,
} from "./tournament-model";

const now = new Date("2026-09-20T12:00:00.000Z");
const pool = createTournamentFixtures(now);
const knockout = createKnockoutTournamentFixtures(now);

describe("scorableMatches", () => {
  it("lists only Matches the viewer may score", () => {
    const matches = scorableMatches(pool.postedMid, "en");
    expect(matches.length).toBeGreaterThan(0);
    const ids = new Set(
      pool.postedMid.matches
        .filter((match) => match.canScoreSets)
        .map((match) => match.id),
    );
    expect(matches.every((match) => ids.has(match.id))).toBe(true);
  });

  it("flags a level Knockout Match as needing a deciding Set", () => {
    const [level] = scorableMatches(knockout.knockoutOnlyMid, "en");
    expect(level?.needsDecidingSet).toBe(true);
    expect(level?.note).toBe("Add a deciding Set");
    expect(level?.heading).toBe("Semi-finals, S1");
  });

  it("offers the other team's pending score to confirm", () => {
    const [first, ...rest] = pool.postedMid.matches;
    if (!first) {
      throw new Error("expected a posted Match");
    }
    const pending = {
      ...pool.postedMid,
      matches: [
        {
          ...first,
          canScoreSets: false,
          canConfirmScore: true,
          sets: [{ id: "set-1", slot1GamesWon: 6, slot2GamesWon: 4, wins: [] }],
        },
        ...rest.map((match) => ({ ...match, canConfirmScore: false })),
      ],
    };
    const matches = scorableMatches(pending, "en");
    const confirming = matches.find((match) => match.id === first.id);
    expect(confirming?.scoreToConfirm).toBe("6–4");
    expect(confirming?.canEnter).toBe(false);
    expect(
      matches
        .filter((match) => match.id !== first.id)
        .every((match) => match.scoreToConfirm == null && match.canEnter),
    ).toBe(true);
  });

  it("has nothing to confirm before a score is in", () => {
    const [first, ...rest] = pool.postedMid.matches;
    if (!first) {
      throw new Error("expected a posted Match");
    }
    const unscored = {
      ...pool.postedMid,
      matches: [
        { ...first, canScoreSets: false, canConfirmScore: true, sets: [] },
        ...rest,
      ],
    };
    expect(
      scorableMatches(unscored, "en").some((match) => match.id === first.id),
    ).toBe(false);
  });

  it("lists a Match the viewer may stamp, as a Verifier who cannot score it", () => {
    const [first, ...rest] = pool.postedMid.matches;
    if (!first) {
      throw new Error("expected a posted Match");
    }
    const stampable = {
      ...pool.postedMid,
      matches: [
        {
          ...first,
          canScoreSets: false,
          canConfirmScore: false,
          canStamp: true,
          sets: [{ id: "set-1", slot1GamesWon: 6, slot2GamesWon: 4, wins: [] }],
        },
        ...rest.map((match) => ({
          ...match,
          canScoreSets: false,
          canConfirmScore: false,
        })),
      ],
    };
    expect(scorableMatches(stampable, "en")).toEqual([
      expect.objectContaining({
        id: first.id,
        canEnter: false,
        scoreToConfirm: null,
        canStamp: true,
      }),
    ]);
  });

  it("lists a Knockout Match the viewer may stamp", () => {
    const [level] = knockout.knockoutOnlyMid.matches.filter(
      (match) => match.canScoreSets,
    );
    if (!level) {
      throw new Error("expected a scorable Knockout Match");
    }
    const game = {
      ...knockout.knockoutOnlyMid,
      matches: knockout.knockoutOnlyMid.matches.map((match) => ({
        ...match,
        canScoreSets: false,
        canConfirmScore: false,
        canStamp: match.id === level.id,
      })),
    };
    const [stampable] = scorableMatches(game, "en");
    expect(stampable).toMatchObject({
      id: level.id,
      heading: "Semi-finals, S1",
      canEnter: false,
      canStamp: true,
    });
  });

  it("shows nothing to score once everything is final", () => {
    expect(scorableMatches(knockout.knockoutOnlyChampion, "en")).toEqual([]);
  });

  it("names Pool Matches by Round", () => {
    const first = pool.postedMid.matches[0];
    expect(first && matchHeading(pool.postedMid, first, "en")).toBe("Round 1");
  });

  it("writes the headings in Arabic", () => {
    const first = pool.postedMid.matches[0];
    expect(first && matchHeading(pool.postedMid, first, "ar")).toBe("الجولة 1");
    const [level] = scorableMatches(knockout.knockoutOnlyMid, "ar");
    expect(level?.note).toBe("أضف شوطًا فاصلًا");
  });
});

describe("tournamentPlayer", () => {
  it("finds a seated player with their level", () => {
    const occupant = pool.postedMid.sides.find((side) => side.left)?.left;
    if (!occupant) {
      throw new Error("expected a seated player");
    }
    expect(tournamentPlayer(pool.postedMid, occupant.userId)).toMatchObject({
      userId: occupant.userId,
      name: occupant.name,
    });
  });

  it("falls back to a Game team member when no seat holds them", () => {
    const member = pool.postedMid.gameTeams[0]?.members[0];
    if (!member) {
      throw new Error("expected a Game team member");
    }
    const game = { ...pool.postedMid, sides: [] };
    expect(tournamentPlayer(game, member.id)).toEqual({
      userId: member.id,
      name: member.name,
      image: member.image,
      level: null,
      guest: false,
      phoneNumber: null,
    });
  });

  it("carries the number a Group approver was sent", () => {
    const game = structuredClone(pool.postedMid);
    const seated = game.sides.find((side) => side.left)?.left;
    const member = game.gameTeams[0]?.members[0];
    if (!seated || !member) {
      throw new Error("expected a seated player and a Game team member");
    }
    Object.assign(seated, { phoneNumber: "+97336124408" });
    Object.assign(member, { phoneNumber: "+97333000002" });
    expect(tournamentPlayer(game, seated.userId)?.phoneNumber).toBe(
      "+97336124408",
    );
    expect(
      tournamentPlayer({ ...game, sides: [] }, member.id)?.phoneNumber,
    ).toBe("+97333000002");
  });

  it("finds a player on the list of an Alone-only Social before posting", () => {
    const game = {
      sides: [],
      gameTeams: [],
      registeredPlayers: [{ id: "solo", name: "Sara Fakhro", image: null }],
    };
    expect(tournamentPlayer(game, "solo")).toEqual({
      userId: "solo",
      name: "Sara Fakhro",
      image: null,
      level: null,
      guest: false,
      phoneNumber: null,
    });
  });

  it("returns null for someone not on the Tournament", () => {
    expect(tournamentPlayer(pool.postedMid, "nobody")).toBeNull();
  });
});

describe("a Social before its draw", () => {
  const groupsOnly = {
    format: "friendly_tournament",
    tournamentShape: "groups_only",
    teamsAllowed: 12,
    poolCount: 2,
    roundCount: null,
    qualifiersPerPool: null,
  };
  const social = {
    ...groupsOnly,
    courtCount: 6,
    recordedCourts: [],
    matchMinutes: 30,
    windowStart: bahrainDate(2026, 9, 9, 15, 30, 0),
    windowEnd: bahrainDate(2026, 9, 9, 19, 0, 0),
  };

  it("counts the Matches of every planned Round", () => {
    expect(plannedRoundMatches(groupsOnly)).toEqual([6, 6, 6, 6, 6]);
    expect(
      plannedRoundMatches({
        ...groupsOnly,
        tournamentShape: "knockout_only",
        poolCount: null,
      }),
    ).toEqual([4, 4, 2, 1]);
    expect(
      plannedRoundMatches({
        ...groupsOnly,
        tournamentShape: "groups_then_knockout",
        poolCount: 3,
        qualifiersPerPool: 2,
      }),
    ).toEqual([6, 6, 6, 2, 2, 1]);
  });

  it("follows the Round count the Organizer picked", () => {
    expect(plannedRoundMatches({ ...groupsOnly, roundCount: 2 })).toEqual([
      6, 6,
    ]);
  });

  it("has no Round to count without a size", () => {
    expect(plannedRoundMatches({ ...groupsOnly, teamsAllowed: null })).toEqual(
      [],
    );
  });

  it("reads the stored Court count, not the Courts it names", () => {
    expect(
      socialCourtCountOf({
        courtCount: 6,
        teamsAllowed: 12,
        recordedCourts: [{ id: "court-1", name: "Court 1" }],
      }),
    ).toBe(6);
  });

  it("falls back to the recorded Courts, then to what the size needs, on a Social from before the count", () => {
    expect(
      socialCourtCountOf({
        courtCount: null,
        teamsAllowed: 12,
        recordedCourts: [
          { id: "court-1", name: "Court 1" },
          { id: "court-2", name: "Court 2" },
        ],
      }),
    ).toBe(2);
    expect(
      socialCourtCountOf({
        courtCount: null,
        teamsAllowed: 12,
        recordedCourts: [],
      }),
    ).toBe(6);
  });

  it("says the one estimate and that no Round has a clock time", () => {
    expect(socialPlayLine(social, "en")).toBe(
      "About 2 h 30 of play at 30 min a game, done around 6:00 PM. Rounds follow each other, with no clock times.",
    );
  });

  it("estimates on the Court count, so fewer Courts take longer", () => {
    expect(socialPlayLine({ ...social, courtCount: 3 }, "en")).toBe(
      "About 5 h of play at 30 min a game, done around 8:30 PM. Rounds follow each other, with no clock times.",
    );
  });

  it("says nothing about time without a Game length", () => {
    expect(socialPlayLine({ ...social, matchMinutes: null }, "en")).toBeNull();
  });
});
