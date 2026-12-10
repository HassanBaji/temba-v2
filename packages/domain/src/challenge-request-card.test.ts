import { describe, expect, it } from "vitest";

import type { ChallengeRequestRowInput } from "./challenge-request";
import {
  challengeRequestCardView,
  groupMyRequests,
  groupOperatorQueue,
  operatorRequestRowView,
} from "./challenge-request-card";

const NOW = new Date("2026-12-10T09:00:00.000Z");

const ARAD = { id: "arad", name: "Arad Fort Pitch", city: "Arad" };
const GALALI = { id: "galali", name: "Galali Soccer Complex", city: null };

const MON_9PM = "2026-12-14T18:00:00.000Z";
const FRI_9PM = "2026-12-11T18:00:00.000Z";
const SAT_7PM = "2026-12-12T16:00:00.000Z";

function request(
  overrides: Partial<ChallengeRequestRowInput> = {},
): ChallengeRequestRowInput {
  const asked = overrides.asked ?? { venue: ARAD, startsAt: MON_9PM };
  return {
    id: "r1",
    sport: "football",
    state: "requested",
    team: { id: "gooz", displayName: "Gooz FC" },
    requestedBy: { id: "u1", name: "Hassan Haji" },
    sideSize: 7,
    levelMinTenths: null,
    levelMaxTenths: null,
    durationMinutes: 90,
    note: null,
    asked,
    suggestion: null,
    terms: asked,
    declineReason: null,
    rematchTeam: null,
    challenge: null,
    createdAt: "2026-12-10T06:00:00.000Z",
    updatedAt: "2026-12-10T06:00:00.000Z",
    ...overrides,
  };
}

function suggested(
  overrides: Partial<ChallengeRequestRowInput> = {},
): ChallengeRequestRowInput {
  const suggestion = { venue: GALALI, startsAt: SAT_7PM, accepted: false };
  return request({
    state: "suggested",
    asked: { venue: ARAD, startsAt: FRI_9PM },
    suggestion,
    terms: suggestion,
    ...overrides,
  });
}

function posted(
  challenge: Partial<NonNullable<ChallengeRequestRowInput["challenge"]>> = {},
  overrides: Partial<ChallengeRequestRowInput> = {},
): ChallengeRequestRowInput {
  return request({
    state: "posted",
    challenge: {
      id: "c1",
      state: "open",
      gameId: null,
      pricePerPlayerFils: 1500,
      court: { id: "p2", name: "Pitch 2" },
      opponent: null,
      ...challenge,
    },
    ...overrides,
  });
}

const STEPS_AT_REQUESTED = [
  {
    key: "requested",
    label: "Requested",
    status: "current",
    accessibilityLabel: "Requested, now",
  },
  {
    key: "booking",
    label: "Booking",
    status: "todo",
    accessibilityLabel: "Booking, not yet",
  },
  {
    key: "posted",
    label: "Posted",
    status: "todo",
    accessibilityLabel: "Posted, not yet",
  },
];

function statuses(view: ReturnType<typeof challengeRequestCardView>) {
  return view.steps?.map((step) => step.status) ?? null;
}

describe("challengeRequestCardView while with Temba", () => {
  it("reads a request Temba has not answered", () => {
    expect(challengeRequestCardView(request(), NOW, "en")).toEqual({
      id: "r1",
      sport: "football",
      teamName: "Gooz FC",
      title: "Mon 14 Dec, 9:00 PM",
      subline: "Arad Fort Pitch, 7-a-side, for Gooz FC",
      timeLabel: "today",
      steps: STEPS_AT_REQUESTED,
      needsAnswer: false,
      footnote:
        "With Temba. Other teams see it once the field is booked and it is posted.",
      actions: ["withdraw"],
      closed: false,
      closedLine: null,
      challengeId: null,
      gameId: null,
      accessibilityLabel:
        "Mon 14 Dec, 9:00 PM, Arad Fort Pitch, 7-a-side, for Gooz FC, today, Requested, now, With Temba. Other teams see it once the field is booked and it is posted.",
    });
  });

  it("reads a suggestion as the new time over what was asked, with the two answers", () => {
    const view = challengeRequestCardView(suggested(), NOW, "en");
    expect(view).toMatchObject({
      title: "Temba suggests Sat 12 Dec, 7:00 PM",
      subline: "At Galali Soccer Complex. You asked for Fri 11 Dec, 9:00 PM.",
      timeLabel: null,
      needsAnswer: true,
      footnote: null,
      actions: ["accept_suggestion", "decline_suggestion", "withdraw"],
      closed: false,
      closedLine: null,
      accessibilityLabel:
        "Temba suggests Sat 12 Dec, 7:00 PM, At Galali Soccer Complex. You asked for Fri 11 Dec, 9:00 PM., Booking, now",
    });
    expect(statuses(view)).toEqual(["done", "current", "todo"]);
  });

  it("names the Venue asked for when only the Venue moved", () => {
    const suggestion = { venue: GALALI, startsAt: FRI_9PM, accepted: false };
    const view = challengeRequestCardView(
      suggested({ suggestion, terms: suggestion }),
      NOW,
      "en",
    );
    expect(view.title).toBe("Temba suggests Fri 11 Dec, 9:00 PM");
    expect(view.subline).toBe(
      "At Galali Soccer Complex. You asked for Arad Fort Pitch.",
    );
  });

  it("reads a request Temba is booking", () => {
    const view = challengeRequestCardView(
      request({ state: "booking", createdAt: "2026-12-09T06:00:00.000Z" }),
      NOW,
      "en",
    );
    expect(view).toMatchObject({
      title: "Mon 14 Dec, 9:00 PM",
      timeLabel: "yesterday",
      needsAnswer: false,
      footnote: "Temba is booking the field. It goes on the board next.",
      actions: ["withdraw"],
    });
    expect(statuses(view)).toEqual(["done", "current", "todo"]);
  });

  it("reads the terms that stand once the Team took the suggestion", () => {
    const suggestion = { venue: GALALI, startsAt: SAT_7PM, accepted: true };
    const view = challengeRequestCardView(
      suggested({ state: "booking", suggestion, terms: suggestion }),
      NOW,
      "en",
    );
    expect(view.title).toBe("Sat 12 Dec, 7:00 PM");
    expect(view.subline).toBe("Galali Soccer Complex, 7-a-side, for Gooz FC");
    expect(view.needsAnswer).toBe(false);
  });

  it("counts the days since the Team asked", () => {
    const view = challengeRequestCardView(
      request({ createdAt: "2026-12-07T06:00:00.000Z" }),
      NOW,
      "en",
    );
    expect(view.timeLabel).toBe("3 days ago");
  });

  it("says pair and court on padel, with no Format", () => {
    const view = challengeRequestCardView(
      request({
        sport: "padel",
        sideSize: null,
        team: { id: "seef", displayName: "Seef Duo" },
      }),
      NOW,
      "en",
    );
    expect(view.subline).toBe("Arad Fort Pitch, for Seef Duo");
    expect(view.footnote).toBe(
      "With Temba. Other pairs see it once the court is booked and it is posted.",
    );
  });
});

describe("challengeRequestCardView once posted", () => {
  it("reads a Challenge on the board with its Court and price", () => {
    const view = challengeRequestCardView(posted(), NOW, "en");
    expect(view).toMatchObject({
      title: "Mon 14 Dec, 9:00 PM",
      subline: "Arad Fort Pitch, Pitch 2, 7-a-side, 1.500 BD each, for Gooz FC",
      footnote: "On the board. The first team to accept plays you.",
      actions: [],
      closed: false,
      closedLine: null,
      challengeId: "c1",
      gameId: null,
    });
    expect(statuses(view)).toEqual(["done", "done", "done"]);
    expect(view.accessibilityLabel).toContain("Posted, done");
  });

  it("leaves the Court and the price out when none was set", () => {
    const view = challengeRequestCardView(
      posted({ court: null, pricePerPlayerFils: null }),
      NOW,
      "en",
    );
    expect(view.subline).toBe("Arad Fort Pitch, 7-a-side, for Gooz FC");
  });

  it("reads an accepted Challenge as a game", () => {
    const view = challengeRequestCardView(
      posted({
        state: "confirmed",
        gameId: "g1",
        opponent: { id: "lions", displayName: "Karbabad Lions" },
      }),
      NOW,
      "en",
    );
    expect(view).toMatchObject({
      footnote: "It's a game: you play Karbabad Lions.",
      closed: false,
      closedLine: null,
      challengeId: "c1",
      gameId: "g1",
    });
    expect(statuses(view)).toEqual(["done", "done", "done"]);
    expect(
      challengeRequestCardView(
        posted({ state: "confirmed", gameId: "g1" }),
        NOW,
        "en",
      ).footnote,
    ).toBe("It's a game.");
  });

  it("closes a Challenge nobody accepted, stamped or past its last hour", () => {
    const stamped = challengeRequestCardView(
      posted({ state: "expired" }),
      NOW,
      "en",
    );
    expect(stamped).toMatchObject({
      steps: null,
      footnote: null,
      closed: true,
      closedLine: "No team accepted it.",
      actions: [],
    });
    const pastClose = challengeRequestCardView(
      posted(),
      new Date("2026-12-14T17:00:00.000Z"),
      "en",
    );
    expect(pastClose.closedLine).toBe("No team accepted it.");
    expect(pastClose.steps).toBeNull();
  });

  it("closes a Challenge the Team withdrew", () => {
    const view = challengeRequestCardView(
      posted({ state: "withdrawn" }),
      NOW,
      "en",
    );
    expect(view.closed).toBe(true);
    expect(view.closedLine).toBe("You withdrew the challenge.");
  });
});

describe("challengeRequestCardView once closed", () => {
  it("gives Temba's reason for declining when there is one", () => {
    const view = challengeRequestCardView(
      request({
        state: "declined",
        declineReason: "The field is closed that day.",
      }),
      NOW,
      "en",
    );
    expect(view).toMatchObject({
      title: "Mon 14 Dec, 9:00 PM",
      subline: "Arad Fort Pitch, 7-a-side, for Gooz FC",
      steps: null,
      footnote: null,
      actions: [],
      closed: true,
      closedLine: "Temba could not book it. The field is closed that day.",
    });
    expect(
      challengeRequestCardView(request({ state: "declined" }), NOW, "en")
        .closedLine,
    ).toBe("Temba could not book it.");
  });

  it("tells a withdrawn request from a new time turned down", () => {
    expect(
      challengeRequestCardView(request({ state: "withdrawn" }), NOW, "en")
        .closedLine,
    ).toBe("You withdrew it.");
    const asked = { venue: ARAD, startsAt: FRI_9PM };
    expect(
      challengeRequestCardView(
        suggested({ state: "withdrawn", terms: asked }),
        NOW,
        "en",
      ),
    ).toMatchObject({
      title: "Fri 11 Dec, 9:00 PM",
      needsAnswer: false,
      closedLine: "You turned down the new time.",
    });
    const taken = { venue: GALALI, startsAt: SAT_7PM, accepted: true };
    expect(
      challengeRequestCardView(
        suggested({ state: "withdrawn", suggestion: taken, terms: taken }),
        NOW,
        "en",
      ).closedLine,
    ).toBe("You withdrew it.");
  });

  it("reads a request out of time as expired, before the job stamps it too", () => {
    expect(
      challengeRequestCardView(request({ state: "expired" }), NOW, "en")
        .closedLine,
    ).toBe("It ran out of time before it could be posted.");
    const late = challengeRequestCardView(
      suggested(),
      new Date("2026-12-12T15:00:00.000Z"),
      "en",
    );
    expect(late).toMatchObject({
      title: "Sat 12 Dec, 7:00 PM",
      needsAnswer: false,
      steps: null,
      actions: [],
      closed: true,
      closedLine: "It ran out of time before it could be posted.",
    });
  });
});

describe("challengeRequestCardView in Arabic", () => {
  it("reads the card in Arabic", () => {
    const view = challengeRequestCardView(request(), NOW, "ar");
    expect(view.timeLabel).toBe("اليوم");
    expect(view.steps?.map((step) => step.label)).toEqual([
      "طُلب",
      "قيد الحجز",
      "نُشر",
    ]);
    expect(view.footnote).toBe(
      "لدى تمبا. تراه الفرق الأخرى بعد حجز الملعب ونشر التحدي.",
    );
    expect(challengeRequestCardView(suggested(), NOW, "ar").title).toBe(
      "تمبا يقترح السبت 12 ديسمبر، 7:00 م",
    );
  });

  it("isolates each name once, so a Venue keeps its place beside the Format and the Court", () => {
    const name = (text: string) => `\u2068${text}\u2069`;
    expect(challengeRequestCardView(request(), NOW, "ar").subline).toBe(
      `${name("Arad Fort Pitch")}، 7 ضد 7، لـ ${name("Gooz FC")}`,
    );
    expect(challengeRequestCardView(posted(), NOW, "ar").subline).toBe(
      `${name("Arad Fort Pitch")}، ${name("Pitch 2")}، 7 ضد 7، 1.500 د.ب للفرد، لـ ${name("Gooz FC")}`,
    );
    expect(operatorRequestRowView(request(), NOW, "ar").venueLine).toBe(
      `${name("Arad Fort Pitch")}، ${name("Arad")}`,
    );
    expect(operatorRequestRowView(posted(), NOW, "ar").venueLine).toBe(
      `${name("Arad Fort Pitch")}، ${name("Pitch 2")}، ${name("Arad")}`,
    );
  });
});

describe("groupMyRequests", () => {
  const requested = request({ id: "requested" });
  const answer = suggested({
    id: "answer",
    suggestion: {
      venue: GALALI,
      startsAt: "2026-12-19T16:00:00.000Z",
      accepted: false,
    },
    terms: { venue: GALALI, startsAt: "2026-12-19T16:00:00.000Z" },
  });
  const onBoard = posted(
    {},
    {
      id: "on-board",
      terms: { venue: ARAD, startsAt: "2026-12-13T18:00:00.000Z" },
      createdAt: "2026-12-07T06:00:00.000Z",
    },
  );
  const booking = request({
    id: "booking",
    state: "booking",
    terms: { venue: ARAD, startsAt: "2026-12-20T18:00:00.000Z" },
    createdAt: "2026-12-09T06:00:00.000Z",
  });
  const sameDay = request({
    id: "same-day",
    terms: { venue: ARAD, startsAt: "2026-12-12T18:00:00.000Z" },
  });
  const declined = request({
    id: "declined",
    state: "declined",
    updatedAt: "2026-12-09T06:00:00.000Z",
  });
  const game = posted(
    { state: "confirmed", gameId: "g1" },
    { id: "game", updatedAt: "2026-12-08T06:00:00.000Z" },
  );
  const withdrawn = request({
    id: "withdrawn",
    state: "withdrawn",
    updatedAt: "2026-12-10T08:00:00.000Z",
  });
  const rows = [declined, requested, game, onBoard, booking, withdrawn, answer];

  function ids(group: ReturnType<typeof groupMyRequests<(typeof rows)[0]>>) {
    return {
      open: group.open.map((row) => row.id),
      earlier: group.earlier.map((row) => row.id),
    };
  }

  it("leads Open with the suggestion to answer, then the newest ask; Earlier is newest first", () => {
    expect(ids(groupMyRequests(rows, NOW))).toEqual({
      open: ["answer", "requested", "booking", "on-board"],
      earlier: ["withdrawn", "declined", "game"],
    });
  });

  it("puts the sooner start first between two asked at the same moment", () => {
    expect(ids(groupMyRequests([requested, sameDay], NOW)).open).toEqual([
      "same-day",
      "requested",
    ]);
  });

  it("moves a request past its deadline to Earlier", () => {
    const late = new Date("2026-12-14T17:00:00.000Z");
    expect(ids(groupMyRequests(rows, late))).toEqual({
      open: ["answer", "booking"],
      earlier: ["withdrawn", "requested", "on-board", "declined", "game"],
    });
  });

  it("is empty with nothing asked", () => {
    expect(groupMyRequests([], NOW)).toEqual({ open: [], earlier: [] });
  });
});

describe("operatorRequestRowView", () => {
  it("reads a new request with the facts to book by", () => {
    expect(operatorRequestRowView(request(), NOW, "en")).toEqual({
      id: "r1",
      sport: "football",
      teamName: "Gooz FC",
      title: "Mon 14 Dec, 9:00 PM",
      venueLine: "Arad Fort Pitch, Arad",
      facts: [
        "Football",
        "7-a-side",
        "Open to any level",
        "90 min",
        "Asked by Hassan Haji",
      ],
      note: null,
      askedLine: null,
      statusLine: "Agree, suggest another time, or post.",
      timeLabel: "today",
      actions: ["agree", "suggest", "post", "decline"],
      challengeId: null,
      gameId: null,
      accessibilityLabel:
        "Gooz FC, Mon 14 Dec, 9:00 PM, Arad Fort Pitch, Arad, Agree, suggest another time, or post.",
    });
  });

  it("adds the Level wanted, the Rematch and the note", () => {
    const view = operatorRequestRowView(
      request({
        levelMinTenths: 28,
        levelMaxTenths: 48,
        note: "  We bring bibs.  ",
        rematchTeam: { id: "lions", displayName: "Karbabad Lions" },
        requestedBy: { id: "u1", name: null },
      }),
      NOW,
      "en",
    );
    expect(view.facts).toEqual([
      "Football",
      "7-a-side",
      "Wants OVR 64 to 80",
      "90 min",
      "Asked by Member",
      "Rematch with Karbabad Lions",
    ]);
    expect(view.note).toBe("We bring bibs.");
  });

  it("reads a padel request with no Format", () => {
    const view = operatorRequestRowView(
      request({ sport: "padel", sideSize: null, durationMinutes: 60 }),
      NOW,
      "en",
    );
    expect(view.facts).toEqual([
      "Padel",
      "Open to any level",
      "60 min",
      "Asked by Hassan Haji",
    ]);
  });

  it("shows what the Team asked for under a suggestion", () => {
    expect(operatorRequestRowView(suggested(), NOW, "en")).toMatchObject({
      title: "Sat 12 Dec, 7:00 PM",
      venueLine: "Galali Soccer Complex",
      askedLine: "Asked for Fri 11 Dec, 9:00 PM at Arad Fort Pitch",
      statusLine: "The team has not answered the new time yet.",
      actions: ["suggest", "decline"],
    });
  });

  it("tells a suggestion the Team took from a request Temba agreed to", () => {
    const taken = { venue: GALALI, startsAt: SAT_7PM, accepted: true };
    expect(
      operatorRequestRowView(
        suggested({ state: "booking", suggestion: taken, terms: taken }),
        NOW,
        "en",
      ),
    ).toMatchObject({
      askedLine: "Asked for Fri 11 Dec, 9:00 PM at Arad Fort Pitch",
      statusLine:
        "The team accepted the new time. Book the field, then post it.",
      actions: ["post", "suggest", "decline"],
    });
    expect(
      operatorRequestRowView(request({ state: "booking" }), NOW, "en")
        .statusLine,
    ).toBe("Agreed. Book the field, then post it.");
  });

  it("reads a posted request with its Court and price", () => {
    const view = operatorRequestRowView(posted(), NOW, "en");
    expect(view).toMatchObject({
      venueLine: "Arad Fort Pitch, Pitch 2, Arad",
      statusLine: "On the board. No team has accepted yet.",
      actions: [],
      challengeId: "c1",
      gameId: null,
    });
    expect(view.facts).toEqual([
      "Football",
      "7-a-side",
      "Open to any level",
      "90 min",
      "1.500 BD each",
      "Asked by Hassan Haji",
    ]);
  });

  it("says what became of a posted Challenge", () => {
    const status = (challenge: Parameters<typeof posted>[0], now: Date = NOW) =>
      operatorRequestRowView(posted(challenge), now, "en").statusLine;
    expect(
      status({
        state: "confirmed",
        gameId: "g1",
        opponent: { id: "lions", displayName: "Karbabad Lions" },
      }),
    ).toBe("Karbabad Lions accepted. It's a game.");
    expect(status({ state: "confirmed", gameId: "g1" })).toBe(
      "A team accepted. It's a game.",
    );
    expect(status({ state: "expired" })).toBe(
      "No team accepted it. Release the field.",
    );
    expect(status({}, new Date("2026-12-14T17:00:00.000Z"))).toBe(
      "No team accepted it. Release the field.",
    );
    expect(status({ state: "withdrawn" })).toBe(
      "The team withdrew the challenge. Release the field.",
    );
  });

  it("says how a request closed", () => {
    const status = (overrides: Partial<ChallengeRequestRowInput>) =>
      operatorRequestRowView(request(overrides), NOW, "en");
    expect(status({ state: "declined" }).statusLine).toBe("Declined.");
    expect(
      status({ state: "declined", declineReason: "No field that day." })
        .statusLine,
    ).toBe("Declined. No field that day.");
    expect(status({ state: "withdrawn" }).statusLine).toBe(
      "The team withdrew it.",
    );
    expect(status({ state: "expired" })).toMatchObject({
      statusLine: "It ran out of time before it was posted.",
      actions: [],
    });
    expect(
      operatorRequestRowView(
        suggested({
          state: "withdrawn",
          terms: { venue: ARAD, startsAt: FRI_9PM },
        }),
        NOW,
        "en",
      ),
    ).toMatchObject({
      askedLine: null,
      statusLine: "The team turned down the new time.",
    });
  });

  it("reads in Arabic", () => {
    const view = operatorRequestRowView(request(), NOW, "ar");
    expect(view.statusLine).toBe("وافق، أو اقترح وقتًا آخر، أو انشر.");
    expect(view.facts[0]).toBe("كرة القدم");
  });
});

describe("groupOperatorQueue", () => {
  const soon = request({ id: "new-soon" });
  const later = request({
    id: "new-later",
    asked: { venue: ARAD, startsAt: "2026-12-20T18:00:00.000Z" },
  });
  const waiting = suggested({ id: "waiting" });
  const booking = request({ id: "booking", state: "booking" });
  const onBoard = posted({}, { id: "on-board" });
  const played = posted(
    { state: "confirmed", gameId: "g1" },
    {
      id: "played",
      terms: { venue: ARAD, startsAt: "2026-12-05T18:00:00.000Z" },
    },
  );
  const declined = request({
    id: "declined",
    state: "declined",
    updatedAt: "2026-12-08T06:00:00.000Z",
  });
  const withdrawn = request({
    id: "withdrawn",
    state: "withdrawn",
    updatedAt: "2026-12-09T06:00:00.000Z",
  });
  const rows = [
    declined,
    later,
    played,
    booking,
    withdrawn,
    onBoard,
    waiting,
    soon,
  ];

  it("sorts the requests into the queue's sections, each in its own order", () => {
    const sections = groupOperatorQueue(rows, NOW, "en");
    expect(
      sections.map((section) => [
        section.key,
        section.title,
        section.rows.map((row) => row.id),
      ]),
    ).toEqual([
      ["new", "New", ["new-soon", "new-later"]],
      ["waiting", "Waiting for the team", ["waiting"]],
      ["booking", "Booking", ["booking"]],
      ["posted", "Posted", ["on-board", "played"]],
      ["closed", "Closed", ["withdrawn", "declined"]],
    ]);
  });

  it("leaves empty sections out", () => {
    expect(
      groupOperatorQueue([booking], NOW, "en").map((section) => section.key),
    ).toEqual(["booking"]);
    expect(groupOperatorQueue([], NOW, "en")).toEqual([]);
  });

  it("files a request past its deadline under Closed", () => {
    const late = new Date("2026-12-12T15:00:00.000Z");
    const sections = groupOperatorQueue([waiting, later], late, "en");
    expect(
      sections.map((section) => [
        section.key,
        section.rows.map((row) => row.id),
      ]),
    ).toEqual([
      ["new", ["new-later"]],
      ["closed", ["waiting"]],
    ]);
  });

  it("titles the sections in Arabic", () => {
    expect(
      groupOperatorQueue(rows, NOW, "ar").map((section) => section.title),
    ).toHaveLength(5);
  });
});
