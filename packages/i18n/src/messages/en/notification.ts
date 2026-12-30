import { plural } from "../../plural";

/** A title is read in parts so the names can be set in bold. */
export type NotificationTitlePart = { text: string; strong: boolean };

function strong(text: string): NotificationTitlePart {
  return { text, strong: true };
}

function plain(text: string): NotificationTitlePart {
  return { text, strong: false };
}

export const notification = {
  title: {
    pair: (actor: string, partner: string) => [
      strong(actor),
      plain(" and "),
      strong(partner),
    ],
    groupMemberJoined: (actor: string, group: string) => [
      strong(actor),
      plain(" joined "),
      strong(group),
    ],
    gamePlayerJoined: (subject: NotificationTitlePart[], game: string) => [
      ...subject,
      plain(" joined "),
      strong(game),
    ],
    gamePlayerJoinedViaWaitlist: (
      subject: NotificationTitlePart[],
      game: string,
    ) => [...subject, plain(" came off the Waitlist into "), strong(game)],
    gamePlayerLeft: (actor: string, game: string) => [
      strong(actor),
      plain(" left "),
      strong(game),
    ],
    gamePlayerLeftWithPartner: (
      actor: string,
      game: string,
      partner: string,
    ) => [
      strong(actor),
      plain(" left "),
      strong(game),
      plain(". "),
      strong(partner),
      plain(" was removed with them"),
    ],
    gameSeatedByOrganizer: (actor: string, game: string) => [
      strong(actor),
      plain(" added you to "),
      strong(game),
    ],
    gameSideChanged: (actor: string, game: string) => [
      strong(actor),
      plain(" changed your side on "),
      strong(game),
    ],
    gameTeamChanged: (actor: string, game: string) => [
      strong(actor),
      plain(" changed the teams on "),
      strong(game),
      plain(". See where you play now"),
    ],
    gameMovedToWaitlist: (actor: string, game: string) => [
      strong(actor),
      plain(" lowered the players on "),
      strong(game),
      plain(". You're on the Waitlist and get your spot back when one opens"),
    ],
    tournamentMovedToWaitlist: (actor: string, game: string) => [
      strong(actor),
      plain(" lowered the teams on "),
      strong(game),
      plain(". You're on the Waitlist and get your spot back when one opens"),
    ],
    matchScoreToConfirm: (actor: string, game: string) => [
      strong(actor),
      plain(" entered your score in "),
      strong(game),
      plain(". Confirm it or correct it"),
    ],
    teamsPosted: (actor: string, game: string, partner: string | null) =>
      partner
        ? [
            strong(actor),
            plain(" posted the teams for "),
            strong(game),
            plain(". You’re with "),
            strong(partner),
          ]
        : [
            strong(actor),
            plain(" posted the teams for "),
            strong(game),
            plain(". You wait on the list for a partner"),
          ],
    kingCourtsPosted: (actor: string, game: string) => [
      strong(actor),
      plain(" posted the starting courts for "),
      strong(game),
      plain(". See where you start"),
    ],
    kingFinalOrderPosted: (actor: string, game: string) => [
      strong(actor),
      plain(" posted the final order for "),
      strong(game),
      plain(". See where you finished"),
    ],
    kingPlaceAwarded: (place: string, game: string) => [
      plain("Finishing "),
      strong(place),
      plain(" in "),
      strong(game),
      plain(" moved your Level"),
    ],
    historyLinked: (gameCount: number) => [
      plain("We linked "),
      strong(plural("en", gameCount, { one: "1 Game", other: "{n} Games" })),
      plain(" played under your number"),
    ],
    levelAdjusted: (level: string) => [
      plain("Your Level was adjusted to "),
      strong(level),
      plain(" based on your performance"),
    ],
    levelDisputeRaised: (actor: string, level: string) => [
      strong(actor),
      plain(" disputed their Level adjustment to "),
      strong(level),
    ],
    levelDisputeUpheld: (level: string) => [
      plain("Temba upheld your Level dispute. Your Level is now "),
      strong(level),
    ],
    levelDisputeDismissed: (level: string) => [
      plain("Temba dismissed your Level dispute. Your Level stays at "),
      strong(level),
    ],
    tierPointsAdjusted: (actor: string, group: string) => [
      strong(actor),
      plain(" adjusted your tier points in "),
      strong(group),
    ],
    tierBandChanged: (band: string, group: string) => [
      plain("You’re now a "),
      strong(band),
      plain(" in "),
      strong(group),
    ],
    levelConfirmed: (sport: string) => [
      plain("Your "),
      strong(sport),
      plain(" Level is confirmed"),
    ],
    levelRecalculated: [
      plain("Your padel level was recalculated under the new level rules"),
    ],
    gameFinished: (game: string) => [strong(game), plain(" has finished")],
    gamePaymentReminder: (actor: string, game: string) => [
      strong(actor),
      plain(" reminded you to pay for "),
      strong(game),
    ],
    gamePaymentClaimed: (actor: string, game: string) => [
      strong(actor),
      plain(" says they paid for "),
      strong(game),
    ],
    gamePaymentNotReceived: (actor: string, game: string) => [
      strong(actor),
      plain(" hasn’t received your payment for "),
      strong(game),
    ],
    footballDraftShared: (actor: string, game: string) => [
      strong(actor),
      plain(" saved draft teams for "),
      strong(game),
      plain(". You’re a captain: have a look before they are published"),
    ],
    footballDraftChanged: (actor: string, game: string) => [
      strong(actor),
      plain(" changed your team on the draft for "),
      strong(game),
      plain(". Have another look"),
    ],
    footballDraftApproved: (actor: string, game: string) => [
      strong(actor),
      plain(" approved their team on the draft for "),
      strong(game),
    ],
    footballDraftChangeAsked: (actor: string, game: string) => [
      strong(actor),
      plain(" asked for a change to their team on the draft for "),
      strong(game),
    ],
    footballPickRoomOpened: (actor: string, game: string) => [
      strong(actor),
      plain(" opened the pick room for "),
      strong(game),
      plain(". You’re a captain: come in to pick your team"),
    ],
    footballPickReminder: (actor: string, game: string) => [
      strong(actor),
      plain(" is waiting for you in the pick room for "),
      strong(game),
    ],
    footballPickDone: (actor: string, game: string) => [
      strong(actor),
      plain(" made the last pick for "),
      strong(game),
      plain(". The teams are ready as a draft"),
    ],
    footballPickDoneWithoutPick: (game: string) => [
      plain("The teams for "),
      strong(game),
      plain(" are picked and ready as a draft"),
    ],
    markReceived: (actor: string, kind: string, game: string) => [
      strong(actor),
      plain(" gave you "),
      strong(kind),
      plain(" on "),
      strong(game),
    ],
    mvpDecided: (mvp: string, game: string) => [
      strong(mvp),
      plain(" is the MVP of "),
      strong(game),
    ],
    youAreMvp: (game: string) => [plain("You’re the MVP of "), strong(game)],
    performanceRatingsOpen: (game: string) => [
      plain("Rate the players of "),
      strong(game),
    ],
    performanceRatingsClosed: (game: string) => [
      plain("Ratings are in for "),
      strong(game),
    ],
    matchDisputeRaised: (actor: string, game: string) => [
      strong(actor),
      plain(" disputed the result of "),
      strong(game),
    ],
    matchDisputeUpheld: (game: string) => [
      plain("Temba upheld your dispute on "),
      strong(game),
    ],
    matchDisputeUpheldFor: (actor: string, game: string) => [
      plain("Temba upheld "),
      strong(actor),
      plain("’s dispute on "),
      strong(game),
    ],
    matchDisputeDismissed: (game: string) => [
      plain("Temba dismissed your dispute on "),
      strong(game),
    ],
    matchDisputeDismissedFor: (actor: string, game: string) => [
      plain("Temba dismissed "),
      strong(actor),
      plain("’s dispute on "),
      strong(game),
    ],
    matchDisputeSuperseded: (actor: string, game: string) => [
      strong(actor),
      plain(" reopened the score of "),
      strong(game),
    ],
    mvpTieBreak: (game: string) => [
      plain("Tied vote on "),
      strong(game),
      plain(". Pick the MVP."),
    ],
    groupJoinRequested: (actor: string, group: string) => [
      strong(actor),
      plain(" asked to join "),
      strong(group),
    ],
    groupJoinRequestedWithSeat: (
      actor: string,
      group: string,
      game: string,
    ) => [
      strong(actor),
      plain(" asked to join "),
      strong(group),
      plain(" and hold a seat on "),
      strong(game),
    ],
    groupJoinApproved: (actor: string, group: string) => [
      strong(actor),
      plain(" approved you. You're in "),
      strong(group),
    ],
    groupJoinApprovedWithSeat: (actor: string, group: string, game: string) => [
      strong(actor),
      plain(" approved you. You're in "),
      strong(game),
      plain(" and a member of "),
      strong(group),
    ],
    groupJoinDeclined: (actor: string, group: string) => [
      strong(actor),
      plain(" declined your request to join "),
      strong(group),
    ],
    levelRangeRequested: (actor: string, game: string) => [
      strong(actor),
      plain(" asked to play "),
      strong(game),
      plain(" outside the Level range"),
    ],
    levelRangeApproved: (actor: string, game: string) => [
      strong(actor),
      plain(" approved you for "),
      strong(game),
    ],
    levelRangeDeclined: (actor: string, game: string) => [
      strong(actor),
      plain(" declined your request to play "),
      strong(game),
    ],
    gameJoinRequested: (actor: string, game: string) => [
      strong(actor),
      plain(" asked to join "),
      strong(game),
    ],
    gameJoinApproved: (actor: string, game: string) => [
      strong(actor),
      plain(" approved your request to join "),
      strong(game),
    ],
    gameJoinDeclined: (actor: string, game: string) => [
      strong(actor),
      plain(" declined your request to join "),
      strong(game),
    ],
    teamInviteReceived: (actor: string, team: string) => [
      strong(actor),
      plain(" invited you to "),
      strong(team),
    ],
    teamInviteReceivedUnnamed: (actor: string) => [
      strong(actor),
      plain(" invited you to their Team"),
    ],
    challengeExpired: (team: string) => [
      plain("The challenge from "),
      strong(team),
      plain(" expired"),
    ],
    challengeExpiredUnnamed: [plain("Your Team's challenge expired")],
    challengeProposalReceived: (team: string) => [
      strong(team),
      plain(" proposed a time for your challenge"),
    ],
    challengeProposalReceivedUnnamed: [
      plain("A Team proposed a time for your challenge"),
    ],
    challengeProposalDeclined: (team: string) => [
      strong(team),
      plain(" asked for another time"),
    ],
    challengeProposalDeclinedUnnamed: [
      plain("Your proposal was declined: another time"),
    ],
    challengeProposalExpired: (team: string) => [
      plain("Your proposal to "),
      strong(team),
      plain(" expired"),
    ],
    challengeProposalExpiredUnnamed: [plain("Your Team's proposal expired")],
    challengeProposalConfirmed: (team: string) => [
      plain("It's a game: you play "),
      strong(team),
    ],
    challengeProposalConfirmedUnnamed: [plain("Your challenge is a game")],
    challengeProposalPassedOver: (team: string) => [
      strong(team),
      plain(" confirmed another proposal"),
    ],
    challengeProposalPassedOverUnnamed: [
      plain("Another proposal was confirmed"),
    ],
    challengeSquadDue: (team: string) => [
      plain("Name your squad for the game against "),
      strong(team),
    ],
    challengeSquadDueUnnamed: [plain("Name your squad for the game")],
    challengeSquadNamed: (team: string) => [
      plain("You're in the squad to play "),
      strong(team),
    ],
    challengeSquadNamedUnnamed: [plain("You're in the squad for a challenge")],
    challengeRematchNudge: (team: string) => [
      strong(team),
      plain(" challenged you to a rematch"),
    ],
    challengeRematchNudgeUnnamed: [
      plain("A Team you've played challenged you to a rematch"),
    ],
    challengeRequestReceived: (team: string) => [
      strong(team),
      plain(" asked for a challenge"),
    ],
    challengeRequestReceivedUnnamed: [plain("A Team asked for a challenge")],
    challengeRequestSuggestionAccepted: (team: string) => [
      strong(team),
      plain(" accepted the new time"),
    ],
    challengeRequestSuggestionAcceptedUnnamed: [
      plain("A Team accepted the new time"),
    ],
    challengeRequestWithdrawn: (team: string) => [
      strong(team),
      plain(" withdrew their request"),
    ],
    challengeRequestWithdrawnUnnamed: [plain("A Team withdrew their request")],
    challengeRequestAgreed: [plain("Temba is booking your challenge")],
    challengeRequestSuggested: [plain("Temba suggested a new time")],
    challengeRequestPosted: [plain("Your challenge is posted")],
    challengeRequestDeclined: [plain("Temba could not book your challenge")],
    challengeRequestExpired: [plain("Your request ran out of time")],
    scoreAdded: [strong("Score added")],
    markedNotPlayed: [strong("Marked as not played")],
    markedNotPlayedBy: (actor: string, game: string) => [
      strong(actor),
      plain(" marked "),
      strong(game),
      plain(" as not played"),
    ],
  },
  subline: {
    gameDay: (day: string) => `${day}.`,
    gameDayAt: (day: string, venue: string) => `${day} at ${venue}.`,
    waitingForOne: (name: string) => `Waiting for ${name} to confirm.`,
    waitingForEither: (first: string, second: string) =>
      `Waiting for ${first} or ${second} to confirm.`,
    waitingForOtherSide: "Waiting for the other side to confirm.",
    othersTold: (n: number) =>
      n === 3
        ? "The other three were told."
        : plural("en", n, {
            one: "The other player was told.",
            other: "The other {n} were told.",
          }),
    playedAfterAll: "If you did play, you can still add the score.",
    everyMatchIn: "Every Match is in.",
    seeYourResults: "See your results.",
    marksOpen: (when: string) => `Give your marks before ${when}.`,
    decideOnGame: "Approve or decline on the Game.",
    voteOnGame: "Every player has to approve. Answer on the Game.",
    decideOnGroup: "Approve or decline on the Group.",
    takeYourSeat: "You can join the Game now.",
    acceptInTeams: "Accept or decline it in Maidan.",
    postAgain: "No proposal came in. Ask Temba for another in Maidan.",
    postedExpired: "No team accepted. Ask for another in Maidan.",
    confirmOrAnotherTime:
      "Confirm it, or ask for another time, within 48 hours.",
    proposeAgain: "Send a new proposal while the challenge is open.",
    bothPairsSeated: "Both pairs are seated. See the Game.",
    nameYourSquad: "Name your squad from the Roster.",
    findAnother: "Find another challenge on the open board.",
    kickOffTomorrow: "Kick-off is in 24 hours.",
    seeWhoIsNamed: "See the Game and who else is named.",
    acceptRematch: "Accept it to propose a time and a venue.",
    acceptRematchPosted: "Accept it and it's a game.",
    requestReceived: "Agree, suggest another time, or decline.",
    requestSuggestionAccepted: "Book the field, then post it.",
    requestWithdrawn: "Release the field if you booked one.",
    requestAgreed: "It goes on the board once the field is booked.",
    requestSuggested: "Accept it or decline.",
    requestPosted: "Teams can accept it now.",
    askAnotherTime: "Ask for another time.",
    tierAdjusted: (reason: string, from: string, to: string) =>
      `${reason}. ${from} to ${to}.`,
    tierAdjustedWithNote: (
      reason: string,
      note: string,
      from: string,
      to: string,
    ) => `${reason}: “${note}” ${from} to ${to}.`,
    ratingsOpen:
      "Score everyone 1 to 10 within 24 hours. Points move when you submit.",
    ratingsOpenEveryone:
      "Score your teammates and, if you want, opponents, within 24 hours. Nobody sees who gave what.",
    ratingsOpenPadel:
      "Score your partner and, if you want, your opponents, and say what level each player played at, within 24 hours. Nobody sees who gave what.",
    tierPlaces:
      "Tiers are places, so when one player moves, someone moves the other way.",
    gamePaymentReminder: "Pay the organizer, then tell them on the game.",
    gamePaymentClaimed: "Confirm it once you have the money.",
    levelConfirmed:
      "The track is no longer hatched. It keeps moving on verified matches.",
    levelRecalculated: "Open Ratings to see where you stand.",
    kingPlaceAwarded: (from: string, to: string) => `Level ${from} to ${to}.`,
    ratingsClosed: (delta: string, points: string) =>
      `Tier points ${delta}, now ${points}.`,
    ratingsClosedOvr: (delta: string, ovr: string) =>
      `OVR ${delta}, now ${ovr}.`,
    ratingsClosedLevelCheck: (band: string, from: string, to: string) =>
      `Players placed you at ${band}: level ${from} to ${to}.`,
    ratingsClosedLevelCheckAgreed: (level: string) =>
      `Players agreed with your level, ${level}.`,
    levelAdjusted: "Think it’s wrong? You can dispute it.",
    levelDisputeUpheld: "The adjustment is taken back.",
    disputeUpheld: "The score is open again. Enter the right one.",
    disputeDismissed: "The result stands.",
    disputeSuperseded:
      "Your dispute is closed. If the new result is wrong too, you can dispute it.",
  },
  gameNameWithDay: (format: string, day: string) => `${format} · ${day}`,
  earlier: "Earlier",
  time: {
    justNow: "Just now",
    minutesAgo: (n: number) => `${n} min ago`,
    hoursAgo: (n: number) => `${n} h ago`,
    daysAgo: (n: number) => `${n} days ago`,
  },
  invitesWaiting: (n: number) =>
    plural("en", n, {
      one: "{n} invite waiting",
      other: "{n} invites waiting",
    }),
};
