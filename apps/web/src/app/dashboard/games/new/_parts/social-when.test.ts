import { describe, expect, it } from "vitest";

import { socialWhenValue } from "~/app/dashboard/games/new/_parts/social-when";
import { parseRequiredGameWindow } from "@repo/domain/game-window";
import { messagesFor } from "@repo/i18n/messages";

function when(day: string, start: string, finish: string) {
  const window = parseRequiredGameWindow(day, start, finish);
  if (!window) {
    throw new Error("window did not parse");
  }
  return socialWhenValue({ day, ...window }, messagesFor("en"), "en");
}

describe("socialWhenValue", () => {
  it("says the meridiem once when start and finish share it", () => {
    expect(when("2026-11-29", "15:30", "19:00")).toBe(
      "Sun 29 Nov, 3:30 to 7:00 PM",
    );
  });

  it("keeps both when the Social crosses noon", () => {
    expect(when("2026-11-29", "10:00", "13:30")).toBe(
      "Sun 29 Nov, 10:00 AM to 1:30 PM",
    );
  });
});
