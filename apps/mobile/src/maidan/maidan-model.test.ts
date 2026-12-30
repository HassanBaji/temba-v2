import { describe, expect, it } from "vitest";

import {
  MAIDAN_NEW_REQUEST_PATH,
  MAIDAN_PATH,
  MAIDAN_PLAY_PATH,
  MAIDAN_REQUESTS_PATH,
  MAIDAN_RUSH_PATH,
  MAIDAN_TEAM_PATH,
  MAIDAN_VERSUS_PATH,
  newRequestPath,
} from "./maidan-model";

describe("Maidan paths", () => {
  it("puts the hub at the tab's root and a page per section under it", () => {
    expect(MAIDAN_PATH).toBe("/maidan");
    expect(MAIDAN_TEAM_PATH).toBe("/maidan/team");
    expect(MAIDAN_PLAY_PATH).toBe("/maidan/play");
    expect(MAIDAN_REQUESTS_PATH).toBe("/maidan/requests");
  });

  it("puts the Game modes under Play", () => {
    expect(MAIDAN_VERSUS_PATH).toBe("/maidan/play/versus");
    expect(MAIDAN_RUSH_PATH).toBe("/maidan/play/rush");
  });

  it("puts the request form under Requests", () => {
    expect(MAIDAN_NEW_REQUEST_PATH).toBe("/maidan/requests/new");
  });
});

describe("newRequestPath", () => {
  it("opens the bare form when nothing is chosen", () => {
    expect(newRequestPath()).toBe("/maidan/requests/new");
    expect(newRequestPath({ teamId: null, rematchTeamId: null })).toBe(
      "/maidan/requests/new",
    );
  });

  it("chooses the Team", () => {
    expect(newRequestPath({ teamId: "t1" })).toBe(
      "/maidan/requests/new?team=t1",
    );
  });

  it("names the Team to play again for a Rematch", () => {
    expect(newRequestPath({ teamId: "t1", rematchTeamId: "t2" })).toBe(
      "/maidan/requests/new?team=t1&rematch=t2",
    );
  });
});
