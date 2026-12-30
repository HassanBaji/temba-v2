import { describe, expect, it } from "vitest";

import {
  gameOrganizerRequests,
  gameRequestsVisible,
  playerJoinStandings,
  requestsQueueCounts,
} from "./game-requests";

const NOW = new Date("2026-11-09T10:00:00Z");

const hold = {
  id: "hold-1",
  createdAt: NOW,
  seatHeldUntil: new Date("2026-11-10T07:00:00Z"),
  user: { id: "u1", name: "Hassan Haji", image: null },
  invitedBy: { id: "u2", name: "Yousif Kadhem" },
  groupName: "Gooz of Arad",
  levelTenths: 24,
  provisional: false,
};

describe("gameOrganizerRequests", () => {
  it("shows a padel requester's band and a football requester's OVR", () => {
    const game = {
      pendingSeatHolds: [hold],
      pendingLevelRangeRequests: [
        {
          id: "level-1",
          levelTenths: 24,
          provisional: false,
          createdAt: NOW,
          user: { id: "u3", name: "Omar T", image: null },
        },
      ],
    };
    expect(
      gameOrganizerRequests(game, "en", NOW).map((request) => request.level),
    ).toEqual(["C-", "C-"]);
    expect(
      gameOrganizerRequests({ ...game, sport: "football" }, "en", NOW).map(
        (request) => request.level,
      ),
    ).toEqual(["60", "60"]);
  });

  it("lists link requests first, held or not, then Level range requests", () => {
    const requests = gameOrganizerRequests(
      {
        pendingSeatHolds: [
          hold,
          { ...hold, id: "group-only", seatHeldUntil: null },
        ],
        pendingLevelRangeRequests: [
          {
            id: "level-1",
            levelTenths: 24,
            provisional: false,
            createdAt: NOW,
            user: { id: "u3", name: "Omar T", image: null },
          },
        ],
      },
      "en",
      NOW,
    );
    expect(requests.map((request) => [request.kind, request.held])).toEqual([
      ["seat_hold", "held 21h"],
      ["seat_hold", null],
      ["level_range", null],
    ]);
    expect(requests[0]?.detail).toBe(
      "Wants the seat and to join Gooz of Arad. Came through Yousif Kadhem's link.",
    );
    expect(requests[1]?.detail).toBe(
      "Wants to join Gooz of Arad, no seat. Came through Yousif Kadhem's link.",
    );
    expect(requests[2]?.detail).toBe("Outside the Level range, asked anyway.");
    expect(requestsQueueCounts(requests)).toEqual({
      levelRange: 2,
      seatHolds: 1,
    });
  });

  it("shows the queue for a Level range or a waiting link request", () => {
    const base = {
      isOrganizer: true,
      levelMinTenths: null,
      levelMaxTenths: null,
    };
    expect(gameRequestsVisible(base)).toBe(false);
    expect(gameRequestsVisible({ ...base, levelMinTenths: 40 })).toBe(true);
    expect(gameRequestsVisible({ ...base, pendingSeatHolds: [hold] })).toBe(
      true,
    );
    expect(
      gameRequestsVisible({ ...base, isOrganizer: false, levelMinTenths: 40 }),
    ).toBe(false);
  });
});

describe("Game join requests in the queue", () => {
  const join = {
    id: "join-1",
    levelTenths: 24,
    provisional: false,
    createdAt: NOW,
    user: { id: "u4", name: "Sara M", image: null },
    partner: { id: "u5", name: "Noor K" },
    invitedBy: { id: "u2", name: "Yousif Kadhem" },
    heldSeat: { kind: "position", sideIndex: 2, position: "left" } as const,
  };

  it("says what was asked for: the seat, the partner and the link", () => {
    const [request] = gameOrganizerRequests(
      { pendingLevelRangeRequests: [], pendingJoinRequests: [join] },
      "en",
      NOW,
    );
    expect(request).toMatchObject({
      id: "join-1",
      kind: "game_join",
      name: "Sara M",
      level: "C-",
      held: null,
      detail:
        "Asked to join (Team B, Left). With Noor K. Came through Yousif Kadhem's link.",
    });
  });

  it("tells a registered player where a request stands once they voted", () => {
    const voted = {
      ...join,
      partner: null,
      invitedBy: null,
      heldSeat: null,
      vote: {
        approvedCount: 1,
        voterCount: 2,
        declined: false,
        waitingFor: ["Lin"],
        viewerVote: "approved" as const,
      },
    };
    const game = {
      isOrganizer: false,
      pendingLevelRangeRequests: [],
      pendingJoinRequests: [
        voted,
        {
          ...voted,
          id: "join-2",
          vote: { ...voted.vote, viewerVote: "waiting" as const },
        },
        { ...voted, id: "join-3", vote: null },
      ],
    };
    expect(
      gameOrganizerRequests(game, "en", NOW).map((row) => row.canAnswer),
    ).toEqual([false, true, false]);
    expect(
      playerJoinStandings(game, new Set(), "en").map((row) => row.detail),
    ).toEqual([
      "Asked to join. 1 of 2 players approved. Waiting for Lin.",
      "Asked to join. An organizer decides.",
    ]);
    expect(playerJoinStandings(game, new Set(["join-1"]), "en")).toHaveLength(
      1,
    );
    expect(
      playerJoinStandings({ ...game, isOrganizer: true }, new Set(), "en"),
    ).toEqual([]);
  });

  it("opens the queue on a Game that requires approval, empty or not", () => {
    const game = {
      isOrganizer: true,
      levelMinTenths: null,
      levelMaxTenths: null,
    };
    expect(gameRequestsVisible(game)).toBe(false);
    expect(gameRequestsVisible({ ...game, requiresApproval: true })).toBe(true);
    expect(gameRequestsVisible({ ...game, pendingJoinRequests: [join] })).toBe(
      true,
    );
    expect(
      gameRequestsVisible({
        ...game,
        isOrganizer: false,
        requiresApproval: true,
      }),
    ).toBe(false);
    expect(
      gameRequestsVisible({
        ...game,
        isOrganizer: false,
        pendingJoinRequests: [join],
      }),
    ).toBe(true);
  });
});
