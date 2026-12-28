import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  GameFormatEnum,
  GameRegistrationModeEnum,
  GroupMemberRoleEnum,
  MatchStatusEnum,
  gamePlayers,
  gameWaitlist,
  games,
  groupMembers,
  courts,
  groups,
  matches,
  matchResultConfirmations,
  matchSets,
  user,
  venues,
} from "@repo/db/schema";

import { listMyGamesHubRows } from "#src/games/list-my-games";
import { admit } from "#src/games/admit";
import { createTournament } from "#src/routers/games/createTournament";
import { drawPools } from "#src/routers/games/drawPools";
import { postPoolDraw } from "#src/routers/games/postPoolDraw";
import { registerSeat } from "#src/routers/games/registerSeat";
import { loadHome } from "#src/routers/users/home";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import {
  filterAndSortHomeCarouselGames,
  homeCarouselPhase,
  homeCarouselViewerPhase,
  isHomeCarouselAtCap,
  isHomeCarouselNeedsResults,
  listHomeCarouselGames,
  type HomeCarouselViewerCandidate,
} from "./carousel-games";
import {
  isGameLive,
  isMyGamesHubGame,
  type GameListCandidate,
} from "./upcoming-games";

const NOW = new Date("2026-08-31T16:00:00.000Z");
const VIEWER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_USER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const MEMBER_GROUP = "11111111-1111-4111-8111-111111111111";

function candidate(
  overrides: Partial<GameListCandidate> & Pick<GameListCandidate, "id">,
): GameListCandidate {
  return {
    groupId: MEMBER_GROUP,
    cancelledAt: null,
    windowStart: new Date("2026-09-01T18:00:00.000Z"),
    windowEnd: new Date("2026-09-01T20:00:00.000Z"),
    createdAt: new Date("2026-08-01T12:00:00.000Z"),
    format: "friendly_game",
    matches: [],
    ...overrides,
  };
}

function carouselCandidate(
  overrides: Partial<HomeCarouselViewerCandidate> &
    Pick<HomeCarouselViewerCandidate, "id">,
): HomeCarouselViewerCandidate {
  return {
    ...candidate(overrides),
    createdBy: OTHER_USER,
    viewerHasGameAdmit: false,
    viewerIsOrganizer: false,
    registrationMode: "individual",
    playersAllowed: 4,
    teamsAllowed: 2,
    registeredUserCount: 0,
    registeredTeamCount: 0,
    viewerScoreStep: null,
    ...overrides,
  };
}

function isOnHome(game: HomeCarouselViewerCandidate, now: Date) {
  return homeCarouselViewerPhase(game, now) != null;
}

function finishedUncompleted(
  overrides: Partial<HomeCarouselViewerCandidate> &
    Pick<HomeCarouselViewerCandidate, "id">,
): HomeCarouselViewerCandidate {
  return carouselCandidate({
    windowStart: new Date("2026-08-30T18:00:00.000Z"),
    windowEnd: new Date("2026-08-30T20:00:00.000Z"),
    matches: [
      {
        startTime: new Date("2026-08-30T18:00:00.000Z"),
        status: "pending",
      },
    ],
    registeredUserCount: 4,
    viewerScoreStep: "enter",
    viewerHasGameAdmit: true,
    ...overrides,
  });
}

describe("Home carousel audience and live window", () => {
  it("includes live Games the User has Game admit on", () => {
    const game = carouselCandidate({
      id: "admitted",
      viewerHasGameAdmit: true,
    });
    expect(isOnHome(game, NOW)).toBe(true);
    expect(homeCarouselPhase(game, NOW)).toBe("upcoming");
  });

  it("includes public pickup the User joined", () => {
    const game = carouselCandidate({
      id: "public-joined",
      groupId: null,
      viewerHasGameAdmit: true,
    });
    expect(isOnHome(game, NOW)).toBe(true);
  });

  it("leaves out Games the User organizes and does not play", () => {
    const game = carouselCandidate({
      id: "organizer-empty",
      createdBy: VIEWER_ID,
      viewerIsOrganizer: true,
      viewerHasGameAdmit: false,
    });
    expect(isOnHome(game, NOW)).toBe(false);
  });

  it("excludes waitlisted-only Users", () => {
    const game = carouselCandidate({
      id: "waitlisted",
      viewerHasGameAdmit: false,
      viewerIsOrganizer: false,
    });
    expect(isOnHome(game, NOW)).toBe(false);
  });

  it("excludes unjoined Group members", () => {
    const game = carouselCandidate({
      id: "group-spectator",
      groupId: MEMBER_GROUP,
    });
    expect(isOnHome(game, NOW)).toBe(false);
  });

  it("excludes cancelled Games", () => {
    const game = carouselCandidate({
      id: "cancelled",
      cancelledAt: NOW,
      viewerHasGameAdmit: true,
    });
    expect(isOnHome(game, NOW)).toBe(false);
    expect(isGameLive(game, NOW)).toBe(false);
  });

  it("treats before-window Games as upcoming", () => {
    const game = carouselCandidate({
      id: "upcoming",
      viewerHasGameAdmit: true,
      windowStart: new Date("2026-09-01T18:00:00.000Z"),
      windowEnd: new Date("2026-09-01T20:00:00.000Z"),
    });
    expect(homeCarouselPhase(game, NOW)).toBe("upcoming");
    expect(isOnHome(game, NOW)).toBe(true);
  });

  it("treats in-window Games as ongoing", () => {
    const game = carouselCandidate({
      id: "ongoing",
      viewerHasGameAdmit: true,
      windowStart: new Date("2026-08-31T15:00:00.000Z"),
      windowEnd: new Date("2026-08-31T18:00:00.000Z"),
    });
    expect(homeCarouselPhase(game, NOW)).toBe("ongoing");
    expect(isOnHome(game, NOW)).toBe(true);
  });

  it("excludes Games after the live window when they are not needs-results", () => {
    const game = carouselCandidate({
      id: "finished",
      viewerHasGameAdmit: true,
      windowStart: new Date("2026-08-01T18:00:00.000Z"),
      windowEnd: new Date("2026-08-01T20:00:00.000Z"),
      matches: [
        {
          startTime: new Date("2026-08-01T18:00:00.000Z"),
          status: "completed",
        },
      ],
    });
    expect(isGameLive(game, NOW)).toBe(false);
    expect(isOnHome(game, NOW)).toBe(false);
    expect(homeCarouselPhase(game, NOW)).toBeNull();
  });

  it("returns every matching live Game, ongoing before upcoming, soonest first", () => {
    const laterUpcoming = carouselCandidate({
      id: "later-upcoming",
      viewerHasGameAdmit: true,
      windowStart: new Date("2026-09-03T18:00:00.000Z"),
      windowEnd: new Date("2026-09-03T20:00:00.000Z"),
    });
    const soonerUpcoming = carouselCandidate({
      id: "sooner-upcoming",
      viewerHasGameAdmit: true,
      windowStart: new Date("2026-09-02T18:00:00.000Z"),
      windowEnd: new Date("2026-09-02T20:00:00.000Z"),
    });
    const ongoing = carouselCandidate({
      id: "ongoing",
      viewerHasGameAdmit: true,
      windowStart: new Date("2026-08-31T15:00:00.000Z"),
      windowEnd: new Date("2026-08-31T18:00:00.000Z"),
    });
    const spectator = carouselCandidate({ id: "spectator" });
    const fifth = carouselCandidate({
      id: "fifth-upcoming",
      viewerHasGameAdmit: true,
      windowStart: new Date("2026-09-04T18:00:00.000Z"),
      windowEnd: new Date("2026-09-04T20:00:00.000Z"),
    });
    const fourth = carouselCandidate({
      id: "fourth-upcoming",
      viewerHasGameAdmit: true,
      windowStart: new Date("2026-09-03T12:00:00.000Z"),
      windowEnd: new Date("2026-09-03T14:00:00.000Z"),
    });
    const sorted = filterAndSortHomeCarouselGames(
      [laterUpcoming, spectator, fifth, ongoing, soonerUpcoming, fourth],
      NOW,
    );
    expect(sorted.map((game) => game.id)).toEqual([
      "ongoing",
      "sooner-upcoming",
      "fourth-upcoming",
      "later-upcoming",
      "fifth-upcoming",
    ]);
  });

  it("retains finished at-cap Games with an uncompleted Match", () => {
    const game = finishedUncompleted({ id: "needs-results" });
    expect(isGameLive(game, NOW)).toBe(false);
    expect(homeCarouselPhase(game, NOW)).toBe("needs_results");
    expect(isOnHome(game, NOW)).toBe(true);
  });

  it("keeps an ended Game for 24 hours after its window, then drops it", () => {
    const endedAt = new Date("2026-08-30T20:00:00.000Z").getTime();
    const hoursAfter = (hours: number) =>
      new Date(endedAt + hours * 60 * 60 * 1000);
    const game = finishedUncompleted({ id: "one-day" });
    expect(homeCarouselViewerPhase(game, hoursAfter(1))).toBe("needs_results");
    expect(homeCarouselViewerPhase(game, hoursAfter(23))).toBe("needs_results");
    expect(homeCarouselViewerPhase(game, hoursAfter(24))).toBeNull();
    expect(homeCarouselPhase(game, hoursAfter(24))).toBe("needs_results");
  });

  it("keeps an ended Game while the other side's score waits on the viewer", () => {
    const game = finishedUncompleted({
      id: "to-confirm",
      viewerScoreStep: "confirm",
    });
    expect(homeCarouselViewerPhase(game, NOW)).toBe("needs_results");
  });

  it("drops an ended Game that asks nothing of the viewer", () => {
    const game = finishedUncompleted({
      id: "nothing-to-do",
      viewerScoreStep: null,
    });
    expect(isOnHome(game, NOW)).toBe(false);
  });

  it("uses occupancy at cap, not registration status full", () => {
    const game = finishedUncompleted({
      id: "closed-but-full",
      registeredUserCount: 4,
    });
    expect(isHomeCarouselAtCap(game)).toBe(true);
    expect(isHomeCarouselNeedsResults(game, NOW)).toBe(true);
  });

  it("uses team occupancy for team-only Games", () => {
    const under = finishedUncompleted({
      id: "team-under",
      registrationMode: "team_only",
      registeredUserCount: 4,
      registeredTeamCount: 1,
    });
    const atCap = finishedUncompleted({
      id: "team-cap",
      registrationMode: "team_only",
      registeredUserCount: 2,
      registeredTeamCount: 2,
    });
    expect(isHomeCarouselNeedsResults(under, NOW)).toBe(false);
    expect(homeCarouselPhase(atCap, NOW)).toBe("needs_results");
  });

  it("never needs results for the retired Americano format", () => {
    const game = finishedUncompleted({
      id: "americano",
      format: "americano",
    });
    expect(isHomeCarouselNeedsResults(game, NOW)).toBe(false);
  });

  it("counts a Friendly tournament as needing results until every remaining Match is completed", () => {
    const game = finishedUncompleted({
      id: "tournament",
      format: "friendly_tournament",
      matches: [
        {
          startTime: new Date("2026-08-01T18:00:00.000Z"),
          status: "completed",
        },
        {
          startTime: new Date("2026-08-01T19:00:00.000Z"),
          status: "pending",
        },
      ],
    });
    expect(homeCarouselPhase(game, NOW)).toBe("needs_results");
    const done = finishedUncompleted({
      id: "tournament-done",
      format: "friendly_tournament",
      matches: [
        {
          startTime: new Date("2026-08-01T18:00:00.000Z"),
          status: "completed",
        },
        {
          startTime: new Date("2026-08-01T19:00:00.000Z"),
          status: "cancelled",
        },
      ],
    });
    expect(isHomeCarouselNeedsResults(done, NOW)).toBe(false);
  });

  it("orders needs-results (oldest first), then ongoing, then upcoming", () => {
    const olderNeeds = finishedUncompleted({
      id: "older-needs",
      windowStart: new Date("2026-08-30T17:00:00.000Z"),
      windowEnd: new Date("2026-08-30T19:00:00.000Z"),
    });
    const newerNeeds = finishedUncompleted({
      id: "newer-needs",
      windowStart: new Date("2026-08-30T18:00:00.000Z"),
      windowEnd: new Date("2026-08-30T20:00:00.000Z"),
    });
    const ongoing = carouselCandidate({
      id: "ongoing",
      viewerHasGameAdmit: true,
      windowStart: new Date("2026-08-31T15:00:00.000Z"),
      windowEnd: new Date("2026-08-31T18:00:00.000Z"),
    });
    const upcoming = carouselCandidate({
      id: "upcoming",
      viewerHasGameAdmit: true,
    });
    const sorted = filterAndSortHomeCarouselGames(
      [upcoming, newerNeeds, ongoing, olderNeeds],
      NOW,
    );
    expect(sorted.map((game) => game.id)).toEqual([
      "older-needs",
      "newer-needs",
      "ongoing",
      "upcoming",
    ]);
  });

  it("does not change the Games hub My Groups membership filter", () => {
    const unjoinedGroupGame = {
      ...candidate({ id: "member-unjoined" }),
      isPublic: false,
      createdBy: OTHER_USER,
      viewerIsParticipant: false,
    };
    expect(
      isMyGamesHubGame(
        unjoinedGroupGame,
        new Set([MEMBER_GROUP]),
        VIEWER_ID,
        NOW,
      ),
    ).toBe(true);
    expect(isOnHome(carouselCandidate({ id: "member-unjoined" }), NOW)).toBe(
      false,
    );
  });
});

async function insertUser(database: TestDatabase, email: string) {
  const [row] = await database
    .insert(user)
    .values({ name: email.split("@")[0] ?? "Test User", email })
    .returning({ id: user.id });
  if (!row) {
    throw new Error("Failed to insert user");
  }
  return row;
}

async function insertVenue(database: TestDatabase) {
  const [row] = await database
    .insert(venues)
    .values({
      name: `Venue ${crypto.randomUUID()}`,
      city: "Lisbon",
      country: "PT",
    })
    .returning({ id: venues.id });
  if (!row) {
    throw new Error("Failed to insert venue");
  }
  return row;
}

async function insertGroup(
  database: TestDatabase,
  createdBy: string,
  venueId?: string,
) {
  const [row] = await database
    .insert(groups)
    .values({
      name: `Group ${crypto.randomUUID()}`,
      createdBy,
      venueId,
    })
    .returning({ id: groups.id });
  if (!row) {
    throw new Error("Failed to insert group");
  }
  return row;
}

async function insertGame(
  database: TestDatabase,
  args: {
    createdBy: string;
    venueId: string;
    isPublic?: boolean;
    groupId?: string | null;
    format?: (typeof GameFormatEnum)[keyof typeof GameFormatEnum];
    windowStart?: Date;
    windowEnd?: Date;
    cancelledAt?: Date | null;
  },
) {
  const [row] = await database
    .insert(games)
    .values({
      format: args.format ?? GameFormatEnum.FRIENDLY_GAME,
      registrationMode: GameRegistrationModeEnum.INDIVIDUAL,
      venueId: args.venueId,
      createdBy: args.createdBy,
      groupId: args.groupId ?? null,
      isPublic: args.isPublic ?? false,
      playersAllowed: 4,
      teamsAllowed: 2,
      windowStart: args.windowStart ?? new Date("2026-09-01T18:00:00.000Z"),
      windowEnd: args.windowEnd ?? new Date("2026-09-01T20:00:00.000Z"),
      cancelledAt: args.cancelledAt ?? null,
    })
    .returning();
  if (!row) {
    throw new Error("Failed to insert game");
  }
  await database.insert(matches).values({ gameId: row.id });
  return row;
}

async function completeInsertedMatch(database: TestDatabase, gameId: string) {
  await database
    .update(matches)
    .set({
      status: MatchStatusEnum.COMPLETED,
      startTime: new Date("2026-08-01T18:00:00.000Z"),
    })
    .where(eq(matches.gameId, gameId));
}

describe("Home carousel list", () => {
  it("lists the Games the User is on and drops organized-only, waitlisted, spectators, cancelled, and finished", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "carousel-viewer@example.com");
      const other = await insertUser(db, "carousel-other@example.com");
      const venue = await insertVenue(db);
      const memberGroup = await insertGroup(db, other.id);
      await db.insert(groupMembers).values({
        groupId: memberGroup.id,
        userId: viewer.id,
      });

      const admitted = await insertGame(db, {
        createdBy: other.id,
        venueId: venue.id,
      });
      await db.insert(gamePlayers).values({
        gameId: admitted.id,
        userId: viewer.id,
      });

      const publicJoined = await insertGame(db, {
        createdBy: other.id,
        venueId: venue.id,
        isPublic: true,
      });
      await db.insert(gamePlayers).values({
        gameId: publicJoined.id,
        userId: viewer.id,
      });

      const organizerEmpty = await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
      });

      const waitlisted = await insertGame(db, {
        createdBy: other.id,
        venueId: venue.id,
      });
      await db.insert(gameWaitlist).values({
        gameId: waitlisted.id,
        userId: viewer.id,
      });

      const spectatorGroupGame = await insertGame(db, {
        createdBy: other.id,
        venueId: venue.id,
        groupId: memberGroup.id,
      });

      const cancelled = await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
        cancelledAt: NOW,
      });

      const finished = await insertGame(db, {
        createdBy: viewer.id,
        venueId: venue.id,
        windowStart: new Date("2026-08-01T18:00:00.000Z"),
        windowEnd: new Date("2026-08-01T20:00:00.000Z"),
      });
      await completeInsertedMatch(db, finished.id);

      const rows = await listHomeCarouselGames(db, viewer.id, NOW);
      const ids = rows.map((row) => row.id);

      expect(ids).toEqual(
        expect.arrayContaining([admitted.id, publicJoined.id]),
      );
      expect(ids).not.toContain(organizerEmpty.id);
      expect(ids).not.toContain(waitlisted.id);
      expect(ids).not.toContain(spectatorGroupGame.id);
      expect(ids).not.toContain(cancelled.id);
      expect(ids).not.toContain(finished.id);
      expect(rows.every((row) => row.phase === "upcoming")).toBe(true);

      const hubIds = (await listMyGamesHubRows(db, viewer.id, NOW)).map(
        (row) => row.id,
      );
      expect(hubIds).toContain(spectatorGroupGame.id);
      expect(hubIds).toContain(waitlisted.id);
    } finally {
      await close();
    }
  });

  it("shows an Organizer a Club Group Game only once they take a seat", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "club-organizer@example.com");
      const creator = await insertUser(db, "club-creator@example.com");
      const member = await insertUser(db, "club-member@example.com");
      const venue = await insertVenue(db);
      const clubGroup = await insertGroup(db, creator.id, venue.id);
      await db.insert(groupMembers).values([
        {
          groupId: clubGroup.id,
          userId: organizer.id,
          role: GroupMemberRoleEnum.ORGANIZER,
        },
        { groupId: clubGroup.id, userId: member.id },
      ]);
      const game = await insertGame(db, {
        createdBy: creator.id,
        venueId: venue.id,
        groupId: clubGroup.id,
      });

      const organizerRows = await listHomeCarouselGames(db, organizer.id, NOW);
      expect(organizerRows).toEqual([]);

      const creatorRows = await listHomeCarouselGames(db, creator.id, NOW);
      expect(creatorRows).toEqual([]);

      await db
        .insert(gamePlayers)
        .values({ gameId: game.id, userId: organizer.id });
      const playingRows = await listHomeCarouselGames(db, organizer.id, NOW);
      expect(playingRows).toEqual([
        expect.objectContaining({ id: game.id, viewerIsOrganizer: true }),
      ]);

      const memberRows = await listHomeCarouselGames(db, member.id, NOW);
      expect(memberRows).toEqual([]);
    } finally {
      await close();
    }
  });

  it("returns more than four matching Games with no cap", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "uncapped@example.com");
      const venue = await insertVenue(db);
      const created = [];
      for (let index = 0; index < 5; index += 1) {
        const game = await insertGame(db, {
          createdBy: viewer.id,
          venueId: venue.id,
          windowStart: new Date(`2026-09-0${index + 1}T18:00:00.000Z`),
          windowEnd: new Date(`2026-09-0${index + 1}T20:00:00.000Z`),
        });
        await db
          .insert(gamePlayers)
          .values({ gameId: game.id, userId: viewer.id });
        created.push(game);
      }

      const rows = await listHomeCarouselGames(db, viewer.id, NOW);
      expect(rows).toHaveLength(5);
      expect(rows.map((row) => row.id)).toEqual(created.map((game) => game.id));
    } finally {
      await close();
    }
  });

  it("wires Home to the dedicated carousel list and leaves stats at completed-Match zeros", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const viewer = await insertUser(db, "home-wire@example.com");
      const other = await insertUser(db, "home-wire-other@example.com");
      const venue = await insertVenue(db);
      const memberGroup = await insertGroup(db, other.id);
      await db.insert(groupMembers).values({
        groupId: memberGroup.id,
        userId: viewer.id,
      });
      const spectatorGame = await insertGame(db, {
        createdBy: other.id,
        venueId: venue.id,
        groupId: memberGroup.id,
        windowStart: new Date("2099-01-01T18:00:00.000Z"),
        windowEnd: new Date("2099-01-01T20:00:00.000Z"),
      });
      const joined = await insertGame(db, {
        createdBy: other.id,
        venueId: venue.id,
        isPublic: true,
        windowStart: new Date("2099-01-01T18:00:00.000Z"),
        windowEnd: new Date("2099-01-01T20:00:00.000Z"),
      });
      await db.insert(gamePlayers).values({
        gameId: joined.id,
        userId: viewer.id,
      });

      const result = await loadHome(db, { userId: viewer.id });
      expect(result.carouselGames.map((game) => game.id)).toEqual([joined.id]);
      expect(result.carouselGames[0]?.phase).toBe("upcoming");
      expect(result.gamesPlayed).toBe(0);
      expect(result.gamesWon).toBe(0);
      expect(result.gamesLost).toBe(0);
      expect(result.setsWon).toBe(0);

      const hubIds = (await listMyGamesHubRows(db, viewer.id, NOW)).map(
        (row) => row.id,
      );
      expect(hubIds).toContain(spectatorGame.id);
      expect(hubIds).toContain(joined.id);
    } finally {
      await close();
    }
  });

  it("keeps an ended Game on Home for its players until their side has answered the score", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "score-org@example.com");
      const seated = await Promise.all([
        insertUser(db, "score-a@example.com"),
        insertUser(db, "score-b@example.com"),
        insertUser(db, "score-c@example.com"),
        insertUser(db, "score-d@example.com"),
      ]);
      const venue = await insertVenue(db);
      const liveWindow = {
        windowStart: new Date(Date.now() - 60 * 60 * 1000),
        windowEnd: new Date(Date.now() + 24 * 60 * 60 * 1000),
      };
      const game = await insertGame(db, {
        createdBy: organizer.id,
        venueId: venue.id,
        ...liveWindow,
      });
      const seats = [
        { sideIndex: 1, position: "left" as const },
        { sideIndex: 1, position: "right" as const },
        { sideIndex: 2, position: "left" as const },
        { sideIndex: 2, position: "right" as const },
      ];
      for (const [index, player] of seated.entries()) {
        const result = await admit(db, {
          game,
          door: "register",
          party: {
            kind: "user",
            userId: player.id,
            seat: seats[index],
          },
        });
        expect(result).toMatchObject({ ok: true });
      }
      const endedAt = new Date("2026-08-31T10:00:00.000Z");
      await db
        .update(games)
        .set({
          windowStart: new Date("2026-08-31T08:30:00.000Z"),
          windowEnd: endedAt,
        })
        .where(eq(games.id, game.id));
      await db
        .update(matches)
        .set({ startTime: new Date("2026-08-31T08:30:00.000Z") })
        .where(eq(matches.gameId, game.id));

      expect(await listHomeCarouselGames(db, organizer.id, NOW)).toEqual([]);
      const homeOf = (index: number, now = NOW) =>
        listHomeCarouselGames(db, seated[index]!.id, now);
      expect(await homeOf(0)).toEqual([
        expect.objectContaining({
          id: game.id,
          phase: "needs_results",
          canAddResults: true,
          viewerScoreStep: "enter",
        }),
      ]);
      expect(await homeOf(0, new Date("2026-09-01T10:00:00.000Z"))).toEqual([]);

      const match = await db.query.matches.findFirst({
        where: eq(matches.gameId, game.id),
      });
      await db.insert(matchSets).values({
        matchId: match!.id,
        setNumber: 1,
        slot1GamesWon: 6,
        slot2GamesWon: 3,
      });
      await db
        .insert(matchResultConfirmations)
        .values({ matchId: match!.id, userId: seated[0]!.id });
      expect(await homeOf(0)).toEqual([]);
      expect(await homeOf(1)).toEqual([]);
      expect(await homeOf(2)).toEqual([
        expect.objectContaining({ id: game.id, viewerScoreStep: "confirm" }),
      ]);
    } finally {
      await close();
    }
  });

  it("lists a drawn Friendly tournament once, not as the viewer's Matches", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const owner = await insertUser(db, "cup-owner@example.com");
      const venue = await insertVenue(db);
      const courtIds = [];
      for (const name of ["Court 1", "Court 2"]) {
        const [court] = await db
          .insert(courts)
          .values({ venueId: venue.id, name })
          .returning({ id: courts.id });
        if (!court) {
          throw new Error("Failed to insert court");
        }
        courtIds.push(court.id);
      }
      const group = await insertGroup(db, owner.id);
      const windowStart = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const created = await createTournament(db, {
        createdBy: owner.id,
        name: "Friday Cup",
        groupId: group.id,
        isPublic: false,
        registrationMode: "individual",
        teamCount: 4,
        poolCount: 1,
        venueId: venue.id,
        courtIds,
        matchMinutes: 45,
        windowStart,
        windowEnd: new Date(windowStart.getTime() + 4 * 60 * 60 * 1000),
      });
      const players = [];
      for (let index = 0; index < 8; index += 1) {
        const player = await insertUser(db, `cup-player-${index}@example.com`);
        await db
          .insert(groupMembers)
          .values({ groupId: group.id, userId: player.id });
        players.push(player);
      }
      for (const [index, player] of players.entries()) {
        await registerSeat(db, {
          gameId: created.id,
          userId: player.id,
          sideIndex: Math.floor(index / 2) + 1,
          position: index % 2 === 0 ? "left" : "right",
        });
      }
      await drawPools(db, {
        gameId: created.id,
        organizerUserId: owner.id,
        shuffle: (items) => [...items],
      });
      await postPoolDraw(db, { gameId: created.id, organizerUserId: owner.id });

      const viewer = players[0];
      if (!viewer) {
        throw new Error("Missing viewer");
      }
      const hub = await listMyGamesHubRows(db, viewer.id);
      expect(hub.filter((row) => row.id === created.id).length).toBeGreaterThan(
        1,
      );

      const rows = await listHomeCarouselGames(db, viewer.id);
      const cup = rows.filter((row) => row.id === created.id);
      expect(cup).toHaveLength(1);
      expect(cup[0]?.matchId).toBeNull();
      expect(cup[0]?.phase).toBe("upcoming");
    } finally {
      await close();
    }
  });
});
