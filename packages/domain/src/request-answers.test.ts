import { describe, expect, it } from "vitest";

import {
  allRequestsView,
  ANSWER_LINE_MS,
  ANSWER_RETRY_DELAYS_MS,
  createRequestAnswerQueue,
  gameRequestRows,
  groupRequestRows,
  hasUnsentAnswer,
  homeRequestsView,
  notificationsRequestsView,
  requestAnswerText,
  requestDoor,
  requestRows,
  requestTouches,
  waitingQueueCounts,
  type AnsweredRequests,
  type RequestAnswerPhase,
} from "./request-answers";
import type {
  RequestDecision,
  SeatOutcome,
  WaitingRequest,
  WaitingRequestGame,
} from "./waiting-requests";

const NOW = new Date("2026-11-11T09:00:00.000Z").getTime();
const HOUR = 60 * 60 * 1000;

const FRIDAY_GAME: WaitingRequestGame = {
  id: "game-fri",
  sport: "football",
  startsAt: "2026-11-13T16:00:00.000Z",
  groupId: "group-kff",
  groupName: "Karbabad Friday Football",
  levelMinTenths: 25,
  levelMaxTenths: 41,
  registeredCount: 11,
  capacity: 14,
};

const TUESDAY_GAME: WaitingRequestGame = {
  ...FRIDAY_GAME,
  id: "game-tue",
  sport: "padel",
  startsAt: "2026-11-17T16:00:00.000Z",
  groupId: "group-tnp",
  groupName: "Tuesday Night Padel",
  registeredCount: 2,
  capacity: 4,
};

function base(id: string, name: string, hoursAgo: number) {
  return {
    id,
    createdAt: new Date(NOW - hoursAgo * HOUR),
    user: { id: `u-${id}`, name, image: null },
    levelTenths: 30,
  };
}

const omar: WaitingRequest = {
  ...base("ot", "Omar T", 3),
  kind: "level_range",
  game: FRIDAY_GAME,
  requesterInGroup: true,
  pickedSeat: true,
};

const jassim: WaitingRequest = {
  ...base("ja", "Jassim A", 3),
  kind: "seat_hold",
  game: FRIDAY_GAME,
  seatHeldUntil: new Date(NOW + 21 * HOUR),
  group: { id: "group-kff", name: "Karbabad Friday Football" },
  invitedBy: null,
  invitedByViewer: false,
};

const faisal: WaitingRequest = {
  ...base("fj", "Faisal J", 24),
  kind: "level_range",
  game: TUESDAY_GAME,
  requesterInGroup: true,
  pickedSeat: false,
};

const jawad: WaitingRequest = {
  ...base("jr", "Jawad R", 48),
  kind: "group_join",
  group: { id: "group-tnp", name: "Tuesday Night Padel", sport: "padel" },
  source: "invite_link",
  invitedBy: null,
  invitedByViewer: false,
  note: null,
  gamesWithMembers: 3,
};

const mahdi: WaitingRequest = {
  ...base("ms", "Mahdi S", 72),
  kind: "group_join",
  group: {
    id: "group-kff",
    name: "Karbabad Friday Football",
    sport: "football",
  },
  source: "group_page",
  invitedBy: null,
  invitedByViewer: false,
  note: null,
  gamesWithMembers: 0,
};

const ALL = [omar, jassim, faisal, jawad, mahdi];

function answered(
  entries: [
    WaitingRequest,
    RequestDecision,
    RequestAnswerPhase,
    number,
    SeatOutcome?,
  ][],
): AnsweredRequests {
  return new Map(
    entries.map(([request, decision, phase, answeredAt, outcome]) => [
      request.id,
      {
        request,
        answer: {
          decision,
          phase,
          answeredAt,
          recent: phase === "sending",
          ...(outcome === undefined ? {} : { outcome }),
        },
      },
    ]),
  );
}

function ids(rows: readonly { request: WaitingRequest }[]) {
  return rows.map((row) => row.request.id);
}

describe("requestRows", () => {
  it("keeps an answered request in its place after the server drops it", () => {
    const rows = requestRows(
      [omar, faisal, jawad, mahdi],
      answered([[jassim, "approve", "settled", 1]]),
    );
    expect(
      rows.map((row) => [row.request.id, row.answer?.decision ?? null]),
    ).toEqual([
      ["ja", "approve"],
      ["ot", null],
      ["fj", null],
      ["ms", null],
      ["jr", null],
    ]);
  });

  it("hides a request the server still lists while its answer is not settled", () => {
    const rows = requestRows(ALL, answered([[jawad, "decline", "sent", 1]]));
    expect(rows.find((row) => row.request.id === "jr")?.answer?.decision).toBe(
      "decline",
    );
  });

  it("lets a request wait again when it is asked again after its answer settled", () => {
    const rows = requestRows(ALL, answered([[jawad, "decline", "settled", 1]]));
    expect(rows.find((row) => row.request.id === "jr")?.answer).toBeNull();
    expect(rows).toHaveLength(ALL.length);
  });
});

describe("homeRequestsView", () => {
  it("shows one request under the last recent answer", () => {
    const view = homeRequestsView(
      requestRows(
        ALL,
        answered([
          [jassim, "approve", "sending", 1],
          [omar, "decline", "sending", 2],
        ]),
      ),
    );
    expect(view.visible).toBe(true);
    expect(view.waitingCount).toBe(3);
    expect(view.current?.id).toBe("fj");
    expect(view.rest.map((request) => request.id)).toEqual(["ms", "jr"]);
    expect(view.last?.request.id).toBe("ot");
  });

  it("leaves Home once nothing waits and no answer is recent", () => {
    const sent = answered(
      ALL.map((request, index) => [request, "approve", "sent", index]),
    );
    const view = homeRequestsView(requestRows([], sent));
    expect(view.visible).toBe(false);
    expect(view.last).toBeNull();
  });
});

describe("notificationsRequestsView", () => {
  it("shows every answer and the three most urgent waiting", () => {
    const view = notificationsRequestsView(
      requestRows(ALL, answered([[jassim, "approve", "sending", 1]])),
    );
    expect(ids(view.rows)).toEqual(["ja", "ot", "fj", "ms"]);
    expect(view.waitingCount).toBe(4);
    expect(view.moreCount).toBe(1);
    expect(view.visible).toBe(true);
  });

  it("goes once nothing waits and no answer is recent", () => {
    const view = notificationsRequestsView(
      requestRows([], answered([[jassim, "approve", "settled", 1]])),
    );
    expect(view.visible).toBe(false);
  });
});

describe("rows by Game and by Group", () => {
  const rows = requestRows(ALL, new Map());

  it("gives a Game its Level range requests and Seat holds", () => {
    expect(ids(gameRequestRows(rows, "game-fri"))).toEqual(["ja", "ot"]);
  });

  it("counts a Game's waiting Level range requests and Seat holds apart", () => {
    const answeredRows = requestRows(
      ALL,
      answered([[omar, "approve", "sending", 1]]),
    );
    expect(waitingQueueCounts(gameRequestRows(rows, "game-fri"))).toEqual({
      levelRange: 1,
      seatHolds: 1,
    });
    expect(
      waitingQueueCounts(gameRequestRows(answeredRows, "game-fri")),
    ).toEqual({ levelRange: 0, seatHolds: 1 });
  });

  it("gives a Group its join requests, held seat or not", () => {
    expect(ids(groupRequestRows(rows, "group-kff"))).toEqual(["ja", "ms"]);
  });
});

describe("allRequestsView", () => {
  it("groups seat rows by Game in urgency order, then Group join rows", () => {
    const view = allRequestsView(requestRows(ALL, new Map()));
    expect(view.games.map((section) => section.game.id)).toEqual([
      "game-fri",
      "game-tue",
    ]);
    expect(ids(view.games[0]?.rows ?? [])).toEqual(["ja", "ot"]);
    expect(ids(view.groups)).toEqual(["ms", "jr"]);
    expect(view.gameWaitingCount).toBe(3);
    expect(view.groupWaitingCount).toBe(2);
    expect(view.empty).toBe(false);
  });

  it("counts as held only the requests whose approval takes a seat", () => {
    const view = allRequestsView(requestRows(ALL, new Map()));
    expect(view.games[0]).toMatchObject({ heldSeats: 2, approvedSeats: 0 });
    expect(view.games[1]).toMatchObject({ heldSeats: 0, approvedSeats: 0 });
  });

  it("adds an approval's seat once, from the Game as it stood before the answer", () => {
    const after = { ...FRIDAY_GAME, registeredCount: 12 };
    const view = allRequestsView(
      requestRows(
        [{ ...omar, game: after }],
        answered([[jassim, "approve", "settled", 1, "registered"]]),
      ),
    );
    expect(view.games[0]).toMatchObject({
      game: { registeredCount: 11 },
      heldSeats: 1,
      approvedSeats: 1,
    });
  });

  it("adds no seat for an approval that only waived the Level range, or went to the Waitlist", () => {
    const view = allRequestsView(
      requestRows(
        [],
        answered([
          [faisal, "approve", "sending", 1],
          [omar, "approve", "sent", 2, "waitlisted"],
          [jassim, "decline", "sent", 3],
        ]),
      ),
    );
    expect(view.games.map((section) => section.approvedSeats)).toEqual([0, 0]);
  });

  it("is empty with no rows", () => {
    expect(allRequestsView([]).empty).toBe(true);
  });
});

describe("requestDoor and requestTouches", () => {
  it("sends a Level range request to the Game and the rest to the Group", () => {
    expect(requestDoor(omar, "approve")).toBe("approveLevelRange");
    expect(requestDoor(omar, "decline")).toBe("rejectLevelRange");
    expect(requestDoor(jassim, "approve")).toBe("approveJoin");
    expect(requestDoor(jawad, "decline")).toBe("rejectJoin");
  });

  it("sends a Game join request to the Game, which also touches its Group", () => {
    const sara: WaitingRequest = {
      ...base("sa", "Sara M", 2),
      kind: "game_join",
      game: FRIDAY_GAME,
      requesterInGroup: true,
      partnerName: null,
      invitedBy: null,
      invitedByViewer: false,
    };
    expect(requestDoor(sara, "approve")).toBe("approveGameJoin");
    expect(requestDoor(sara, "decline")).toBe("rejectGameJoin");
    expect(requestTouches(sara)).toEqual({
      gameId: "game-fri",
      groupId: "group-kff",
    });
    const rows = [{ request: sara, answer: null }];
    expect(gameRequestRows(rows, "game-fri")).toHaveLength(1);
    expect(groupRequestRows(rows, "group-kff")).toHaveLength(0);
  });

  it("names the Game and Group an answer changes", () => {
    expect(requestTouches(omar)).toEqual({
      gameId: "game-fri",
      groupId: "group-kff",
    });
    expect(requestTouches(jassim)).toEqual({
      gameId: "game-fri",
      groupId: "group-kff",
    });
    expect(requestTouches(jawad)).toEqual({
      gameId: null,
      groupId: "group-tnp",
    });
  });
});

describe("requestAnswerText", () => {
  it("claims nothing until the server confirms", () => {
    const answer = {
      decision: "approve",
      answeredAt: 1,
      recent: true,
    } as const;
    expect(
      requestAnswerText(jawad, { ...answer, phase: "sending" }, "en"),
    ).toBe("is getting your answer…");
    expect(requestAnswerText(jawad, { ...answer, phase: "sent" }, "en")).toBe(
      "is now in Tuesday Night Padel",
    );
  });
});

type Sent = {
  request: WaitingRequest;
  decision: RequestDecision;
  resolve: (outcome: SeatOutcome) => void;
  refuse: () => void;
  lose: () => void;
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function harness() {
  let timers: { run: () => void; ms: number }[] = [];
  const sent: Sent[] = [];
  const failed: [string, string][] = [];
  const refreshes: { id: string; resolve: () => void; reject: () => void }[] =
    [];
  const queue = createRequestAnswerQueue({
    send: (request, decision) =>
      new Promise<SeatOutcome>((resolve, reject) => {
        sent.push({
          request,
          decision,
          resolve,
          refuse: () =>
            reject(
              Object.assign(new Error("refused"), {
                data: { code: "CONFLICT" },
              }),
            ),
          lose: () =>
            reject(
              Object.assign(new Error("Failed to fetch"), { data: undefined }),
            ),
        });
      }),
    refresh: (request) =>
      new Promise<void>((resolve, reject) => {
        refreshes.push({
          id: request.id,
          resolve,
          reject: () => reject(new Error("offline")),
        });
      }),
    onChange: () => undefined,
    onFailed: (request, failure) => failed.push([request.id, failure]),
    setTimer: (run, ms) => timers.push({ run, ms }),
    now: () => NOW,
  });
  return {
    queue,
    sent,
    failed,
    refreshes,
    waits: () => timers.map((timer) => timer.ms),
    async fireTimers() {
      const due = timers;
      timers = [];
      due.forEach((timer) => timer.run());
      await settle();
    },
    answerOf: (id: string) => queue.answered().get(id)?.answer ?? null,
  };
}

describe("createRequestAnswerQueue", () => {
  it("sends an answer the moment it is given", async () => {
    const h = harness();
    h.queue.answer([omar], "approve");
    expect(h.sent.map((entry) => [entry.request.id, entry.decision])).toEqual([
      ["ot", "approve"],
    ]);
    expect(h.answerOf("ot")?.phase).toBe("sending");
    expect(hasUnsentAnswer(h.queue.answered())).toBe(true);

    h.sent[0]?.resolve("waitlisted");
    await settle();
    expect(h.answerOf("ot")).toMatchObject({
      phase: "sent",
      outcome: "waitlisted",
    });
    expect(hasUnsentAnswer(h.queue.answered())).toBe(false);

    h.refreshes[0]?.resolve();
    await settle();
    expect(h.answerOf("ot")?.phase).toBe("settled");
  });

  it("sends every request answered together, each once", () => {
    const h = harness();
    h.queue.answer([omar, jassim], "approve");
    expect(h.sent.map((entry) => entry.request.id)).toEqual(["ot", "ja"]);
  });

  it("keeps the line on Home a while after the server took the answer", async () => {
    const h = harness();
    h.queue.answer([omar], "approve");
    h.sent[0]?.resolve("registered");
    await settle();
    h.refreshes[0]?.resolve();
    await settle();
    const home = () => homeRequestsView(requestRows([], h.queue.answered()));
    expect(home().last?.request.id).toBe("ot");
    expect(h.waits()).toEqual([ANSWER_LINE_MS]);

    await h.fireTimers();
    expect(home().visible).toBe(false);
  });

  it("sends again when the server could not be reached", async () => {
    const h = harness();
    h.queue.answer([omar], "approve");
    h.sent[0]?.lose();
    await settle();
    expect(h.answerOf("ot")?.phase).toBe("sending");
    expect(h.waits()).toEqual([ANSWER_RETRY_DELAYS_MS[0]]);

    await h.fireTimers();
    expect(h.sent).toHaveLength(2);
    h.sent[1]?.resolve("registered");
    await settle();
    expect(h.answerOf("ot")?.phase).toBe("sent");
    expect(h.failed).toEqual([]);
  });

  it("gives the request back and says so when no try reaches the server", async () => {
    const h = harness();
    h.queue.answer([omar], "approve");
    for (const delay of ANSWER_RETRY_DELAYS_MS) {
      h.sent.at(-1)?.lose();
      await settle();
      expect(h.waits()).toEqual([delay]);
      await h.fireTimers();
    }
    h.sent.at(-1)?.lose();
    await settle();
    expect(h.sent).toHaveLength(ANSWER_RETRY_DELAYS_MS.length + 1);
    expect(h.answerOf("ot")).toBeNull();
    expect(h.failed).toEqual([["ot", "unreachable"]]);
  });

  it("drops a refused answer at once so the request waits again", async () => {
    const h = harness();
    h.queue.answer([jawad], "approve");
    h.sent[0]?.refuse();
    await settle();
    expect(h.sent).toHaveLength(1);
    expect(h.answerOf("jr")).toBeNull();
    expect(h.failed).toEqual([["jr", "refused"]]);
    expect(h.refreshes.map((entry) => entry.id)).toEqual(["jr"]);
  });

  it("stays sent when the list cannot be read again", async () => {
    const h = harness();
    h.queue.answer([jawad], "decline");
    h.sent[0]?.resolve(null);
    await settle();
    h.refreshes[0]?.reject();
    await settle();
    expect(h.answerOf("jr")?.phase).toBe("sent");
  });

  it("ignores a second answer until the first settles, then takes a new one", async () => {
    const h = harness();
    h.queue.answer([jawad], "decline");
    h.queue.answer([jawad], "approve");
    expect(h.sent).toHaveLength(1);
    expect(h.answerOf("jr")?.decision).toBe("decline");

    h.sent[0]?.resolve(null);
    await settle();
    h.refreshes[0]?.resolve();
    await settle();

    h.queue.answer([jawad], "approve");
    expect(h.answerOf("jr")).toMatchObject({
      decision: "approve",
      phase: "sending",
    });
  });
});
