import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { messagesFor } from "@repo/i18n/messages";

import { gameJoinNotice } from "./game-join-notice";

const copy = messagesFor("en").game.joinApproval;

const open = {
  registrationStatus: "open",
  cancelledAt: null,
  isOrganizer: false,
  isRegistered: false,
  isWaitlisted: false,
  canRegister: true,
  canWaitlist: false,
};

describe("gameJoinNotice", () => {
  it("says nothing on a Game that takes joins as usual", () => {
    assert.equal(gameJoinNotice(open, "en"), null);
  });

  it("tells a viewer who needs approval that an Organizer approves", () => {
    const notice = gameJoinNotice(
      { ...open, requiresApproval: true, viewerNeedsApproval: true },
      "en",
    );
    assert.equal(notice?.state, "approval");
    assert.equal(notice?.body, copy.note);
  });

  it("lets a waiting request be withdrawn, even once registration closed", () => {
    const notice = gameJoinNotice(
      {
        ...open,
        registrationStatus: "closed",
        canRegister: false,
        requiresApproval: true,
        joinRequest: { status: "pending" },
      },
      "en",
    );
    assert.equal(notice?.state, "pending");
    assert.equal(notice?.canWithdraw, true);
  });

  it("marks a Hidden Game invite only for a viewer with no join action", () => {
    const notice = gameJoinNotice(
      { ...open, canRegister: false, isHidden: true },
      "en",
    );
    assert.equal(notice?.state, "hidden");
    assert.equal(notice?.body, copy.hiddenNote);
  });

  it("drops the declined and invite only notes once the Game takes no players", () => {
    for (const registrationStatus of ["closed", "cancelled"]) {
      assert.equal(
        gameJoinNotice(
          {
            ...open,
            registrationStatus,
            canRegister: false,
            joinRequest: { status: "rejected" },
          },
          "en",
        ),
        null,
      );
      assert.equal(
        gameJoinNotice(
          { ...open, registrationStatus, canRegister: false, isHidden: true },
          "en",
        ),
        null,
      );
    }
  });

  it("says nothing on a cancelled Game, whatever the request", () => {
    assert.equal(
      gameJoinNotice(
        {
          ...open,
          cancelledAt: new Date("2026-12-01T10:00:00Z"),
          joinRequest: { status: "pending" },
        },
        "en",
      ),
      null,
    );
  });

  it("says nothing to an Organizer or a player already on the Game", () => {
    const game = { ...open, requiresApproval: true, isHidden: true };
    assert.equal(gameJoinNotice({ ...game, isOrganizer: true }, "en"), null);
    assert.equal(gameJoinNotice({ ...game, isRegistered: true }, "en"), null);
    assert.equal(gameJoinNotice({ ...game, isWaitlisted: true }, "en"), null);
  });
});
