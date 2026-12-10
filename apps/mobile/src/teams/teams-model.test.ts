import { describe, expect, it } from "vitest";

import {
  NEW_TEAM_PATH,
  TEAMS_PATH,
  newTeamPath,
  teamInvitePath,
  teamPath,
} from "./teams-model";

describe("team paths", () => {
  it("lists the viewer's Teams on My team", () => {
    expect(TEAMS_PATH).toBe("/maidan/team");
  });

  it("nests a Team's own routes under the Maidan tab", () => {
    expect(NEW_TEAM_PATH).toBe("/maidan/teams/new");
    expect(teamPath("t1")).toBe("/maidan/teams/t1");
  });

  it("opens a Team with its invite sheet up", () => {
    expect(teamInvitePath("t1")).toBe("/maidan/teams/t1?invite=1");
  });

  it("tags a new Team to a Group when one is given", () => {
    expect(newTeamPath()).toBe("/maidan/teams/new");
    expect(newTeamPath("g 1")).toBe("/maidan/teams/new?groupId=g%201");
  });
});
