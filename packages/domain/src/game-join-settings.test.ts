import assert from "node:assert/strict";
import { describe, it } from "vitest";

import {
  joinActionLabel,
  joinApprovalNotice,
  joinSettingsSummary,
  joinSettingsTags,
} from "./game-join-settings";

describe("join settings copy", () => {
  it("summarises the two settings and says nothing when both are off", () => {
    assert.equal(joinSettingsSummary({}, "en"), null);
    assert.equal(
      joinSettingsSummary({ requiresApproval: true }, "en"),
      "Approval required",
    );
    assert.equal(joinSettingsSummary({ isHidden: true }, "en"), "Hidden");
    assert.equal(
      joinSettingsSummary({ requiresApproval: true, isHidden: true }, "en"),
      "Approval required, hidden",
    );
  });

  it("tags a card with each setting that is on", () => {
    assert.deepEqual(joinSettingsTags({}, "en"), []);
    assert.deepEqual(
      joinSettingsTags({ requiresApproval: true, isHidden: true }, "en"),
      ["Hidden", "Approval needed"],
    );
  });

  it("renames the join action only where joining sends a request", () => {
    assert.equal(joinActionLabel({}, "Join", "en"), "Join");
    assert.equal(
      joinActionLabel({ viewerNeedsApproval: true }, "Join", "en"),
      "Request to join",
    );
  });
});

describe("the join notice", () => {
  const open = { canRegister: true, requiresApproval: true };

  it("tells a viewer who can join that an organizer approves", () => {
    assert.equal(
      joinApprovalNotice({ ...open, viewerNeedsApproval: true }, "en")?.state,
      "approval",
    );
    assert.equal(joinApprovalNotice(open, "en"), null);
  });

  it("shows a waiting request with a way to take it back", () => {
    const notice = joinApprovalNotice(
      {
        requiresApproval: true,
        viewerNeedsApproval: true,
        joinRequest: { status: "pending" },
      },
      "en",
    );
    assert.equal(notice?.state, "pending");
    assert.equal(notice?.canWithdraw, true);
    assert.equal(
      joinApprovalNotice({ joinRequestPending: true }, "en")?.state,
      "pending",
    );
  });

  it("tells a declined requester they can ask again", () => {
    assert.equal(
      joinApprovalNotice(
        {
          ...open,
          viewerNeedsApproval: true,
          joinRequest: { status: "rejected" },
        },
        "en",
      )?.state,
      "declined",
    );
  });

  it("calls a Hidden Game invite only for a viewer with no way in", () => {
    assert.equal(
      joinApprovalNotice({ isHidden: true, canRegister: false }, "en")?.state,
      "hidden",
    );
    assert.equal(
      joinApprovalNotice({ isHidden: true, canRegister: true }, "en"),
      null,
    );
  });

  it("keeps only a waiting request once the Game takes no more players", () => {
    for (const registrationStatus of ["closed", "cancelled"]) {
      const closed = { registrationStatus, canRegister: false };
      assert.equal(
        joinApprovalNotice({ ...closed, isHidden: true }, "en"),
        null,
      );
      assert.equal(
        joinApprovalNotice(
          { ...closed, joinRequest: { status: "rejected" } },
          "en",
        ),
        null,
      );
      assert.equal(
        joinApprovalNotice(
          { ...closed, joinRequest: { status: "pending" } },
          "en",
        )?.state,
        "pending",
      );
    }
    assert.equal(
      joinApprovalNotice(
        { isHidden: true, registrationStatus: "full", canRegister: false },
        "en",
      )?.state,
      "hidden",
    );
  });

  it("says nothing on a cancelled Game, a waiting request included", () => {
    assert.equal(
      joinApprovalNotice(
        { cancelledAt: new Date(), joinRequest: { status: "pending" } },
        "en",
      ),
      null,
    );
  });

  it("says nothing to the Organizer or to someone already on the Game", () => {
    const pending = { joinRequest: { status: "pending" } };
    assert.equal(
      joinApprovalNotice({ ...pending, isOrganizer: true }, "en"),
      null,
    );
    assert.equal(
      joinApprovalNotice({ ...pending, isRegistered: true }, "en"),
      null,
    );
  });
});
