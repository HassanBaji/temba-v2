export const level = {
  negative: "Level cannot be negative",
  oneDecimal: "Use one decimal place",
  invalid: "Enter a valid Level",
  between: "Level must be between 0.0 and 7.0",
  rangeFieldDescription:
    "Optional. Inclusive Level bands. None means no bound. Both None means no Level range. Users without a Level must request to play when a range is set.",
  rangeFieldDescriptionFootball:
    "Optional. Inclusive OVR range. None means no bound. Both None means no range. Players without a football Level must request to play when a range is set.",
  rangeInverted: "Minimum Level cannot be greater than Maximum Level",
  rangeOutside: "Your Level is outside this Game's range",
  rangeOutsideParty: "A User's Level is outside this Game's range",
  rangePartner: "That User's Level is outside this Game's range",
  rangeTeam: "A Team partner's Level is outside this Game's range",
  range: (min: string, max: string) => `${min} to ${max}`,
  andUp: (band: string) => `${band} and up`,
  andUnder: (band: string) => `${band} and under`,
  ovr: (value: string) => `OVR ${value}`,
  ovrRange: (min: string, max: string) => `OVR ${min} to ${max}`,
  ovrAndUp: (min: string) => `OVR ${min} and up`,
  ovrAndUnder: (max: string) => `OVR ${max} and under`,
  prose: (label: string) => `Level ${label}`,
  gateNoLevel:
    "You don't have a Level yet. Declare one on You, or request to play.",
  gate: (range: string, band: string) =>
    `This Game is for ${range}. Your Level is ${band}.`,
  gateRangeFallback: "this Game's range",
  gateNoOvr: (range: string) =>
    `This Game is for ${range}. You don't have a football OVR yet, so you're outside it. Declare a football Level on You, or request to play.`,
  request: {
    title: "Request to play",
    sent: "Request sent",
    again: "Request again",
    pending: "Pending",
    rejected: "Rejected",
    noLevel: "No Level",
    provisional: "Provisional",
  },
  overrideReason: {
    newToGroup: "New to the Group",
    playsAboveResults: "Plays above results",
    playsBelowResults: "Plays below results",
    backFromInjury: "Back from injury",
    correctingAMistake: "Correcting a mistake",
  },
  overrideCaption: (who: string, when: string) => `Set by ${who}, ${when}`,
  overrideByYou: "you",
  noReasonGiven: "No reason given",
  overrideWhyWithNote: (reason: string, note: string) => `${reason}: “${note}”`,
  slider: {
    placement: (band: string, top: string) =>
      `Places this player in ${band}. They can rise to ${top} and no further.`,
  },
  errors: {
    pickFootball: "Pick a football Level",
    pickPadel: "Pick a padel Level",
    declareAfterRated: "You cannot declare a Level after a Rated Match",
    alreadyDeclared: "You have already declared a Level",
    declareAboveCeiling: (band: string) =>
      `Pick ${band} or below. Higher levels come with official tournaments.`,
    aboveCeiling: (level: string) =>
      `Set a level of ${level} or below. Only Temba can place a player higher.`,
    groupOrganizerSets: "Only an Organizer of this Group can set a Group Level",
    ownGroupLevel: "You cannot set your own Group Level",
    groupLevelRetired:
      "Groups no longer have their own level. Organizers of a football group adjust tier points instead.",
    notGroupMember: "That User is not a member of this Group",
    noSport: "This Group has no sport, so it has no Levels",
    footballFromResults: "Football Levels arrive with results",
    groupMembersSet: "Only Group members can set a Level",
    ownLevel: "You cannot set your own Level",
    reasonRequired: "Pick a reason. The player will see it.",
    levelOrOvr: "Set a Level or an OVR, one of the two",
    ovrFootballOnly:
      "OVR is the football Level. Set a padel Level from 0.0 to 7.0",
    ovrBetween: "OVR must be a whole number from 40 to 99",
    notVerifier: "Only a verifier can calibrate a Level",
    notAtVerifierVenue:
      "You can calibrate only a player who played at your venue or belongs to one of its club groups",
  },
};
