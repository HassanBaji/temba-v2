import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import {
  GameFormatEnum,
  gameInviteLinks,
  gameJoinRequests,
  gamePlayers,
  gameTeamPlayers,
  gameWaitlist,
  games,
  groupMembers,
  groups,
  GroupTypeEnum,
  gameJoinRequestVotes,
  matches,
  notifications,
  user,
  venues,
} from "@repo/db/schema";
import { createPgliteDb, type TestDatabase } from "@repo/db/testing";
import { messagesFor } from "@repo/i18n/messages";

import { listMyGamesHubRows } from "#src/games/list-my-games";
import { acceptInviteLink } from "#src/routers/games/acceptInviteLink";
import { acceptLookupInvite } from "#src/routers/games/acceptLookupInvite";
import { approveJoinRequest } from "#src/routers/games/approveJoinRequest";
import { gameById } from "#src/routers/games/byId";
import { createGame } from "#src/routers/games/create";
import { createInviteLink } from "#src/routers/games/createInviteLink";
import { leaveGame } from "#src/routers/games/leave";
import { kick } from "#src/routers/games/kick";
import { previewInviteLink } from "#src/routers/games/previewInviteLink";
import { registerSeat } from "#src/routers/games/registerSeat";
import { registerWithPartner } from "#src/routers/games/registerWithPartner";
import { rejectJoinRequest } from "#src/routers/games/rejectJoinRequest";
import { sendLookupInvite } from "#src/routers/games/sendLookupInvite";
import { updateGameJoinSettings } from "#src/routers/games/updateJoinSettings";
import { withdrawJoinRequest } from "#src/routers/games/withdrawJoinRequest";
import { groupById } from "#src/routers/groups/byId";
import { mine } from "#src/routers/groups/mine";
import { listWaitingRequests } from "#src/routers/notifications/waitingRequests";

const HOUR = 60 * 60 * 1000;
const errors = messagesFor("en").game.errors;

async function insertUser(database: TestDatabase, name: string) {
  const [row] = await database
    .insert(user)
    .values({ name, email: `${name.toLowerCase()}@example.com` })
    .returning({ id: user.id });
  if (!row) {
    throw new Error("Failed to insert user");
  }
  return row.id;
}

async function insertVenue(database: TestDatabase) {
  const [venue] = await database
    .insert(venues)
    .values({
      name: `Venue ${crypto.randomUUID()}`,
      city: "Manama",
      country: "BH",
    })
    .returning({ id: venues.id });
  if (!venue) {
    throw new Error("Failed to insert venue");
  }
  return venue.id;
}

async function insertGroup(
  database: TestDatabase,
  createdBy: string,
  memberIds: string[] = [],
) {
  const [group] = await database
    .insert(groups)
    .values({ name: "Loose Squad", type: GroupTypeEnum.PRIVATE, createdBy })
    .returning({ id: groups.id });
  if (!group) {
    throw new Error("Failed to insert group");
  }
  await database.insert(groupMembers).values(
    [createdBy, ...memberIds].map((userId) => ({
      groupId: group.id,
      userId,
    })),
  );
  return group.id;
}

async function insertGroupGame(
  database: TestDatabase,
  args: {
    createdBy: string;
    groupId: string;
    requiresApproval?: boolean;
    isHidden?: boolean;
    playersAllowed?: number;
  },
) {
  const windowStart = new Date(Date.now() + 24 * HOUR);
  const [game] = await database
    .insert(games)
    .values({
      format: GameFormatEnum.FRIENDLY_GAME,
      venueId: await insertVenue(database),
      createdBy: args.createdBy,
      groupId: args.groupId,
      requiresApproval: args.requiresApproval ?? false,
      isHidden: args.isHidden ?? false,
      playersAllowed: args.playersAllowed ?? 4,
      teamsAllowed: 2,
      windowStart,
      windowEnd: new Date(windowStart.getTime() + 2 * HOUR),
    })
    .returning();
  if (!game) {
    throw new Error("Failed to insert game");
  }
  await database.insert(matches).values({ gameId: game.id });
  return game;
}

async function mintToken(
  database: TestDatabase,
  gameId: string,
  userId: string,
) {
  const created = await createInviteLink(database, {
    gameId,
    userId,
    origin: "https://temba.test",
  });
  const row = await database.query.gameInviteLinks.findFirst({
    where: eq(gameInviteLinks.id, created.id),
  });
  if (!row) {
    throw new Error("Invite link row missing");
  }
  return row.token;
}

async function isOnGame(
  database: TestDatabase,
  gameId: string,
  userId: string,
) {
  const row = await database.query.gamePlayers.findFirst({
    where: and(eq(gamePlayers.gameId, gameId), eq(gamePlayers.userId, userId)),
  });
  return Boolean(row);
}

async function requestOf(
  database: TestDatabase,
  gameId: string,
  userId: string,
) {
  return database.query.gameJoinRequests.findFirst({
    where: and(
      eq(gameJoinRequests.gameId, gameId),
      eq(gameJoinRequests.userId, userId),
    ),
  });
}

async function noticeTypesFor(database: TestDatabase, userId: string) {
  const rows = await database.query.notifications.findMany({
    where: eq(notifications.recipientUserId, userId),
    columns: { type: true },
  });
  return rows.map((row) => row.type);
}

function expectTrpc(error: unknown, code: TRPCError["code"], message: string) {
  expect(error).toBeInstanceOf(TRPCError);
  if (error instanceof TRPCError) {
    expect(error.code).toBe(code);
    expect(error.message).toBe(message);
  }
}

describe("a Game that requires approval", () => {
  it("turns Register into a Game join request the Organizer approves", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const player = await insertUser(db, "Player");
      const groupId = await insertGroup(db, organizer, [player]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });

      const asked = await registerSeat(db, {
        gameId: game.id,
        userId: player,
        sideIndex: 2,
        position: "right",
      });
      expect(asked).toEqual({ ok: true, waitlisted: false, requested: true });
      expect(await isOnGame(db, game.id, player)).toBe(false);
      expect(await noticeTypesFor(db, organizer)).toContain(
        "game_join_requested",
      );

      const asPlayer = await gameById(db, { gameId: game.id, userId: player });
      expect(asPlayer).toMatchObject({
        requiresApproval: true,
        viewerNeedsApproval: true,
        joinRequest: { status: "pending" },
        canRegister: false,
        pendingJoinRequests: [],
      });
      const asOrganizer = await gameById(db, {
        gameId: game.id,
        userId: organizer,
      });
      expect(asOrganizer.viewerNeedsApproval).toBe(false);
      expect(asOrganizer.pendingJoinRequests).toMatchObject([
        {
          user: { id: player },
          heldSeat: { kind: "position", sideIndex: 2, position: "right" },
        },
      ]);

      const waiting = await listWaitingRequests(db, { userId: organizer });
      expect(waiting).toMatchObject([
        { kind: "game_join", user: { id: player }, requesterInGroup: true },
      ]);

      const request = await requestOf(db, game.id, player);
      const approved = await approveJoinRequest(db, {
        requestId: request?.id ?? "",
        userId: organizer,
      });
      expect(approved).toEqual({ ok: true, seated: "registered" });
      const seat = await db.query.gameTeamPlayers.findFirst({
        where: eq(gameTeamPlayers.position, "right"),
        with: { gamePlayer: true, gameTeam: true },
      });
      expect(seat?.gamePlayer.userId).toBe(player);
      expect(seat?.gameTeam.sideIndex).toBe(2);
      expect(await noticeTypesFor(db, player)).toContain("game_join_approved");
      expect(await listWaitingRequests(db, { userId: organizer })).toEqual([]);
    } finally {
      await close();
    }
  });

  it("seats its Organizers and anyone they invited without a request", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const invited = await insertUser(db, "Invited");
      const groupId = await insertGroup(db, organizer, [invited]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });

      expect(
        await registerSeat(db, {
          gameId: game.id,
          userId: organizer,
          sideIndex: 1,
          position: "left",
        }),
      ).toMatchObject({ requested: false });

      const { sent } = await sendLookupInvite(db, {
        gameId: game.id,
        userId: organizer,
        userIds: [invited],
      });
      await acceptLookupInvite(db, {
        inviteId: sent[0]?.id ?? "",
        userId: invited,
        sideIndex: 1,
        position: "right",
      });
      expect(await isOnGame(db, game.id, invited)).toBe(true);
      expect(await requestOf(db, game.id, invited)).toBeUndefined();
    } finally {
      await close();
    }
  });

  it("lets a declined player ask again and a waiting one withdraw", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const player = await insertUser(db, "Player");
      const groupId = await insertGroup(db, organizer, [player]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });
      const ask = () =>
        registerSeat(db, {
          gameId: game.id,
          userId: player,
          sideIndex: 1,
          position: "left",
        });

      await ask();
      const first = await requestOf(db, game.id, player);
      await rejectJoinRequest(db, {
        requestId: first?.id ?? "",
        userId: organizer,
      });
      expect((await requestOf(db, game.id, player))?.status).toBe("rejected");
      expect(await noticeTypesFor(db, player)).toContain("game_join_declined");
      const declined = await gameById(db, { gameId: game.id, userId: player });
      expect(declined).toMatchObject({
        joinRequest: { status: "rejected" },
        canRegister: true,
      });

      await ask();
      expect((await requestOf(db, game.id, player))?.status).toBe("pending");

      expect(
        await withdrawJoinRequest(db, { gameId: game.id, userId: player }),
      ).toEqual({ ok: true, withdrawn: true });
      expect(await requestOf(db, game.id, player)).toBeUndefined();
    } finally {
      await close();
    }
  });

  it("only lets an Organizer answer a request", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const player = await insertUser(db, "Player");
      const other = await insertUser(db, "Other");
      const groupId = await insertGroup(db, organizer, [player, other]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });
      await registerSeat(db, {
        gameId: game.id,
        userId: player,
        sideIndex: 1,
        position: "left",
      });
      const request = await requestOf(db, game.id, player);
      const error = await approveJoinRequest(db, {
        requestId: request?.id ?? "",
        userId: other,
      }).catch((caught: unknown) => caught);
      expectTrpc(error, "FORBIDDEN", errors.organizerOnly);
      expect(await isOnGame(db, game.id, player)).toBe(false);
    } finally {
      await close();
    }
  });

  it("asks a kicked player again", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const player = await insertUser(db, "Player");
      const groupId = await insertGroup(db, organizer, [player]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });
      const ask = () =>
        registerSeat(db, {
          gameId: game.id,
          userId: player,
          sideIndex: 1,
          position: "left",
        });
      await ask();
      const request = await requestOf(db, game.id, player);
      await approveJoinRequest(db, {
        requestId: request?.id ?? "",
        userId: organizer,
      });
      await kick(db, {
        gameId: game.id,
        organizerUserId: organizer,
        userId: player,
      });

      expect(await ask()).toMatchObject({ requested: true });
      expect(await isOnGame(db, game.id, player)).toBe(false);
    } finally {
      await close();
    }
  });

  it("asks a kicked player again even when a Lookup invite had cleared them", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const invited = await insertUser(db, "Invited");
      const groupId = await insertGroup(db, organizer, [invited]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });
      const { sent } = await sendLookupInvite(db, {
        gameId: game.id,
        userId: organizer,
        userIds: [invited],
      });
      await acceptLookupInvite(db, {
        inviteId: sent[0]?.id ?? "",
        userId: invited,
        sideIndex: 1,
        position: "left",
      });
      await kick(db, {
        gameId: game.id,
        organizerUserId: organizer,
        userId: invited,
      });

      expect(
        await registerSeat(db, {
          gameId: game.id,
          userId: invited,
          sideIndex: 1,
          position: "left",
        }),
      ).toMatchObject({ requested: true });
      expect(await isOnGame(db, game.id, invited)).toBe(false);
    } finally {
      await close();
    }
  });

  it("asks for a partner the Organizers have not approved, whoever names them", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const cleared = await insertUser(db, "Cleared");
      const partner = await insertUser(db, "Partner");
      const groupId = await insertGroup(db, organizer, [cleared, partner]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });
      await sendLookupInvite(db, {
        gameId: game.id,
        userId: organizer,
        userIds: [cleared],
      });

      expect(
        await registerWithPartner(db, {
          gameId: game.id,
          userId: cleared,
          partnerUserId: partner,
          sideIndex: 1,
          position: "left",
        }),
      ).toMatchObject({ requested: true });
      expect(await isOnGame(db, game.id, cleared)).toBe(false);
      expect(await isOnGame(db, game.id, partner)).toBe(false);

      const request = await requestOf(db, game.id, cleared);
      await approveJoinRequest(db, {
        requestId: request?.id ?? "",
        userId: organizer,
      });
      expect(await isOnGame(db, game.id, cleared)).toBe(true);
      expect(await isOnGame(db, game.id, partner)).toBe(true);
    } finally {
      await close();
    }
  });

  it("gives the join action back to a waiting requester once approval is turned off", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const player = await insertUser(db, "Player");
      const groupId = await insertGroup(db, organizer, [player]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });
      const seat = {
        gameId: game.id,
        userId: player,
        sideIndex: 1,
        position: "left" as const,
      };
      await registerSeat(db, seat);
      await updateGameJoinSettings(db, {
        gameId: game.id,
        userId: organizer,
        requiresApproval: false,
      });

      const details = await gameById(db, { gameId: game.id, userId: player });
      expect(details).toMatchObject({
        canRegister: true,
        viewerNeedsApproval: false,
        joinRequest: null,
      });
      const [row] = await listMyGamesHubRows(db, player);
      expect(row).toMatchObject({
        canRegister: true,
        joinRequestPending: false,
      });
      expect(await registerSeat(db, seat)).toMatchObject({ requested: false });
      expect((await requestOf(db, game.id, player))?.status).toBe("approved");
    } finally {
      await close();
    }
  });

  it("seats a requester and the partner they named together", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const player = await insertUser(db, "Player");
      const partner = await insertUser(db, "Partner");
      const groupId = await insertGroup(db, organizer, [player, partner]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });

      expect(
        await registerWithPartner(db, {
          gameId: game.id,
          userId: player,
          partnerUserId: partner,
          sideIndex: 2,
          position: "left",
        }),
      ).toMatchObject({ requested: true });
      expect(await isOnGame(db, game.id, partner)).toBe(false);

      const request = await requestOf(db, game.id, player);
      expect(request?.partnerUserId).toBe(partner);
      expect(
        await approveJoinRequest(db, {
          requestId: request?.id ?? "",
          userId: organizer,
        }),
      ).toEqual({ ok: true, seated: "registered" });
      expect(await isOnGame(db, game.id, player)).toBe(true);
      expect(await isOnGame(db, game.id, partner)).toBe(true);
    } finally {
      await close();
    }
  });

  it("puts an approved requester on the Waitlist of a Game that filled up", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const player = await insertUser(db, "Player");
      const others = await Promise.all(
        ["One", "Two", "Three", "Four"].map((name) => insertUser(db, name)),
      );
      const groupId = await insertGroup(db, organizer, [player, ...others]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });
      await registerSeat(db, {
        gameId: game.id,
        userId: player,
        sideIndex: 1,
        position: "left",
      });
      await updateGameJoinSettings(db, {
        gameId: game.id,
        userId: organizer,
        requiresApproval: false,
      });
      const seats = [
        [1, "left"],
        [1, "right"],
        [2, "left"],
        [2, "right"],
      ] as const;
      for (const [index, userId] of others.entries()) {
        const [sideIndex, position] = seats[index] ?? seats[0];
        await registerSeat(db, {
          gameId: game.id,
          userId,
          sideIndex,
          position,
        });
      }

      // Turning approval off admitted nobody: the request still waits.
      const request = await requestOf(db, game.id, player);
      expect(request?.status).toBe("pending");
      expect(
        await approveJoinRequest(db, {
          requestId: request?.id ?? "",
          userId: organizer,
        }),
      ).toEqual({ ok: true, seated: "waitlisted" });
      const waitlisted = await db.query.gameWaitlist.findFirst({
        where: and(
          eq(gameWaitlist.gameId, game.id),
          eq(gameWaitlist.userId, player),
        ),
      });
      expect(waitlisted).toBeDefined();
    } finally {
      await close();
    }
  });

  it("holds an Invite link join for approval, then opens the Group door too", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const outsider = await insertUser(db, "Outsider");
      const groupId = await insertGroup(db, organizer);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        requiresApproval: true,
      });
      const token = await mintToken(db, game.id, organizer);

      const preview = await previewInviteLink(db, { token, userId: outsider });
      expect(preview).toMatchObject({
        requiresApproval: true,
        viewerNeedsApproval: true,
        joinRequest: null,
      });

      const accepted = await acceptInviteLink(db, {
        token,
        userId: outsider,
        sideIndex: 1,
        position: "left",
      });
      expect(accepted).toMatchObject({
        outcome: "requested",
        joinedGroup: false,
      });
      expect(await isOnGame(db, game.id, outsider)).toBe(false);
      const stillOutside = await db.query.groupMembers.findFirst({
        where: and(
          eq(groupMembers.groupId, groupId),
          eq(groupMembers.userId, outsider),
        ),
      });
      expect(stillOutside).toBeUndefined();

      const waiting = await listWaitingRequests(db, { userId: organizer });
      expect(waiting).toMatchObject([
        {
          kind: "game_join",
          requesterInGroup: false,
          invitedBy: { id: organizer },
          invitedByViewer: true,
        },
      ]);

      const request = await requestOf(db, game.id, outsider);
      expect(
        await approveJoinRequest(db, {
          requestId: request?.id ?? "",
          userId: organizer,
        }),
      ).toEqual({ ok: true, seated: "registered" });
      expect(await isOnGame(db, game.id, outsider)).toBe(true);
      const member = await db.query.groupMembers.findFirst({
        where: and(
          eq(groupMembers.groupId, groupId),
          eq(groupMembers.userId, outsider),
        ),
      });
      expect(member).toBeDefined();
    } finally {
      await close();
    }
  });
});

describe("a Hidden Game", () => {
  it("is listed only for its Organizers and the players on it", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const member = await insertUser(db, "Member");
      const player = await insertUser(db, "Player");
      const groupId = await insertGroup(db, organizer, [member, player]);
      const hidden = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        isHidden: true,
      });
      const listed = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
      });
      const token = await mintToken(db, hidden.id, organizer);
      await acceptInviteLink(db, {
        token,
        userId: player,
        sideIndex: 1,
        position: "left",
      });

      const idsFor = async (userId: string) =>
        (await listMyGamesHubRows(db, userId)).map((row) => row.id);
      expect(await idsFor(member)).toEqual([listed.id]);
      expect(new Set(await idsFor(organizer))).toEqual(
        new Set([hidden.id, listed.id]),
      );
      expect(new Set(await idsFor(player))).toEqual(
        new Set([hidden.id, listed.id]),
      );

      const groupPage = async (userId: string) =>
        (await groupById(db, { groupId, userId })).upcomingGames.map(
          (row) => row.id,
        );
      expect(await groupPage(member)).toEqual([listed.id]);
      expect(new Set(await groupPage(player))).toEqual(
        new Set([hidden.id, listed.id]),
      );
    } finally {
      await close();
    }
  });

  it("is its Group's next Game for a player on its Waitlist", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const member = await insertUser(db, "Member");
      const waiting = await insertUser(db, "Waiting");
      const groupId = await insertGroup(db, organizer, [member, waiting]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        isHidden: true,
      });
      await db
        .insert(gameWaitlist)
        .values({ gameId: game.id, userId: waiting });

      const nextFor = async (userId: string) =>
        (await mine(db, { userId }))[0]?.nextGameStartTime ?? null;
      expect(await nextFor(member)).toBeNull();
      expect(await nextFor(waiting)).toEqual(game.windowStart);
      expect(await nextFor(organizer)).toEqual(game.windowStart);
    } finally {
      await close();
    }
  });

  it("is joined through an Invite door or an Organizer's invite, not Register", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const member = await insertUser(db, "Member");
      const invited = await insertUser(db, "Invited");
      const linked = await insertUser(db, "Linked");
      const groupId = await insertGroup(db, organizer, [
        member,
        invited,
        linked,
      ]);
      const game = await insertGroupGame(db, {
        createdBy: organizer,
        groupId,
        isHidden: true,
      });

      const error = await registerSeat(db, {
        gameId: game.id,
        userId: member,
        sideIndex: 1,
        position: "left",
      }).catch((caught: unknown) => caught);
      expectTrpc(error, "FORBIDDEN", errors.hiddenInviteOnly);
      const asMember = await gameById(db, { gameId: game.id, userId: member });
      expect(asMember).toMatchObject({ isHidden: true, canRegister: false });

      expect(
        await registerSeat(db, {
          gameId: game.id,
          userId: organizer,
          sideIndex: 1,
          position: "left",
        }),
      ).toMatchObject({ requested: false });

      await sendLookupInvite(db, {
        gameId: game.id,
        userId: organizer,
        userIds: [invited],
      });
      const asInvited = await gameById(db, {
        gameId: game.id,
        userId: invited,
      });
      expect(asInvited.canRegister).toBe(true);
      await registerSeat(db, {
        gameId: game.id,
        userId: invited,
        sideIndex: 1,
        position: "right",
      });
      expect(await isOnGame(db, game.id, invited)).toBe(true);

      const token = await mintToken(db, game.id, invited);
      expect(
        await acceptInviteLink(db, {
          token,
          userId: linked,
          sideIndex: 2,
          position: "left",
        }),
      ).toMatchObject({ outcome: "registered" });

      const partner = await registerWithPartner(db, {
        gameId: game.id,
        userId: member,
        partnerUserId: await insertUser(db, "Late"),
        sideIndex: 2,
        position: "left",
        inviteToken: token,
      }).catch((caught: unknown) => caught);
      // The link opened the Hidden Game: what refuses now is the partner's Group door.
      expectTrpc(partner, "FORBIDDEN", errors.groupMembersRegister);
    } finally {
      await close();
    }
  });
});

describe("the two join settings at create and edit", () => {
  it("stores both on a Group's Game and refuses Hidden on a Public Game", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const groupId = await insertGroup(db, organizer);
      const venueId = await insertVenue(db);
      const windowStart = new Date(Date.now() + 24 * HOUR);
      const base = {
        createdBy: organizer,
        isPublic: false,
        format: "friendly_game" as const,
        registrationMode: "individual" as const,
        windowStart,
        windowEnd: new Date(windowStart.getTime() + 2 * HOUR),
        venueId,
      };

      const created = await createGame(db, {
        ...base,
        groupId,
        requiresApproval: true,
        isHidden: true,
      });
      const row = await db.query.games.findFirst({
        where: eq(games.id, created.id),
      });
      expect(row).toMatchObject({ requiresApproval: true, isHidden: true });

      const plain = await createGame(db, { ...base, groupId });
      const plainRow = await db.query.games.findFirst({
        where: eq(games.id, plain.id),
      });
      expect(plainRow).toMatchObject({
        requiresApproval: false,
        isHidden: false,
      });

      const error = await createGame(db, {
        ...base,
        isPublic: true,
        isHidden: true,
      }).catch((caught: unknown) => caught);
      expectTrpc(error, "BAD_REQUEST", errors.hiddenNeedsGroup);
    } finally {
      await close();
    }
  });

  it("lets only an Organizer change them after create", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const organizer = await insertUser(db, "Owner");
      const member = await insertUser(db, "Member");
      const groupId = await insertGroup(db, organizer, [member]);
      const game = await insertGroupGame(db, { createdBy: organizer, groupId });

      const error = await updateGameJoinSettings(db, {
        gameId: game.id,
        userId: member,
        isHidden: true,
      }).catch((caught: unknown) => caught);
      expectTrpc(error, "FORBIDDEN", errors.organizerOnly);

      await updateGameJoinSettings(db, {
        gameId: game.id,
        userId: organizer,
        isHidden: true,
      });
      await updateGameJoinSettings(db, {
        gameId: game.id,
        userId: organizer,
        requiresApproval: true,
      });
      const row = await db.query.games.findFirst({
        where: eq(games.id, game.id),
      });
      expect(row).toMatchObject({ requiresApproval: true, isHidden: true });
    } finally {
      await close();
    }
  });
});

/** An approval Game with its Organizer off the roster, `playing` on it, and `requester` waiting. */
async function gameWithVoters(
  database: TestDatabase,
  args: {
    organizerPlays?: boolean;
    playing: string[];
    playersAllowed?: number;
  },
) {
  const organizer = await insertUser(database, "Owner");
  const requester = await insertUser(database, "Requester");
  const players: string[] = [];
  for (const name of args.playing) {
    players.push(await insertUser(database, name));
  }
  const groupId = await insertGroup(database, organizer, [
    requester,
    ...players,
  ]);
  const game = await insertGroupGame(database, {
    createdBy: organizer,
    groupId,
    requiresApproval: true,
    playersAllowed: args.playersAllowed,
  });
  const roster = args.organizerPlays ? [organizer, ...players] : players;
  if (roster.length > 0) {
    await database
      .insert(gamePlayers)
      .values(roster.map((userId) => ({ gameId: game.id, userId })));
  }
  await registerSeat(database, {
    gameId: game.id,
    userId: requester,
    sideIndex: 1,
    position: "left",
  });
  const request = await requestOf(database, game.id, requester);
  return {
    organizer,
    requester,
    players,
    groupId,
    game,
    requestId: request?.id ?? "",
  };
}

describe("the registered players' vote on a Game join request", () => {
  it("seats the requester once every player approved, with no Organizer", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { requester, players, game, requestId } = await gameWithVoters(db, {
        organizerPlays: true,
        playing: ["Ada", "Lin"],
      });
      const [ada = "", lin = ""] = players;
      expect(await noticeTypesFor(db, ada)).toContain("game_join_requested");
      expect(await listWaitingRequests(db, { userId: ada })).toMatchObject([
        {
          kind: "game_join",
          id: requestId,
          vote: {
            approvedCount: 0,
            voterCount: 2,
            waitingFor: ["Lin"],
            viewerVote: "waiting",
          },
        },
      ]);

      expect(await approveJoinRequest(db, { requestId, userId: ada })).toEqual({
        ok: true,
        seated: "voting",
      });
      expect(await isOnGame(db, game.id, requester)).toBe(false);
      expect(await listWaitingRequests(db, { userId: ada })).toEqual([]);
      const asAda = await gameById(db, { gameId: game.id, userId: ada });
      expect(asAda.pendingJoinRequests).toMatchObject([
        {
          user: { name: "Requester" },
          vote: {
            approvedCount: 1,
            waitingFor: ["Lin"],
            viewerVote: "approved",
          },
        },
      ]);

      expect(await approveJoinRequest(db, { requestId, userId: lin })).toEqual({
        ok: true,
        seated: "registered",
      });
      expect(await isOnGame(db, game.id, requester)).toBe(true);
      expect(await requestOf(db, game.id, requester)).toMatchObject({
        status: "approved",
        decidedBy: lin,
      });
      expect(await noticeTypesFor(db, requester)).toContain(
        "game_join_approved",
      );
    } finally {
      await close();
    }
  });

  it("counts one approval per player", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { requester, players, game, requestId } = await gameWithVoters(db, {
        playing: ["Ada", "Lin"],
      });
      const ada = players[0] ?? "";
      await approveJoinRequest(db, { requestId, userId: ada });
      expect(
        await approveJoinRequest(db, { requestId, userId: ada }),
      ).toMatchObject({ seated: "voting" });
      expect(await isOnGame(db, game.id, requester)).toBe(false);
    } finally {
      await close();
    }
  });

  it("keeps the request waiting for an Organizer after a player says no", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { organizer, requester, players, game, requestId } =
        await gameWithVoters(db, { playing: ["Ada", "Lin"] });
      const [ada = "", lin = ""] = players;
      await rejectJoinRequest(db, { requestId, userId: ada });
      expect(
        await approveJoinRequest(db, { requestId, userId: lin }),
      ).toMatchObject({ seated: "voting" });
      expect(await requestOf(db, game.id, requester)).toMatchObject({
        status: "pending",
      });
      expect(await noticeTypesFor(db, requester)).not.toContain(
        "game_join_declined",
      );
      expect(
        await listWaitingRequests(db, { userId: organizer }),
      ).toMatchObject([
        { kind: "game_join", vote: { declined: true, viewerVote: null } },
      ]);
      expect(
        await approveJoinRequest(db, { requestId, userId: organizer }),
      ).toEqual({ ok: true, seated: "registered" });
    } finally {
      await close();
    }
  });

  it("counts the votes again when a player who had not answered leaves", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { requester, players, game, requestId } = await gameWithVoters(db, {
        playing: ["Ada", "Lin"],
      });
      const [ada = "", lin = ""] = players;
      await approveJoinRequest(db, { requestId, userId: ada });
      await leaveGame(db, { gameId: game.id, userId: lin });
      expect(await isOnGame(db, game.id, requester)).toBe(true);
      expect(await requestOf(db, game.id, requester)).toMatchObject({
        status: "approved",
        decidedBy: ada,
      });
    } finally {
      await close();
    }
  });

  it("never passes by itself when the last voter leaves", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { requester, players, game } = await gameWithVoters(db, {
        playing: ["Ada"],
      });
      await leaveGame(db, { gameId: game.id, userId: players[0] ?? "" });
      expect(await requestOf(db, game.id, requester)).toMatchObject({
        status: "pending",
      });
    } finally {
      await close();
    }
  });

  it("does not wait for a player without an account", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { requester, players, game, requestId } = await gameWithVoters(db, {
        playing: ["Ada", "Unclaimed"],
      });
      const [ada = "", unclaimed = ""] = players;
      await db
        .update(user)
        .set({ addedAt: new Date(), phoneNumber: "+97333000000" })
        .where(eq(user.id, unclaimed));
      expect(
        await approveJoinRequest(db, { requestId, userId: ada }),
      ).toMatchObject({ seated: "registered" });
      expect(await isOnGame(db, game.id, requester)).toBe(true);
    } finally {
      await close();
    }
  });

  it("starts the vote over when a declined player asks again", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { organizer, requester, players, game, requestId } =
        await gameWithVoters(db, { playing: ["Ada", "Lin"] });
      await approveJoinRequest(db, { requestId, userId: players[0] ?? "" });
      await rejectJoinRequest(db, { requestId, userId: organizer });
      await registerSeat(db, {
        gameId: game.id,
        userId: requester,
        sideIndex: 1,
        position: "left",
      });
      expect(await db.select().from(gameJoinRequestVotes)).toEqual([]);
      expect(
        await approveJoinRequest(db, { requestId, userId: players[1] ?? "" }),
      ).toMatchObject({ seated: "voting" });
    } finally {
      await close();
    }
  });

  it("leaves a new member of a Group that approves members to its Organizers", async () => {
    const { db, close } = await createPgliteDb();
    try {
      const { organizer, players, groupId, game } = await gameWithVoters(db, {
        playing: ["Ada"],
      });
      const ada = players[0] ?? "";
      const stranger = await insertUser(db, "Stranger");
      const token = await mintToken(db, game.id, ada);
      const setGroup = (requiresApproval: boolean) =>
        db
          .update(groups)
          .set({ type: GroupTypeEnum.PUBLIC, requiresApproval })
          .where(eq(groups.id, groupId));
      await setGroup(true);
      await acceptInviteLink(db, { token, userId: stranger });
      const requestId = (await requestOf(db, game.id, stranger))?.id ?? "";

      const refused = await approveJoinRequest(db, {
        requestId,
        userId: ada,
      }).catch((caught: unknown) => caught);
      expectTrpc(refused, "FORBIDDEN", errors.organizerOnly);
      const waitingIds = (await listWaitingRequests(db, { userId: ada })).map(
        (request) => request.id,
      );
      expect(waitingIds).not.toContain(requestId);
      expect(
        (await listWaitingRequests(db, { userId: organizer })).find(
          (request) => request.id === requestId,
        ),
      ).toMatchObject({ kind: "game_join", vote: null });

      await setGroup(false);
      expect(
        await approveJoinRequest(db, { requestId, userId: ada }),
      ).toMatchObject({ seated: "registered" });
      expect(
        await db.query.groupMembers.findFirst({
          where: and(
            eq(groupMembers.groupId, groupId),
            eq(groupMembers.userId, stranger),
          ),
        }),
      ).toBeDefined();
    } finally {
      await close();
    }
  });
});
