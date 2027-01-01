import type { inferRouterInputs } from "@trpc/server";

import type { AppRouter } from "#src/root";

type RouterInputs = inferRouterInputs<AppRouter>;

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

type AssertTrue<T extends true> = T;

type ExpectedTopLevel =
  | "admin"
  | "bookings"
  | "challengeRequests"
  | "challenges"
  | "gameAlbum"
  | "gamePayments"
  | "games"
  | "groups"
  | "liveBoards"
  | "maidan"
  | "marks"
  | "notifications"
  | "ratings"
  | "series"
  | "teams"
  | "users"
  | "venues";

type ExpectedAdmin =
  | "activity"
  | "auditLog"
  | "correctScore"
  | "exportCsv"
  | "game"
  | "games"
  | "group"
  | "groups"
  | "inactivePlayers"
  | "me"
  | "overview"
  | "player"
  | "playerRatingHistory"
  | "players"
  | "retention"
  | "revealPhone"
  | "search"
  | "setClosedWithoutScore"
  | "setGroupVerified"
  | "setRating"
  | "setSuspended"
  | "socials"
  | "team"
  | "teams"
  | "venue"
  | "venues";

type ExpectedBookings =
  | "listBookableVenues"
  | "venueForBooking"
  | "venueAvailability"
  | "create"
  | "listMine"
  | "listForVenue"
  | "byId"
  | "createForVenue"
  | "searchCustomers"
  | "listCustomers"
  | "update"
  | "cancelForVenue"
  | "markNoShow"
  | "cancel"
  | "createGame"
  | "paymentState"
  | "confirmPayment"
  | "retryPayment"
  | "settlePayment"
  | "recordRefund";

type ExpectedChallenges =
  | "listMine"
  | "listOpen"
  | "byId"
  | "listPostOptions"
  | "listProposeOptions"
  | "post"
  | "withdraw"
  | "propose"
  | "changeProposal"
  | "withdrawProposal"
  | "declineProposal"
  | "confirmProposal"
  | "accept";

type ExpectedChallengeRequests =
  | "listCreateOptions"
  | "create"
  | "listMine"
  | "withdraw"
  | "acceptSuggestion"
  | "declineSuggestion"
  | "listForOperator"
  | "agree"
  | "suggest"
  | "post"
  | "decline";

type ExpectedMaidan = "hub" | "listRush";

type ExpectedGames =
  | "listMyGames"
  | "listMyMatchHistory"
  | "listPublicPickup"
  | "listCreateVenues"
  | "listCreateGroups"
  | "create"
  | "createTournament"
  | "drawPools"
  | "postPoolDraw"
  | "postKingCourts"
  | "postTeams"
  | "teamsSheet"
  | "postKingFinalOrder"
  | "americanoBoard"
  | "postAmericanoRounds"
  | "swapAmericanoPlayers"
  | "setAmericanoFixedPairs"
  | "undoPoolDraw"
  | "tournamentRounds"
  | "generateRounds"
  | "saveRoundPairings"
  | "swapRoundPairing"
  | "postRounds"
  | "addRound"
  | "cancelRound"
  | "enterTournamentScore"
  | "markMatchNotFinished"
  | "markMatchNotPlayed"
  | "byId"
  | "poolTables"
  | "register"
  | "registerSeat"
  | "moveSeat"
  | "setSeatSide"
  | "setTeamSides"
  | "editTeams"
  | "searchPartnerUsers"
  | "listPartnerSuggestions"
  | "registerWithPartner"
  | "registerTeam"
  | "mergeHalfTeams"
  | "leave"
  | "leaveWaitlist"
  | "kick"
  | "previewPlayerByPhone"
  | "addPlayerByPhone"
  | "addGuestPlayer"
  | "listGroupMembersToAdd"
  | "addGroupMembers"
  | "closeRegistration"
  | "reopenRegistration"
  | "cancel"
  | "cancelMatch"
  | "updateWindow"
  | "updateGenderTag"
  | "updateJoinSettings"
  | "updateName"
  | "updatePricePerPlayer"
  | "updateLevelRange"
  | "updateRoundCount"
  | "updateMatchMinutes"
  | "updateSeason"
  | "updateSeries"
  | "requestLevelRange"
  | "listLevelRangeRequests"
  | "approveLevelRangeRequest"
  | "rejectLevelRangeRequest"
  | "approveJoinRequest"
  | "rejectJoinRequest"
  | "withdrawJoinRequest"
  | "updateCaps"
  | "updateCourts"
  | "updatePlace"
  | "listCourts"
  | "addMatch"
  | "updateMatch"
  | "addSet"
  | "scoreSet"
  | "saveScore"
  | "removeSet"
  | "completeMatch"
  | "confirmMatchResult"
  | "stampMatch"
  | "listMatchesToStamp"
  | "disputeMatchResult"
  | "listDisputesForOperator"
  | "decideDispute"
  | "footballBoard"
  | "footballPlayerCard"
  | "resultLink"
  | "setFootballRole"
  | "publishFootballTeams"
  | "saveFootballDraft"
  | "answerFootballDraft"
  | "openFootballPickRoom"
  | "footballPickRoom"
  | "startFootballPick"
  | "stopFootballPick"
  | "pickFootballPlayer"
  | "undoFootballPick"
  | "remindFootballCaptain"
  | "saveFootballScore"
  | "nameChallengeSquad"
  | "performanceRatingSheet"
  | "performanceRatingResult"
  | "performanceRatingSummary"
  | "submitLevelChecks"
  | "submitPerformanceRatings"
  | "reportWrongScore"
  | "searchLookupUsers"
  | "sendLookupInvite"
  | "listLookupInvites"
  | "revokeLookupInvite"
  | "pendingLookupInvites"
  | "acceptLookupInvite"
  | "getInviteLink"
  | "createInviteLink"
  | "inviteLinkByShortCode"
  | "previewInviteLink"
  | "acceptInviteLink"
  | "joinGroupFromInviteLink"
  | "joinGroupFromPublicGame";

type ExpectedGroups =
  | "createLoosePublic"
  | "createLoosePrivate"
  | "mineLoose"
  | "mine"
  | "listPublic"
  | "byId"
  | "joinPublic"
  | "requestJoin"
  | "listJoinRequests"
  | "approveJoinRequest"
  | "rejectJoinRequest"
  | "undoJoinRequestDecision"
  | "withdrawJoinRequest"
  | "setRequiresApproval"
  | "leave"
  | "delete"
  | "edit"
  | "transferOwnership"
  | "searchLookupUsers"
  | "sendLookupInvite"
  | "listLookupInvites"
  | "revokeLookupInvite"
  | "pendingLookupInvites"
  | "acceptLookupInvite"
  | "getInviteLink"
  | "createInviteLink"
  | "resetInviteLink"
  | "inviteLinkByShortCode"
  | "previewInviteLink"
  | "acceptInviteLink"
  | "uploadImage"
  | "clearImage"
  | "setVerified"
  | "listForOperator"
  | "pendingLinkRequests"
  | "acceptLinkRequest"
  | "declineLinkRequest"
  | "unlinkFromVenue"
  | "previewPlayerByPhone"
  | "addPlayerByPhone"
  | "removeUnclaimedPlayer"
  | "removePlayer"
  | "setMemberNickname"
  | "setOrganizer"
  | "listSeasons"
  | "createSeason"
  | "closeSeason"
  | "seasonStanding"
  | "standingLevels"
  | "standingLink"
  | "adjustTierPoints"
  | "tierHistory"
  | "ratingSettings"
  | "updateRatingSettings"
  | "myStandings";

type ExpectedGameAlbum =
  | "forGame"
  | "addPhoto"
  | "removePhoto"
  | "saveNote"
  | "deleteNote"
  | "myNotes";

type ExpectedGamePayments =
  | "forGame"
  | "claim"
  | "unclaim"
  | "markPaid"
  | "markNotReceived"
  | "undo"
  | "confirmAll"
  | "remind";

type ExpectedMarks =
  | "forGame"
  | "give"
  | "retract"
  | "castMvpVote"
  | "setMvp"
  | "setMvpMode"
  | "cabinet"
  | "kindDetail";

type ExpectedNotifications =
  | "list"
  | "unreadCount"
  | "markRead"
  | "markAllRead"
  | "waitingRequests"
  | "scoreReminders";

type ExpectedRatings =
  | "me"
  | "selfDeclare"
  | "setLevel"
  | "listForOperator"
  | "setLevelAsOperator"
  | "setLevelAsVerifier"
  | "myGroupLevels"
  | "myGroupTiers"
  | "history"
  | "setGroupLevel"
  | "disputeLevel"
  | "listLevelDisputesForOperator"
  | "decideLevelDispute";

type ExpectedSeries =
  | "attachOptions"
  | "byId"
  | "create"
  | "edition"
  | "end"
  | "forPlayer"
  | "listForGroup"
  | "playerWins";

type ExpectedTeams =
  | "create"
  | "mine"
  | "pendingInvites"
  | "byId"
  | "searchLookupUsers"
  | "inviteInApp"
  | "listInAppInvites"
  | "revokeInAppInvite"
  | "acceptInAppInvite"
  | "getInviteLink"
  | "createInviteLink"
  | "previewInviteLink"
  | "acceptInviteLink"
  | "dissolve"
  | "leave"
  | "setGroupTag"
  | "previewPlayerByPhone"
  | "addPlayerByPhone"
  | "removeUnclaimedPlayer"
  | "listGroupMembersToAdd"
  | "uploadImage"
  | "clearImage";

type ExpectedUsers =
  | "home"
  | "onboardingState"
  | "profileStats"
  | "playerProfile"
  | "footballProfile"
  | "setPreferredPosition"
  | "setName"
  | "completeOnboarding"
  | "renameUnclaimedPlayer"
  | "myProfile"
  | "profileDetails"
  | "setProfileDetails"
  | "setPlayWindows"
  | "setMatchHistoryVisibility"
  | "setHideRoasts"
  | "setSports"
  | "setFootballPreferences"
  | "setLocale"
  | "setEmailNotifications";

type ExpectedVenues =
  | "list"
  | "byId"
  | "create"
  | "update"
  | "updateDetails"
  | "addCourt"
  | "renameCourt"
  | "setCourtSport"
  | "deleteCourt"
  | "uploadLogo"
  | "clearLogo"
  | "uploadPhoto"
  | "deletePhoto"
  | "setDisplayPhotos"
  | "softArchive"
  | "unarchive"
  | "setPartner"
  | "setSports"
  | "addVerifier"
  | "removeVerifier"
  | "listVerifiers"
  | "listLinkedGroups"
  | "searchLinkableGroups"
  | "sendGroupLinkRequest"
  | "cancelGroupLinkRequest"
  | "unlinkGroup"
  | "searchGroupsToLink"
  | "linkGroup"
  | "listManaged"
  | "managedById"
  | "addManager"
  | "removeManager"
  | "searchManagerUsers"
  | "setOpeningHours"
  | "setPricingRules"
  | "addClosure"
  | "removeClosure"
  | "updateBookingSettings"
  | "updateCancellationPolicy";

type ExpectedLiveBoards =
  | "connect"
  | "disconnectTv"
  | "forGame"
  | "setMessage"
  | "setRoundClock"
  | "snapshot"
  | "start"
  | "stop"
  | "update";

type _TopLevel = AssertTrue<Equal<keyof RouterInputs, ExpectedTopLevel>>;
type _Admin = AssertTrue<Equal<keyof RouterInputs["admin"], ExpectedAdmin>>;
type _Bookings = AssertTrue<
  Equal<keyof RouterInputs["bookings"], ExpectedBookings>
>;
type _Challenges = AssertTrue<
  Equal<keyof RouterInputs["challenges"], ExpectedChallenges>
>;
type _ChallengeRequests = AssertTrue<
  Equal<keyof RouterInputs["challengeRequests"], ExpectedChallengeRequests>
>;
type _Maidan = AssertTrue<Equal<keyof RouterInputs["maidan"], ExpectedMaidan>>;
type _Games = AssertTrue<Equal<keyof RouterInputs["games"], ExpectedGames>>;
type _LiveBoards = AssertTrue<
  Equal<keyof RouterInputs["liveBoards"], ExpectedLiveBoards>
>;
type _Groups = AssertTrue<Equal<keyof RouterInputs["groups"], ExpectedGroups>>;
type _GameAlbum = AssertTrue<
  Equal<keyof RouterInputs["gameAlbum"], ExpectedGameAlbum>
>;
type _GamePayments = AssertTrue<
  Equal<keyof RouterInputs["gamePayments"], ExpectedGamePayments>
>;
type _Marks = AssertTrue<Equal<keyof RouterInputs["marks"], ExpectedMarks>>;
type _Notifications = AssertTrue<
  Equal<keyof RouterInputs["notifications"], ExpectedNotifications>
>;
type _Ratings = AssertTrue<
  Equal<keyof RouterInputs["ratings"], ExpectedRatings>
>;
type _Series = AssertTrue<Equal<keyof RouterInputs["series"], ExpectedSeries>>;
type _Teams = AssertTrue<Equal<keyof RouterInputs["teams"], ExpectedTeams>>;
type _Users = AssertTrue<Equal<keyof RouterInputs["users"], ExpectedUsers>>;
type _Venues = AssertTrue<Equal<keyof RouterInputs["venues"], ExpectedVenues>>;

export type AppRouterShapeChecks = [
  _Admin,
  _Bookings,
  _TopLevel,
  _Challenges,
  _ChallengeRequests,
  _Maidan,
  _Games,
  _Groups,
  _GameAlbum,
  _GamePayments,
  _LiveBoards,
  _Marks,
  _Notifications,
  _Ratings,
  _Series,
  _Teams,
  _Users,
  _Venues,
];
