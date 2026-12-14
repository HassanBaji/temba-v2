import type { MaidanTarget } from "@repo/domain/maidan";

import { gamePath } from "../games/games-model";
import { NEW_TEAM_PATH, teamInvitePath, teamPath } from "../teams/teams-model";
import {
  MAIDAN_NEW_REQUEST_PATH,
  MAIDAN_PLAY_PATH,
  MAIDAN_REQUESTS_PATH,
  MAIDAN_RUSH_PATH,
  MAIDAN_TEAM_PATH,
  MAIDAN_VERSUS_PATH,
} from "./maidan-model";

/** Where a Maidan target lands in this App. The Operator's queue is on the web only. */
export function maidanTargetPath(target: MaidanTarget): string | null {
  switch (target.kind) {
    case "team":
      return MAIDAN_TEAM_PATH;
    case "team_home":
      return teamPath(target.teamId);
    case "team_new":
      return NEW_TEAM_PATH;
    case "team_invite":
      return teamInvitePath(target.teamId);
    case "play":
      return MAIDAN_PLAY_PATH;
    case "versus":
      return MAIDAN_VERSUS_PATH;
    case "rush":
      return MAIDAN_RUSH_PATH;
    case "game":
      return gamePath(target.gameId);
    case "requests":
      return MAIDAN_REQUESTS_PATH;
    case "request_new":
      return MAIDAN_NEW_REQUEST_PATH;
    case "operator_queue":
      return null;
  }
}
