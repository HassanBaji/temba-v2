import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  games,
  gamePlayers,
  gameWaitlist,
  groupJoinRequests,
  groupMembers,
  groups,
  user,
  venues,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { messagesFor } from "@repo/i18n/messages";

import { requireGame } from "#src/games/access";
import { listGameSeatHolds } from "#src/games/seat-holds";
import { gameById } from "#src/routers/games/byId";
import { createGame } from "#src/routers/games/create";
import { joinGroupFromPublicGame } from "#src/routers/games/joinGroupFromPublicGame";
import { listPublicHubRows } from "#src/routers/games/listPublicPickup";
import { registerSeat } from "#src/routers/games/registerSeat";
import { updateGameJoinSettings } from "#src/routers/games/updateJoinSettings";
import { approveJoinRequest } from "#src/routers/groups/approveJoinRequest";
import { withdrawJoinRequest } from "#src/routers/groups/withdrawJoinRequest";

const HOUR = 60 * 60 * 1000;
const errors = messagesFor("en").publicGames.errors;

async function withDb(run: (db: TestDatabase) => Promise<void>) {
  const { db, close } = await createPgliteDb();
  try {
    await run(db);
  } finally {
    await close();
  }
}

async function insertUser(db: TestDatabase, name: string) {
  const [row] = await db
    .insert(user)
    .values({ name, email: `${name}@example.com` })
    .returning({ id: user.id });
  return row!.id;
}

async function insertVenue(db: TestDatabase, partner = false) {
  const [row] = await db
    .insert(venues)
    .values({
      name: `Venue ${crypto.randomUUID()}`,
      city: "Manama",
      country: "BH",
      partnerAt: partner ? new Date("2026-11-01T10:00:00.000Z") : null,
    })
    .returning({ id: venues.id });
  return row!.id;
}

async function insertGroup(
  db: TestDatabase,
  createdBy: string,
  verified = true,
) {
  const [row] = await db
    .insert(groups)
    .values({
      name: "Gooz of Arad",
      createdBy,
      verifiedAt: verified ? new Date("2026-11-01T10:00:00.000Z") : null,
    })
    .returning({ id: groups.id });
  await db.insert(groupMembers).values({ groupId: row!.id, userId: createdBy });
  return row!.id;
}

function gameInput(createdBy: string, groupId: string, venueId: string) {
  const windowStart = new Date(Date.now() + 72 * HOUR);
  return {
    createdBy,
    groupId,
    venueId,
    isPublic: true,
    format: "friendly_game" as const,
    registrationMode: "individual" as const,
    windowStart,
    windowEnd: new Date(windowStart.getTime() + 2 * HOUR),
  };
}

/** A Verified Group's padel Friendly game shown in Public, three days out. */
async function shownInPublic(
  db: TestDatabase,
  options: { newPlayersAsk?: boolean } = {},
) {
  const owner = await insertUser(db, "owner");
  const groupId = await insertGroup(db, owner);
  const input = gameInput(owner, groupId, await insertVenue(db));
  const created = await createGame(db, { ...input, ...options });
  const game = await requireGame(db, created.id);
  return { owner, groupId, game, windowStart: input.windowStart };
}

async function isMember(db: TestDatabase, groupId: string, userId: string) {
  const row = await db.query.groupMembers.findFirst({
    where: and(
      eq(groupMembers.groupId, groupId),
      eq(groupMembers.userId, userId),
    ),
  });
  return Boolean(row);
}

async function isSeated(db: TestDatabase, gameId: string, userId: string) {
  const row = await db.query.gamePlayers.findFirst({
    where: and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.userId, userId)),
  });
  return Boolean(row);
}

async function requestOf(db: TestDatabase, groupId: string, userId: string) {
  return db.query.groupJoinRequests.findFirst({
    where: and(
      eq(groupJoinRequests.groupId, groupId),
      eq(groupJoinRequests.userId, userId),
    ),
  });
}

describe("a Group's Game shown in Public, at create (ADR-0122)", () => {
  it("is refused on a Group that is not Verified", async () => {
    await withDb(async (db) => {
      const owner = await insertUser(db, "owner");
      const groupId = await insertGroup(db, owner, false);
      await expect(
        createGame(db, gameInput(owner, groupId, await insertVenue(db))),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: errors.verifiedGroupOnly,
      } satisfies Partial<TRPCError>);
      expect(await db.query.games.findMany()).toHaveLength(0);
    });
  });

  it("asks new players first unless told otherwise, and rates as its Group does at any Venue", async () => {
    await withDb(async (db) => {
      const asking = await shownInPublic(db);
      expect(asking.game).toMatchObject({
        isPublic: true,
        groupId: asking.groupId,
        newPlayersAsk: true,
        rated: true,
        groupRated: false,
      });
      const open = await createGame(db, {
        ...gameInput(asking.owner, asking.groupId, await insertVenue(db)),
        newPlayersAsk: false,
      });
      expect(await requireGame(db, open.id)).toMatchObject({
        isPublic: true,
        newPlayersAsk: false,
      });
    });
  });

  it("cannot be a Hidden Game, at create or afterwards", async () => {
    await withDb(async (db) => {
      const { owner, groupId, game } = await shownInPublic(db);
      await expect(
        createGame(db, {
          ...gameInput(owner, groupId, await insertVenue(db)),
          isHidden: true,
        }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: errors.hiddenNotPublic,
      } satisfies Partial<TRPCError>);
      await expect(
        updateGameJoinSettings(db, {
          gameId: game.id,
          userId: owner,
          isHidden: true,
        }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: errors.hiddenNotPublic,
      } satisfies Partial<TRPCError>);
    });
  });
});

describe("a new player on a Group's Game shown in Public", () => {
  it("sees the Game in Public with the Group door, and cannot use the Register doors", async () => {
    await withDb(async (db) => {
      const { owner, groupId, game } = await shownInPublic(db);
      const stranger = await insertUser(db, "stranger");

      const listed = (await listPublicHubRows(db, stranger)).find(
        (row) => row.id === game.id,
      );
      expect(listed).toMatchObject({
        groupId,
        newPlayersAsk: true,
        canRegister: false,
      });

      const detail = await gameById(db, { gameId: game.id, userId: stranger });
      expect(detail.canRegister).toBe(false);
      expect(detail.publicDoor).toEqual({
        group: {
          id: groupId,
          name: "Gooz of Arad",
          imageUrl: null,
          memberCount: 1,
        },
        asks: true,
        approverName: "owner",
        status: "open",
        request: null,
      });

      await expect(
        registerSeat(db, {
          gameId: game.id,
          userId: stranger,
          sideIndex: 1,
          position: "left",
        }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: errors.joinGroupToPlay,
      } satisfies Partial<TRPCError>);

      const asMember = await gameById(db, { gameId: game.id, userId: owner });
      expect(asMember.publicDoor).toBeNull();
      expect(asMember.canRegister).toBe(true);
      await registerSeat(db, {
        gameId: game.id,
        userId: owner,
        sideIndex: 1,
        position: "left",
      });
      expect(await isSeated(db, game.id, owner)).toBe(true);
    });
  });

  it("asks to join and play: a request from Public holds a seat until the Game starts, and approval seats them", async () => {
    await withDb(async (db) => {
      const { owner, groupId, game, windowStart } = await shownInPublic(db);
      const stranger = await insertUser(db, "stranger");

      const sent = await joinGroupFromPublicGame(db, {
        gameId: game.id,
        userId: stranger,
        takeSeat: true,
      });
      expect(sent).toMatchObject({
        outcome: "requested",
        groupId,
        holdsSeat: true,
      });
      expect(await isMember(db, groupId, stranger)).toBe(false);
      expect(await isSeated(db, game.id, stranger)).toBe(false);
      const request = await requestOf(db, groupId, stranger);
      expect(request).toMatchObject({
        status: "pending",
        source: "public_game",
        heldGameId: game.id,
      });
      expect(request?.seatHeldUntil?.getTime()).toBe(windowStart.getTime());

      const queue = await listGameSeatHolds(db, game, owner);
      expect(queue).toHaveLength(1);
      expect(queue[0]).toMatchObject({
        id: request!.id,
        source: "public_game",
        user: { id: stranger },
      });
      expect(await listGameSeatHolds(db, game, stranger)).toEqual([]);

      const detail = await gameById(db, { gameId: game.id, userId: stranger });
      expect(detail.publicDoor).toMatchObject({
        status: "requested",
        request: { id: request!.id, holdsSeat: true },
      });

      const approved = await approveJoinRequest(db, {
        requestId: request!.id,
        userId: owner,
      });
      expect(approved).toEqual({ ok: true, heldSeat: "registered" });
      expect(await isMember(db, groupId, stranger)).toBe(true);
      expect(await isSeated(db, game.id, stranger)).toBe(true);
    });
  });

  it("asks to just join: the request names the Game and holds no seat, until they ask to play too", async () => {
    await withDb(async (db) => {
      const { owner, groupId, game } = await shownInPublic(db);
      const stranger = await insertUser(db, "stranger");

      const sent = await joinGroupFromPublicGame(db, {
        gameId: game.id,
        userId: stranger,
        takeSeat: false,
      });
      expect(sent).toMatchObject({ outcome: "requested", holdsSeat: false });
      expect(await requestOf(db, groupId, stranger)).toMatchObject({
        source: "public_game",
        heldGameId: game.id,
        seatHeldUntil: null,
      });
      expect(await listGameSeatHolds(db, game, owner)).toHaveLength(1);

      const again = await joinGroupFromPublicGame(db, {
        gameId: game.id,
        userId: stranger,
        takeSeat: true,
      });
      expect(again).toMatchObject({
        outcome: "requested",
        holdsSeat: true,
        requestId: (sent as { requestId: string }).requestId,
      });
      expect(await db.query.groupJoinRequests.findMany()).toHaveLength(1);
      expect(
        (await requestOf(db, groupId, stranger))?.seatHeldUntil,
      ).not.toBeNull();

      const kept = await joinGroupFromPublicGame(db, {
        gameId: game.id,
        userId: stranger,
        takeSeat: false,
      });
      expect(kept).toMatchObject({ outcome: "requested", holdsSeat: true });
    });
  });

  it("can take the request back", async () => {
    await withDb(async (db) => {
      const { owner, groupId, game } = await shownInPublic(db);
      const stranger = await insertUser(db, "stranger");
      const sent = await joinGroupFromPublicGame(db, {
        gameId: game.id,
        userId: stranger,
        takeSeat: true,
      });
      if (sent.outcome !== "requested") {
        throw new Error("Expected a request");
      }
      await withdrawJoinRequest(db, {
        requestId: sent.requestId,
        userId: stranger,
      });
      expect(await listGameSeatHolds(db, game, owner)).toEqual([]);
      const detail = await gameById(db, { gameId: game.id, userId: stranger });
      expect(detail.publicDoor).toMatchObject({
        status: "open",
        request: null,
      });
      expect(await isMember(db, groupId, stranger)).toBe(false);
    });
  });

  it("joins straight away where the Game lets them, seated when they asked to play", async () => {
    await withDb(async (db) => {
      const { groupId, game } = await shownInPublic(db, {
        newPlayersAsk: false,
      });
      const player = await insertUser(db, "player");
      const watcher = await insertUser(db, "watcher");

      const door = await gameById(db, { gameId: game.id, userId: player });
      expect(door.publicDoor).toMatchObject({ asks: false, status: "open" });

      expect(
        await joinGroupFromPublicGame(db, {
          gameId: game.id,
          userId: player,
          takeSeat: true,
        }),
      ).toEqual({ outcome: "joined", groupId, seat: "registered" });
      expect(await isMember(db, groupId, player)).toBe(true);
      expect(await isSeated(db, game.id, player)).toBe(true);

      expect(
        await joinGroupFromPublicGame(db, {
          gameId: game.id,
          userId: watcher,
          takeSeat: false,
        }),
      ).toEqual({ outcome: "joined", groupId, seat: null });
      expect(await isMember(db, groupId, watcher)).toBe(true);
      expect(await isSeated(db, game.id, watcher)).toBe(false);
      expect(await db.query.groupJoinRequests.findMany()).toHaveLength(0);

      expect(
        await joinGroupFromPublicGame(db, {
          gameId: game.id,
          userId: watcher,
          takeSeat: true,
        }),
      ).toEqual({ outcome: "already_member", groupId });
    });
  });

  it("joins a full Game's Waitlist when let in straight away", async () => {
    await withDb(async (db) => {
      const { groupId, game } = await shownInPublic(db, {
        newPlayersAsk: false,
      });
      for (const name of ["a", "b", "c", "d"]) {
        const userId = await insertUser(db, name);
        await joinGroupFromPublicGame(db, {
          gameId: game.id,
          userId,
          takeSeat: true,
        });
      }
      const late = await insertUser(db, "late");
      expect(
        await joinGroupFromPublicGame(db, {
          gameId: game.id,
          userId: late,
          takeSeat: true,
        }),
      ).toEqual({ outcome: "joined", groupId, seat: "waitlisted" });
      expect(await isSeated(db, game.id, late)).toBe(false);
      expect(
        await db.query.gameWaitlist.findFirst({
          where: and(
            eq(gameWaitlist.gameId, game.id),
            eq(gameWaitlist.userId, late),
          ),
        }),
      ).toBeDefined();
    });
  });

  it("is refused on a Game that is not shown in Public, and on one whose registration has closed", async () => {
    await withDb(async (db) => {
      const { owner, groupId, game } = await shownInPublic(db);
      const stranger = await insertUser(db, "stranger");
      const input = gameInput(owner, groupId, await insertVenue(db));
      const membersOnly = await createGame(db, { ...input, isPublic: false });
      await expect(
        joinGroupFromPublicGame(db, {
          gameId: membersOnly.id,
          userId: stranger,
          takeSeat: true,
        }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: errors.notShownInPublic,
      } satisfies Partial<TRPCError>);

      await db
        .update(games)
        .set({ registrationClosedAt: new Date() })
        .where(eq(games.id, game.id));
      await expect(
        joinGroupFromPublicGame(db, {
          gameId: game.id,
          userId: stranger,
          takeSeat: true,
        }),
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: messagesFor("en").game.errors.notOpen,
      } satisfies Partial<TRPCError>);
      expect(
        await joinGroupFromPublicGame(db, {
          gameId: game.id,
          userId: stranger,
          takeSeat: false,
        }),
      ).toMatchObject({ outcome: "requested", holdsSeat: false });
    });
  });
});
