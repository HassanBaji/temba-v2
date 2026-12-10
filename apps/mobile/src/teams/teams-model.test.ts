import { describe, expect, it } from "vitest";

import {
  NEW_TEAM_PATH,
  TEAMS_PATH,
  newTeamPath,
  postChallengePath,
  teamPath,
} from "./teams-model";

describe("team paths", () => {
  it("nests every Team route under the Maidan tab", () => {
    expect(TEAMS_PATH).toBe("/maidan?tab=teams");
    expect(NEW_TEAM_PATH).toBe("/maidan/teams/new");
    expect(teamPath("t1")).toBe("/maidan/teams/t1");
  });

  it("opens the post form with the Team chosen", () => {
    expect(postChallengePath("t1")).toBe("/maidan/new?team=t1");
  });

  it("tags a new Team to a Group when one is given", () => {
    expect(newTeamPath()).toBe("/maidan/teams/new");
    expect(newTeamPath("g 1")).toBe("/maidan/teams/new?groupId=g%201");
  });
});
