import assert from "node:assert/strict";
import { isolate } from "@repo/i18n/bidi";
import { describe, it } from "vitest";

import {
  scoreCanConfirm,
  scoreCanEnter,
  scoreConfirmWindowLine,
  scoreConfirmationRows,
  scoreFooterNote,
  scoreGamesWonForSide,
  scoreNameByUserId,
  scoreOrganizerCanConfirm,
  scoreOrganizerWaitingLines,
  scoreSetBoxAccessibleLabel,
  scoreSetBoxState,
  scoreShowsConfirmations,
  scoreShownSets,
  scoreTeamNamesLabel,
} from "./friendly-game-score";
import { scoreGamesRangeNote } from "./friendly-game-court";
import { friendlySetGamesInRange } from "./friendly-game-results";

const sides = [
  {
    sideIndex: 1,
    gameTeamId: "a",
    left: { userId: "u1", name: "Alex" },
    right: { userId: "u2", name: "Sam" },
  },
  {
    sideIndex: 2,
    gameTeamId: "b",
    left: { userId: "u3", name: "Riley" },
    right: null,
  },
];

describe("scoreSetBoxState", () => {
  it("locks every box before the Game starts", () => {
    assert.equal(
      scoreSetBoxState({
        phase: "upcoming",
        neverPlayed: false,
        canEnter: true,
        isWinningSide: false,
      }),
      "locked",
    );
  });

  it("lets a writer enter and everyone else read once the Game starts", () => {
    for (const phase of ["ongoing", "needs_results"] as const) {
      const base = { phase, neverPlayed: false, isWinningSide: false };
      assert.equal(scoreSetBoxState({ ...base, canEnter: true }), "enterable");
      assert.equal(scoreSetBoxState({ ...base, canEnter: false }), "readonly");
    }
  });

  it("fills the winning side, outlines the other and hatches an unplayed Set when final", () => {
    const base = { phase: "final", canEnter: false } as const;
    assert.equal(
      scoreSetBoxState({ ...base, neverPlayed: false, isWinningSide: true }),
      "solid",
    );
    assert.equal(
      scoreSetBoxState({ ...base, neverPlayed: false, isWinningSide: false }),
      "outline",
    );
    assert.equal(
      scoreSetBoxState({ ...base, neverPlayed: true, isWinningSide: true }),
      "unplayed",
    );
  });
});

describe("score helpers", () => {
  it("enters scores once the Game starts and the Match allows it", () => {
    assert.equal(scoreCanEnter("upcoming", true), false);
    assert.equal(scoreCanEnter("ongoing", true), true);
    assert.equal(scoreCanEnter("ongoing", false), false);
    assert.equal(scoreCanEnter("needs_results", true), true);
    assert.equal(scoreCanEnter("needs_results", false), false);
    assert.equal(scoreCanEnter("final", true), false);
  });

  it("maps side 1 to slot 1 and side 2 to slot 2", () => {
    const set = { slot1GamesWon: 6, slot2GamesWon: 2 };
    assert.equal(scoreGamesWonForSide(set, 1), 6);
    assert.equal(scoreGamesWonForSide(set, 2), 2);
  });

  it("labels a team with Open for a vacant seat", () => {
    assert.equal(scoreTeamNamesLabel(sides[0]!, "en"), "Alex & Sam");
    assert.equal(scoreTeamNamesLabel(sides[1]!, "en"), "Riley & Open");
    assert.equal(
      scoreTeamNamesLabel(sides[1]!, "ar"),
      `${isolate("Riley")} و${isolate("مفتوح")}`,
    );
  });

  it("describes a box to a screen reader without relying on the hatch", () => {
    assert.equal(
      scoreSetBoxAccessibleLabel("solid", "Team A, Set 1", 6, "en"),
      "Team A, Set 1: 6 games, won this Set",
    );
    assert.equal(
      scoreSetBoxAccessibleLabel("outline", "Team B, Set 1", 3, "en"),
      "Team B, Set 1: 3 games, lost this Set",
    );
    assert.equal(
      scoreSetBoxAccessibleLabel("readonly", "Team A, Set 1", null, "en"),
      "Team A, Set 1: not entered yet",
    );
    assert.equal(
      scoreSetBoxAccessibleLabel("readonly", "Team A, Set 1", 4, "en"),
      "Team A, Set 1: 4",
    );
    assert.equal(
      scoreSetBoxAccessibleLabel("locked", "Team A, Set 1", null, "en"),
      "Team A, Set 1",
    );
  });

  it("writes the footer note for each phase", () => {
    assert.match(
      scoreFooterNote("upcoming", null, "en"),
      /Scoring opens when the court is full/,
    );
    assert.match(
      scoreFooterNote("ongoing", null, "en"),
      /One player from the other side confirms/,
    );
    assert.match(
      scoreFooterNote("needs_results", null, "en"),
      /One player from the other side confirms/,
    );
    assert.equal(
      scoreFooterNote("final", "Mon 5 Oct", "en"),
      "Confirmed by both sides on Mon 5 Oct. Nothing else needed.",
    );
    assert.equal(
      scoreFooterNote("final", null, "en"),
      "Confirmed by both sides. Nothing else needed.",
    );
    assert.equal(
      scoreFooterNote("final", "Mon 5 Oct", "en", true),
      "Confirmed by the Organizer. Nothing else needed.",
    );
  });

  it("says a score stood when the other side did not answer", () => {
    assert.equal(
      scoreFooterNote("final", null, "en", false, null, true),
      "The other side didn't answer in two hours, so the score stands. Nothing else needed.",
    );
  });

  it("names the Verifier who stamped the score", () => {
    assert.equal(
      scoreFooterNote("final", "Mon 5 Oct", "en", false, "Sara"),
      "Stamped by Sara. Nothing else needed.",
    );
  });

  it("writes the footer note in Arabic", () => {
    assert.equal(
      scoreFooterNote("final", null, "ar", true),
      "أكّدها المنظّم. لا حاجة إلى شيء آخر.",
    );
  });
});

describe("confirmations", () => {
  const confirmation = {
    confirmedUserIds: ["u1"],
    requiredUserIds: ["u1", "u2", "u3"],
    viewerHasConfirmed: true,
  };

  it("lists who confirmed and who is still waiting, marking the viewer", () => {
    assert.deepEqual(
      scoreConfirmationRows(
        confirmation,
        "u1",
        scoreNameByUserId(sides),
        "en",
      ).map((row) => [row.label, row.status]),
      [
        ["Alex (You)", "Confirmed"],
        ["Sam", "Waiting"],
        ["Riley", "Waiting"],
      ],
    );
  });

  it("marks a partner whose side is already confirmed", () => {
    assert.deepEqual(
      scoreConfirmationRows(
        { ...confirmation, sideConfirmedUserIds: ["u1", "u2"] },
        "u2",
        scoreNameByUserId(sides),
        "en",
      ).map((row) => [row.label, row.status, row.confirmed]),
      [
        ["Alex", "Confirmed", true],
        ["Sam (You)", "Partner confirmed", false],
        ["Riley", "Waiting", false],
      ],
    );
  });

  it("does not offer Confirm to a partner whose side is already confirmed", () => {
    const input = {
      confirmation: {
        ...confirmation,
        viewerHasConfirmed: false,
        sideConfirmedUserIds: ["u1", "u2"],
      },
      hasResult: true,
      phase: "needs_results" as const,
    };
    assert.equal(scoreCanConfirm({ ...input, viewerUserId: "u2" }), false);
    assert.equal(scoreCanConfirm({ ...input, viewerUserId: "u3" }), true);
  });

  it("names an unknown player generically", () => {
    const [row] = scoreConfirmationRows(
      { ...confirmation, requiredUserIds: ["x"] },
      "u1",
      new Map(),
      "en",
    );
    assert.equal(row?.label, "Player");
  });

  it("shows confirmations only while results are due and a result exists", () => {
    assert.equal(
      scoreShowsConfirmations({
        confirmation,
        hasResult: true,
        phase: "needs_results",
      }),
      true,
    );
    assert.equal(
      scoreShowsConfirmations({
        confirmation,
        hasResult: false,
        phase: "needs_results",
      }),
      false,
    );
    assert.equal(
      scoreShowsConfirmations({
        confirmation,
        hasResult: true,
        phase: "final",
      }),
      false,
    );
  });

  it("lets only a required, not-yet-confirmed viewer confirm", () => {
    const open = { ...confirmation, viewerHasConfirmed: false };
    const input = {
      confirmation: open,
      hasResult: true,
      phase: "needs_results" as const,
    };
    assert.equal(scoreCanConfirm({ ...input, viewerUserId: "u2" }), true);
    assert.equal(
      scoreCanConfirm({ ...input, viewerUserId: "outsider" }),
      false,
    );
    assert.equal(
      scoreCanConfirm({ ...input, viewerUserId: "u1", confirmation }),
      false,
    );
    assert.equal(
      scoreCanConfirm({ ...input, viewerUserId: "u2", hasResult: false }),
      false,
    );
    assert.equal(
      scoreCanConfirm({ ...input, viewerUserId: "u2", phase: "final" }),
      false,
    );
  });

  it("lets a Public Game viewer confirm only while their side has not", () => {
    const input = {
      confirmation: { ...confirmation, viewerHasConfirmed: false },
      hasResult: true,
      phase: "needs_results" as const,
      viewerUserId: "u2",
    };
    const closesAt = new Date("2026-11-13T18:00:00.000Z");
    assert.equal(
      scoreCanConfirm({
        ...input,
        confirmWindow: { closesAt, viewerMayConfirm: true },
      }),
      true,
    );
    assert.equal(
      scoreCanConfirm({
        ...input,
        confirmWindow: { closesAt, viewerMayConfirm: false },
      }),
      false,
    );
  });
});

describe("scoreConfirmWindowLine", () => {
  const closesAt = new Date("2026-11-13T18:00:00.000Z");
  const hoursBefore = (hours: number) =>
    new Date(closesAt.getTime() - hours * 60 * 60 * 1000);

  it("says nothing without a window", () => {
    assert.equal(scoreConfirmWindowLine(null, hoursBefore(1), "en"), null);
  });

  it("tells the waited-on side and everyone else the time left", () => {
    assert.equal(
      scoreConfirmWindowLine(
        { closesAt, viewerMayConfirm: true },
        hoursBefore(23.5),
        "en",
      ),
      "23 hours left to confirm. If your side doesn’t, the score stands and doesn’t count for Temba Level.",
    );
    assert.equal(
      scoreConfirmWindowLine(
        { closesAt, viewerMayConfirm: false },
        hoursBefore(0.5),
        "en",
      ),
      "30 minutes left for the other side to confirm. If they don’t, the score stands and doesn’t count for Temba Level.",
    );
  });

  it("says the score stood once the window has run out", () => {
    assert.equal(
      scoreConfirmWindowLine(
        { closesAt, viewerMayConfirm: true },
        hoursBefore(0),
        "en",
      ),
      "Not confirmed in time. It did not count.",
    );
  });

  it("says a Friendly game's score stands and counts", () => {
    assert.equal(
      scoreConfirmWindowLine(
        { closesAt, viewerMayConfirm: true, counts: true },
        hoursBefore(1.5),
        "en",
      ),
      "1 hour left to confirm or correct it. After that the score stands and counts.",
    );
    assert.equal(
      scoreConfirmWindowLine(
        { closesAt, viewerMayConfirm: false, counts: true },
        hoursBefore(0.25),
        "en",
      ),
      "15 minutes left for the other side to confirm or correct it. After that the score stands and counts.",
    );
    assert.equal(
      scoreConfirmWindowLine(
        { closesAt, viewerMayConfirm: true, counts: true },
        hoursBefore(0),
        "en",
      ),
      "Time is up. The score stands.",
    );
  });
});

describe("Organizer confirmation for a side with no account holder", () => {
  const confirmation = {
    confirmedUserIds: ["u1"],
    requiredUserIds: ["u1", "u2"],
    viewerHasConfirmed: false,
    organizerSides: [{ slot: 2 as const, confirmed: false }],
  };
  const input = {
    confirmation,
    hasResult: true,
    phase: "needs_results" as const,
  };

  it("says the Organizer still has to confirm for that side", () => {
    assert.deepEqual(scoreOrganizerWaitingLines(confirmation, "en"), [
      "Waiting for the Organizer to confirm for Team B.",
    ]);
    assert.deepEqual(
      scoreOrganizerWaitingLines(
        {
          ...confirmation,
          organizerSides: [{ slot: 2, confirmed: true }],
        },
        "en",
      ),
      [],
    );
    assert.deepEqual(
      scoreOrganizerWaitingLines(
        {
          confirmedUserIds: [],
          requiredUserIds: ["u1"],
          viewerHasConfirmed: false,
        },
        "en",
      ),
      [],
    );
  });

  it("offers an Organizer the final confirm until the score is final", () => {
    assert.equal(
      scoreOrganizerCanConfirm({ ...input, isOrganizer: true }),
      true,
    );
    assert.equal(
      scoreOrganizerCanConfirm({ ...input, isOrganizer: false }),
      false,
    );
    assert.equal(
      scoreOrganizerCanConfirm({
        ...input,
        isOrganizer: true,
        hasResult: false,
      }),
      false,
    );
    assert.equal(
      scoreOrganizerCanConfirm({
        ...input,
        isOrganizer: true,
        phase: "final",
      }),
      false,
    );
  });
});

describe("scoreShownSets", () => {
  const sets = [
    { slot1GamesWon: 6, slot2GamesWon: 6 },
    { slot1GamesWon: 7, slot2GamesWon: 0 },
    { slot1GamesWon: null, slot2GamesWon: null },
  ];

  it("shows every Set while the score is entered", () => {
    assert.equal(scoreShownSets("needs_results", sets).length, 3);
  });

  it("leaves a never-played Set shell out of a final score", () => {
    assert.deepEqual(scoreShownSets("final", sets), sets.slice(0, 2));
  });
});

describe("games won range", () => {
  it("accepts 0 to 7 and names the range when an entry is out of it", () => {
    assert.equal(friendlySetGamesInRange(7), true);
    assert.equal(friendlySetGamesInRange(9), false);
    assert.equal(
      scoreGamesRangeNote("en"),
      "Games won in a Set go from 0 to 7.",
    );
    assert.ok(scoreGamesRangeNote("ar").length > 0);
  });
});
