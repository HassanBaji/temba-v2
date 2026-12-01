import { messagesFor } from "@repo/i18n/messages";
import { describe, expect, it } from "vitest";

import { gameJoinNotice } from "./join-notice-model";

const copy = messagesFor("en").game.joinApproval;

describe("gameJoinNotice", () => {
  it("says nothing on a Game that takes joins as usual", () => {
    expect(
      gameJoinNotice({ canRegister: true, registrationStatus: "open" }, "en"),
    ).toBeNull();
  });

  it("tells a player who would send a request that an organizer approves", () => {
    expect(
      gameJoinNotice(
        {
          requiresApproval: true,
          viewerNeedsApproval: true,
          canRegister: true,
          registrationStatus: "open",
        },
        "en",
      ),
    ).toMatchObject({ state: "approval", body: copy.note, canWithdraw: false });
  });

  it("keeps a waiting request and its withdraw on a Game that closed", () => {
    expect(
      gameJoinNotice(
        {
          requiresApproval: true,
          joinRequest: { status: "pending" },
          registrationStatus: "closed",
        },
        "en",
      ),
    ).toMatchObject({ state: "pending", canWithdraw: true });
  });

  it.each(["closed", "cancelled"])(
    "drops the declined and invite-only notes once the Game is %s",
    (registrationStatus) => {
      expect(
        gameJoinNotice(
          { joinRequest: { status: "rejected" }, registrationStatus },
          "en",
        ),
      ).toBeNull();
      expect(
        gameJoinNotice({ isHidden: true, registrationStatus }, "en"),
      ).toBeNull();
    },
  );

  it("says a Hidden Game is invite only while it still takes players", () => {
    expect(
      gameJoinNotice({ isHidden: true, registrationStatus: "full" }, "en"),
    ).toMatchObject({ state: "hidden", body: copy.hiddenNote });
  });

  it("says nothing to the Organizer or a player already on the Game", () => {
    expect(
      gameJoinNotice({ isHidden: true, isOrganizer: true }, "en"),
    ).toBeNull();
    expect(
      gameJoinNotice({ isHidden: true, isRegistered: true }, "en"),
    ).toBeNull();
  });
});
