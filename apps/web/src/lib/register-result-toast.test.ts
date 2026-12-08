import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { messagesFor } from "@repo/i18n/messages";

import { registerResultToast } from "./register-result-toast";

const m = messagesFor("en").game;

describe("registerResultToast", () => {
  it("says the request was sent when the door asked instead of seating", () => {
    assert.equal(
      registerResultToast({ waitlisted: false, requested: true }, "en"),
      m.joinApproval.sentToast,
    );
  });

  it("keeps the Register and Waitlist toasts otherwise", () => {
    assert.equal(
      registerResultToast({ waitlisted: false, requested: false }, "en"),
      m.card.registered,
    );
    assert.equal(
      registerResultToast({ waitlisted: true }, "en"),
      m.toast.joinedWaitlist,
    );
  });
});
