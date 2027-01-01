import { activity } from "./activity";
import { auditLog } from "./auditLog";
import { correctScore } from "./correctScore";
import { exportCsv } from "./exportCsv";
import { game } from "./game";
import { games } from "./games";
import { group } from "./group";
import { groups } from "./groups";
import { inactivePlayers } from "./inactivePlayers";
import { me } from "./me";
import { overview } from "./overview";
import { player } from "./player";
import { playerRatingHistory } from "./playerRatingHistory";
import { players } from "./players";
import { retention } from "./retention";
import { revealPhone } from "./revealPhone";
import { search } from "./search";
import { setClosedWithoutScore } from "./setClosedWithoutScore";
import { setGroupVerified } from "./setGroupVerified";
import { setRating } from "./setRating";
import { setSuspended } from "./setSuspended";
import { socials } from "./socials";
import { team } from "./team";
import { teams } from "./teams";
import { venue } from "./venue";
import { venues } from "./venues";
import { createTRPCRouter } from "#src/trpc";

export const adminRouter = createTRPCRouter({
  activity,
  auditLog,
  correctScore,
  exportCsv,
  game,
  games,
  group,
  groups,
  inactivePlayers,
  me,
  overview,
  player,
  playerRatingHistory,
  players,
  retention,
  revealPhone,
  search,
  setClosedWithoutScore,
  setGroupVerified,
  setRating,
  setSuspended,
  socials,
  team,
  teams,
  venue,
  venues,
});
