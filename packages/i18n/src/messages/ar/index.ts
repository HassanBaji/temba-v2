import { common } from "./common";
import { game } from "./game";
import { createGame } from "./create-game";
import { level } from "./level";
import { dates } from "./dates";
import { tournament } from "./tournament";
import { football } from "./football";
import { group } from "./group";
import { invite } from "./invite";
import { team } from "./team";
import { challenge } from "./challenge";
import { challengeRequest } from "./challenge-request";
import { home } from "./home";
import { profile } from "./profile";
import { onboarding } from "./onboarding";
import { booking } from "./booking";
import { notification } from "./notification";
import { requests } from "./requests";
import { reminders } from "./reminders";
import { email } from "./email";
import { marks } from "./marks";
import { auth } from "./auth";
import { webGame } from "./web-game";
import { webTournament } from "./web-tournament";
import { tournamentRounds } from "./tournament-rounds";
import { tournamentKing } from "./tournament-king";
import { tournamentAmericano } from "./tournament-americano";
import { webDashboard } from "./web-dashboard";
import { webGroup } from "./web-group";
import { webUi } from "./web-ui";
import { webAuth } from "./web-auth";
import { mobileGroup } from "./mobile-group";
import { mobileGameDetails } from "./mobile-game-details";
import { mobileCreateGame } from "./mobile-create-game";
import { mobileBooking } from "./mobile-booking";
import { mobileTournament } from "./mobile-tournament";
import { mobileHome } from "./mobile-home";
import { mobilePlayer } from "./mobile-player";
import { you } from "./you";
import { rating } from "./rating";
import { mobileYou } from "./mobile-you";
import { mobileInvite } from "./mobile-invite";
import { mobileTeam } from "./mobile-team";
import { mobileMarks } from "./mobile-marks";
import { mobileChallenge } from "./mobile-challenge";
import { webChallenge } from "./web-challenge";
import { mobileMaidan } from "./mobile-maidan";
import { webMaidan } from "./web-maidan";
import { mobileChallengeRequest } from "./mobile-challenge-request";
import { webChallengeRequest } from "./web-challenge-request";
import { webYou } from "./web-you";
import { webMarks } from "./web-marks";
import { consoleShell } from "./console-shell";
import { consoleBookings } from "./console-bookings";
import { consoleSchedule } from "./console-schedule";
import { consoleCourts } from "./console-courts";
import { consoleHours } from "./console-hours";
import { consoleVenue } from "./console-venue";
import { venue } from "./venue";
import { gameAlbum } from "./game-album";
import { editTeams } from "./edit-teams";
import { gamePayments } from "./game-payments";
import { liveBoard } from "./live-board";
import { aloneTeams } from "./alone-teams";
import { series } from "./series";
import { publicGames } from "./public-games";
import { socialCreate } from "./social-create";
import { sportContext } from "./sport-context";
import { maidan } from "./maidan";
import { maidanTeam } from "./maidan-team";

import type { en } from "../en/index";

type Messages = typeof en;

export const ar: Messages = {
  common,
  game,
  createGame,
  level,
  dates,
  tournament,
  football,
  group,
  invite,
  team,
  challenge,
  challengeRequest,
  home,
  profile,
  onboarding,
  booking,
  notification,
  requests,
  reminders,
  email,
  marks,
  auth,
  webGame,
  webTournament,
  tournamentRounds,
  tournamentKing,
  tournamentAmericano,
  socialCreate,
  sportContext,
  maidan,
  maidanTeam,
  webDashboard,
  webGroup,
  webUi,
  webAuth,
  mobileGroup,
  mobileGameDetails,
  mobileCreateGame,
  mobileBooking,
  mobileTournament,
  mobileHome,
  mobilePlayer,
  you,
  rating,
  mobileYou,
  webYou,
  webMarks,
  mobileInvite,
  mobileTeam,
  mobileMarks,
  mobileChallenge,
  webChallenge,
  mobileMaidan,
  webMaidan,
  mobileChallengeRequest,
  webChallengeRequest,
  consoleShell,
  consoleBookings,
  consoleSchedule,
  consoleCourts,
  consoleHours,
  consoleVenue,
  venue,
  gameAlbum,
  editTeams,
  gamePayments,
  liveBoard,
  aloneTeams,
  series,
  publicGames,
};
