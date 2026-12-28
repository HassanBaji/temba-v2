import { createTRPCRouter } from "#src/trpc";

import { acceptInviteLinkProcedure as acceptInviteLink } from "./acceptInviteLink";
import { acceptLookupInviteProcedure as acceptLookupInvite } from "./acceptLookupInvite";
import { addGroupMembersProcedure as addGroupMembers } from "./addGroupMembers";
import { addMatchProcedure as addMatch } from "./addMatch";
import { addGuestPlayerProcedure as addGuestPlayer } from "./addGuestPlayer";
import { addPlayerByPhoneProcedure as addPlayerByPhone } from "./addPlayerByPhone";
import { addSetProcedure as addSet } from "./addSet";
import { approveJoinRequestProcedure as approveJoinRequest } from "./approveJoinRequest";
import { approveLevelRangeRequestProcedure as approveLevelRangeRequest } from "./approveLevelRangeRequest";
import { byId } from "./byId";
import { cancel } from "./cancel";
import { cancelMatchProcedure as cancelMatch } from "./cancelMatch";
import { closeRegistrationProcedure as closeRegistration } from "./closeRegistration";
import { completeMatchProcedure as completeMatch } from "./completeMatch";
import { confirmMatchResultProcedure as confirmMatchResult } from "./confirmMatchResult";
import { create } from "./create";
import { createInviteLinkProcedure as createInviteLink } from "./createInviteLink";
import { createTournamentProcedure as createTournament } from "./createTournament";
import { decideDisputeProcedure as decideDispute } from "./decideDispute";
import { disputeMatchResultProcedure as disputeMatchResult } from "./disputeMatchResult";
import { drawPoolsProcedure as drawPools } from "./drawPools";
import { footballBoardProcedure as footballBoard } from "./footballBoard";
import { footballPlayerCardProcedure as footballPlayerCard } from "./footballPlayerCard";
import { getInviteLinkProcedure as getInviteLink } from "./getInviteLink";
import { joinGroupFromInviteLinkProcedure as joinGroupFromInviteLink } from "./joinGroupFromInviteLink";
import { joinGroupFromPublicGameProcedure as joinGroupFromPublicGame } from "./joinGroupFromPublicGame";
import { kickProcedure as kick } from "./kick";
import { leave } from "./leave";
import { leaveWaitlistProcedure as leaveWaitlist } from "./leaveWaitlist";
import { listCourtsProcedure as listCourts } from "./listCourts";
import { listCreateGroupsProcedure as listCreateGroups } from "./listCreateGroups";
import { listCreateVenues } from "./listCreateVenues";
import { listDisputesForOperatorProcedure as listDisputesForOperator } from "./listDisputesForOperator";
import { listGroupMembersToAddProcedure as listGroupMembersToAdd } from "./listGroupMembersToAdd";
import { listLevelRangeRequestsProcedure as listLevelRangeRequests } from "./listLevelRangeRequests";
import { listLookupInvitesProcedure as listLookupInvites } from "./listLookupInvites";
import { listMyGames } from "./listMyGames";
import { listMatchesToStampProcedure as listMatchesToStamp } from "./listMatchesToStamp";
import { listMyMatchHistory } from "./listMyMatchHistory";
import { listPartnerSuggestionsProcedure as listPartnerSuggestions } from "./listPartnerSuggestions";
import { listPublicPickup } from "./listPublicPickup";
import { mergeHalfTeamsProcedure as mergeHalfTeams } from "./mergeHalfTeams";
import { moveSeatProcedure as moveSeat } from "./moveSeat";
import { setSeatSideProcedure as setSeatSide } from "./setSeatSide";
import { setTeamSidesProcedure as setTeamSides } from "./setTeamSides";
import { editTeamsProcedure as editTeams } from "./editTeams";
import { pendingLookupInvitesProcedure as pendingLookupInvites } from "./pendingLookupInvites";
import { performanceRatingResultProcedure as performanceRatingResult } from "./performanceRatingResult";
import { performanceRatingSheetProcedure as performanceRatingSheet } from "./performanceRatingSheet";
import { performanceRatingSummaryProcedure as performanceRatingSummary } from "./performanceRatingSummary";
import { poolTablesProcedure as poolTables } from "./poolTables";
import { postPoolDrawProcedure as postPoolDraw } from "./postPoolDraw";
import { postKingCourtsProcedure as postKingCourts } from "./postKingCourts";
import { postTeamsProcedure as postTeams } from "./postTeams";
import { teamsSheetProcedure as teamsSheet } from "./teamsSheet";
import { postKingFinalOrderProcedure as postKingFinalOrder } from "./postKingFinalOrder";
import { americanoBoardProcedure as americanoBoard } from "./americanoBoard";
import { postAmericanoRoundsProcedure as postAmericanoRounds } from "./postAmericanoRounds";
import { swapAmericanoPlayersProcedure as swapAmericanoPlayers } from "./swapAmericanoPlayers";
import { setAmericanoFixedPairsProcedure as setAmericanoFixedPairs } from "./setAmericanoFixedPairs";
import { enterTournamentScoreProcedure as enterTournamentScore } from "./enterTournamentScore";
import { addRoundProcedure as addRound } from "./addRound";
import { cancelRoundProcedure as cancelRound } from "./cancelRound";
import { generateRoundsProcedure as generateRounds } from "./generateRounds";
import { markMatchNotFinishedProcedure as markMatchNotFinished } from "./markMatchNotFinished";
import { markMatchNotPlayedProcedure as markMatchNotPlayed } from "./markMatchNotPlayed";
import { postRoundsProcedure as postRounds } from "./postRounds";
import { saveRoundPairingsProcedure as saveRoundPairings } from "./saveRoundPairings";
import { swapRoundPairingProcedure as swapRoundPairing } from "./swapRoundPairing";
import { tournamentRoundsProcedure as tournamentRounds } from "./tournamentRounds";
import { inviteLinkByShortCodeProcedure as inviteLinkByShortCode } from "./inviteLinkByShortCode";
import { nameChallengeSquadProcedure as nameChallengeSquad } from "./nameChallengeSquad";
import { previewInviteLinkProcedure as previewInviteLink } from "./previewInviteLink";
import { previewPlayerByPhoneProcedure as previewPlayerByPhone } from "./previewPlayerByPhone";
import { publishFootballTeamsProcedure as publishFootballTeams } from "./publishFootballTeams";
import { saveFootballDraftProcedure as saveFootballDraft } from "./saveFootballDraft";
import { answerFootballDraftProcedure as answerFootballDraft } from "./answerFootballDraft";
import { openFootballPickRoomProcedure as openFootballPickRoom } from "./openFootballPickRoom";
import { footballPickRoomProcedure as footballPickRoom } from "./footballPickRoom";
import { startFootballPickProcedure as startFootballPick } from "./startFootballPick";
import { stopFootballPickProcedure as stopFootballPick } from "./stopFootballPick";
import { pickFootballPlayerProcedure as pickFootballPlayer } from "./pickFootballPlayer";
import { undoFootballPickProcedure as undoFootballPick } from "./undoFootballPick";
import { remindFootballCaptainProcedure as remindFootballCaptain } from "./remindFootballCaptain";
import { registerProcedure as register } from "./register";
import { submitLevelChecksProcedure as submitLevelChecks } from "./submitLevelChecks";
import { submitPerformanceRatingsProcedure as submitPerformanceRatings } from "./submitPerformanceRatings";
import { registerSeatProcedure as registerSeat } from "./registerSeat";
import { registerTeamProcedure as registerTeam } from "./registerTeam";
import { registerWithPartnerProcedure as registerWithPartner } from "./registerWithPartner";
import { rejectJoinRequestProcedure as rejectJoinRequest } from "./rejectJoinRequest";
import { rejectLevelRangeRequestProcedure as rejectLevelRangeRequest } from "./rejectLevelRangeRequest";
import { removeSetProcedure as removeSet } from "./removeSet";
import { reopenRegistrationProcedure as reopenRegistration } from "./reopenRegistration";
import { reportWrongScoreProcedure as reportWrongScore } from "./reportWrongScore";
import { resultLinkProcedure as resultLink } from "./resultLink";
import { requestLevelRangeProcedure as requestLevelRange } from "./requestLevelRange";
import { revokeLookupInviteProcedure as revokeLookupInvite } from "./revokeLookupInvite";
import { saveFootballScoreProcedure as saveFootballScore } from "./saveFootballScore";
import { saveScoreProcedure as saveScore } from "./saveScore";
import { scoreSetProcedure as scoreSet } from "./scoreSet";
import { searchLookupUsersProcedure as searchLookupUsers } from "./searchLookupUsers";
import { searchPartnerUsersProcedure as searchPartnerUsers } from "./searchPartnerUsers";
import { sendLookupInviteProcedure as sendLookupInvite } from "./sendLookupInvite";
import { setFootballRoleProcedure as setFootballRole } from "./setFootballRole";
import { stampMatchProcedure as stampMatch } from "./stampMatch";
import { undoPoolDrawProcedure as undoPoolDraw } from "./undoPoolDraw";
import { updateCaps } from "./updateCaps";
import { updateCourts } from "./updateCourts";
import { updatePlace } from "./updatePlace";
import { updateLevelRange } from "./updateLevelRange";
import { updateMatchMinutes } from "./updateMatchMinutes";
import { updateMatchProcedure as updateMatch } from "./updateMatch";
import { updateGenderTag } from "./updateGenderTag";
import { updateJoinSettings } from "./updateJoinSettings";
import { withdrawJoinRequestProcedure as withdrawJoinRequest } from "./withdrawJoinRequest";
import { updateName } from "./updateName";
import { updatePricePerPlayer } from "./updatePricePerPlayer";
import { updateRoundCount } from "./updateRoundCount";
import { updateSeason } from "./updateSeason";
import { updateSeries } from "./updateSeries";
import { updateWindow } from "./updateWindow";

export const gamesRouter = createTRPCRouter({
  listMyGames,
  listMyMatchHistory,
  listPublicPickup,
  listCreateVenues,
  listCreateGroups,
  create,
  createTournament,
  drawPools,
  postPoolDraw,
  postKingCourts,
  postTeams,
  teamsSheet,
  postKingFinalOrder,
  americanoBoard,
  postAmericanoRounds,
  swapAmericanoPlayers,
  setAmericanoFixedPairs,
  undoPoolDraw,
  tournamentRounds,
  generateRounds,
  saveRoundPairings,
  swapRoundPairing,
  postRounds,
  addRound,
  cancelRound,
  enterTournamentScore,
  markMatchNotFinished,
  markMatchNotPlayed,
  byId,
  poolTables,
  register,
  registerSeat,
  moveSeat,
  setSeatSide,
  setTeamSides,
  editTeams,
  searchPartnerUsers,
  listPartnerSuggestions,
  registerWithPartner,
  registerTeam,
  mergeHalfTeams,
  leave,
  leaveWaitlist,
  kick,
  previewPlayerByPhone,
  addPlayerByPhone,
  addGuestPlayer,
  listGroupMembersToAdd,
  addGroupMembers,
  closeRegistration,
  reopenRegistration,
  cancel,
  cancelMatch,
  updateWindow,
  updateGenderTag,
  updateJoinSettings,
  updateName,
  updatePricePerPlayer,
  updateLevelRange,
  updateRoundCount,
  updateMatchMinutes,
  updateSeason,
  updateSeries,
  requestLevelRange,
  listLevelRangeRequests,
  approveLevelRangeRequest,
  rejectLevelRangeRequest,
  approveJoinRequest,
  rejectJoinRequest,
  withdrawJoinRequest,
  updateCaps,
  updateCourts,
  updatePlace,
  listCourts,
  addMatch,
  updateMatch,
  addSet,
  scoreSet,
  saveScore,
  removeSet,
  completeMatch,
  confirmMatchResult,
  stampMatch,
  listMatchesToStamp,
  disputeMatchResult,
  listDisputesForOperator,
  decideDispute,
  reportWrongScore,
  footballBoard,
  footballPlayerCard,
  resultLink,
  setFootballRole,
  publishFootballTeams,
  saveFootballDraft,
  answerFootballDraft,
  openFootballPickRoom,
  footballPickRoom,
  startFootballPick,
  stopFootballPick,
  pickFootballPlayer,
  undoFootballPick,
  remindFootballCaptain,
  saveFootballScore,
  nameChallengeSquad,
  performanceRatingSheet,
  performanceRatingResult,
  performanceRatingSummary,
  submitLevelChecks,
  submitPerformanceRatings,
  searchLookupUsers,
  sendLookupInvite,
  listLookupInvites,
  revokeLookupInvite,
  pendingLookupInvites,
  acceptLookupInvite,
  getInviteLink,
  createInviteLink,
  inviteLinkByShortCode,
  previewInviteLink,
  acceptInviteLink,
  joinGroupFromInviteLink,
  joinGroupFromPublicGame,
});
