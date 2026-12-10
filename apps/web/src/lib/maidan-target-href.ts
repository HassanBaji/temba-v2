import type { MaidanTarget } from "@repo/domain/maidan";

import { gameHomeHref } from "~/lib/dashboard-paths";
import {
  MAIDAN_NEW_REQUEST_HREF,
  MAIDAN_PLAY_HREF,
  MAIDAN_REQUESTS_HREF,
  MAIDAN_RUSH_HREF,
  MAIDAN_TEAM_HREF,
  MAIDAN_VERSUS_HREF,
  NEW_TEAM_HREF,
  OPERATOR_REQUESTS_HREF,
  teamHref,
  teamInviteHref,
} from "~/lib/maidan-paths";

/** Where a Maidan target lands on the web. */
export function maidanTargetHref(target: MaidanTarget): string {
  switch (target.kind) {
    case "team":
      return MAIDAN_TEAM_HREF;
    case "team_home":
      return teamHref(target.teamId);
    case "team_new":
      return NEW_TEAM_HREF;
    case "team_invite":
      return teamInviteHref(target.teamId);
    case "play":
      return MAIDAN_PLAY_HREF;
    case "versus":
      return MAIDAN_VERSUS_HREF;
    case "rush":
      return MAIDAN_RUSH_HREF;
    case "game":
      return gameHomeHref(target.gameId);
    case "requests":
      return MAIDAN_REQUESTS_HREF;
    case "request_new":
      return MAIDAN_NEW_REQUEST_HREF;
    case "operator_queue":
      return OPERATOR_REQUESTS_HREF;
  }
}
