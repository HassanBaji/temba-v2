import assert from "node:assert/strict";
import { describe, it } from "vitest";

import {
  gameCardActionLabel,
  gameCardActionSolid,
  gameSummaryCtaLabel,
  gameSummaryPrimaryAction,
  gameViewerStatus,
  showsFriendlyRoster,
  type GameSummaryCtaInput,
} from "./game-summary-cta";

function game(
  overrides: Partial<GameSummaryCtaInput> = {},
): GameSummaryCtaInput {
  return {
    format: "friendly_game",
    registrationMode: "individual",
    canRegister: false,
    canWaitlist: false,
    isRegistered: false,
    isSeated: false,
    isWaitlisted: false,
    registrationStatus: "open",
    ...overrides,
  };
}

describe("gameSummaryPrimaryAction", () => {
  it("registers onto a football Friendly game and seats a padel one", () => {
    assert.equal(
      gameSummaryPrimaryAction(game({ sport: "football", canRegister: true })),
      "register",
    );
    assert.equal(
      gameSummaryPrimaryAction(game({ sport: "padel", canRegister: true })),
      "join",
    );
  });

  it("waitlists a full football Friendly game", () => {
    assert.equal(
      gameSummaryPrimaryAction(
        game({
          sport: "football",
          canWaitlist: true,
          registrationStatus: "full",
        }),
      ),
      "join_waitlist",
    );
  });

  it("offers Join on an open individual Friendly game", () => {
    assert.equal(gameSummaryPrimaryAction(game({ canRegister: true })), "join");
  });

  it("offers Join waitlist when the Friendly game is full", () => {
    assert.equal(
      gameSummaryPrimaryAction(
        game({
          canWaitlist: true,
          registrationStatus: "full",
        }),
      ),
      "join_waitlist",
    );
  });

  it("offers View when already registered, seated, or waitlisted", () => {
    assert.equal(
      gameSummaryPrimaryAction(game({ canRegister: true, isRegistered: true })),
      "view",
    );
    assert.equal(
      gameSummaryPrimaryAction(game({ canRegister: true, isSeated: true })),
      "view",
    );
    assert.equal(
      gameSummaryPrimaryAction(game({ canWaitlist: true, isWaitlisted: true })),
      "view",
    );
  });

  it("offers View when closed or cancelled", () => {
    assert.equal(
      gameSummaryPrimaryAction(
        game({ canRegister: true, registrationStatus: "closed" }),
      ),
      "view",
    );
    assert.equal(
      gameSummaryPrimaryAction(
        game({ canRegister: true, registrationStatus: "cancelled" }),
      ),
      "view",
    );
  });

  it("offers View on team-only Games", () => {
    assert.equal(
      gameSummaryPrimaryAction(
        game({
          registrationMode: "team_only",
          canRegister: true,
        }),
      ),
      "view",
    );
  });

  it("offers Register or Join waitlist on Americano without a seat sheet", () => {
    assert.equal(
      gameSummaryPrimaryAction(
        game({ format: "americano", canRegister: true }),
      ),
      "register",
    );
    assert.equal(
      gameSummaryPrimaryAction(
        game({
          format: "americano",
          canWaitlist: true,
          registrationStatus: "full",
        }),
      ),
      "join_waitlist",
    );
  });

  it("keeps Friendly tournament on View or waitlist without Join", () => {
    assert.equal(
      gameSummaryPrimaryAction(
        game({ format: "friendly_tournament", canRegister: true }),
      ),
      "view",
    );
    assert.equal(
      gameSummaryPrimaryAction(
        game({
          format: "friendly_tournament",
          canWaitlist: true,
          registrationStatus: "full",
        }),
      ),
      "join_waitlist",
    );
  });

  it("offers Join on a Pool tournament with open registration before the draw", () => {
    const pool = {
      format: "friendly_tournament",
      poolCount: 2,
      canRegister: true,
    };
    assert.equal(
      gameSummaryPrimaryAction(
        game({ ...pool, tournament: { drawPosted: false } }),
      ),
      "join",
    );
    assert.equal(
      gameSummaryPrimaryAction(
        game({ ...pool, tournament: { drawPosted: true } }),
      ),
      "view",
    );
    assert.equal(
      gameSummaryPrimaryAction(
        game({
          ...pool,
          canRegister: false,
          tournament: { drawPosted: false },
        }),
      ),
      "view",
    );
  });
});

describe("gameViewerStatus", () => {
  it("is null when the viewer has no standing on the Game", () => {
    assert.equal(gameViewerStatus(game()), null);
  });

  it("reads as in when seated or registered", () => {
    assert.equal(gameViewerStatus(game({ isSeated: true })), "in");
    assert.equal(gameViewerStatus(game({ isRegistered: true })), "in");
  });

  it("reads as waitlisted only without a seat or registration", () => {
    assert.equal(gameViewerStatus(game({ isWaitlisted: true })), "waitlisted");
    assert.equal(
      gameViewerStatus(game({ isWaitlisted: true, isSeated: true })),
      "in",
    );
  });
});

describe("showsFriendlyRoster", () => {
  it("is only true for individual Friendly game", () => {
    assert.equal(showsFriendlyRoster("friendly_game", "individual"), true);
    assert.equal(showsFriendlyRoster("friendly_game", "team_only"), false);
    assert.equal(showsFriendlyRoster("americano", "individual"), false);
    assert.equal(
      showsFriendlyRoster("friendly_tournament", "individual"),
      false,
    );
  });
});

describe("gameCardActionLabel", () => {
  it("uses Join for an open Friendly join", () => {
    assert.equal(gameCardActionLabel("join", "en"), "Join");
  });

  it("offers Invite a player when the viewer is in and a seat is open", () => {
    assert.equal(
      gameCardActionLabel("view", "en", { viewerIn: true, openSpots: 1 }),
      "Invite a player",
    );
  });

  it("falls back to Details when the Game is full or the viewer is out", () => {
    assert.equal(
      gameCardActionLabel("view", "en", { viewerIn: true, openSpots: 0 }),
      "Details",
    );
    assert.equal(gameCardActionLabel("view", "en"), "Details");
  });

  it("labels the card action in Arabic", () => {
    assert.equal(gameCardActionLabel("join", "ar"), "انضم");
    assert.equal(gameCardActionLabel("view", "ar"), "التفاصيل");
    assert.equal(
      gameSummaryCtaLabel("join_waitlist", "ar"),
      "انضم إلى قائمة الانتظار",
    );
  });
});

describe("gameCardActionSolid", () => {
  it("keeps Invite a player and join actions solid", () => {
    assert.equal(gameCardActionSolid("Invite a player", "view", "en"), true);
    assert.equal(gameCardActionSolid("Join", "join", "en"), true);
    assert.equal(gameCardActionSolid("Details", "view", "en"), false);
    assert.equal(
      gameCardActionSolid(
        gameCardActionLabel("view", "ar", { viewerIn: true, openSpots: 1 }),
        "view",
        "ar",
      ),
      true,
    );
  });
});
