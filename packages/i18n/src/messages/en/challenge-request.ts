import { plural } from "../../plural";

/** Challenge requests (ADR-0125): a Team asks Temba for a Versus game. */
export const challengeRequest = {
  errors: {
    notFound: "This request is no longer here",
    closed: "This request is closed",
    noSuggestion: "There is no new time to answer",
    movedOn: "This request has moved on. Refresh and try again.",
    startTooSoon: "Pick a start at least a day ahead, so Temba can book it",
    startTooFar: (days: number) => `Pick a start within ${days} days`,
    capReached: (cap: number) =>
      `A Team can have ${cap} requests open. Withdraw one first.`,
    sameTerms: "That is the time and venue already on the request",
    postTooSoon: "Pick a start more than an hour away",
    teamGone: "The Team no longer exists",
    reasonTooLong: (max: number) => `Keep the reason to ${max} characters`,
  },
  page: {
    title: "Requests",
    lead: {
      football:
        "Ask for a time and a place. Temba books the field, then posts it.",
      padel:
        "Ask for a time and a place. Temba books the court, then posts it.",
    },
    request: "Request a challenge",
    openTitle: "Open",
    earlierTitle: "Earlier",
    emptyTitle: "No requests yet",
    emptyCopy: "Ask for a challenge and follow it here until it is posted.",
    errorTitle: "Your requests could not be loaded",
  },
  card: {
    suggests: (when: string) => `Temba suggests ${when}`,
    suggestsLine: (venue: string, asked: string) =>
      `At ${venue}. You asked for ${asked}.`,
    partSeparator: ", ",
    venue: (name: string) => name,
    forTeam: (team: string) => `for ${team}`,
    asked: {
      today: "today",
      yesterday: "yesterday",
      daysAgo: (n: number) =>
        plural("en", n, { one: "1 day ago", other: "{n} days ago" }),
    },
    steps: {
      requested: "Requested",
      booking: "Booking",
      posted: "Posted",
    },
    stepStatus: {
      done: "done",
      current: "now",
      todo: "not yet",
    },
    stepA11y: (label: string, status: string) => `${label}, ${status}`,
    footnote: {
      requested: {
        football:
          "With Temba. Other teams see it once the field is booked and it is posted.",
        padel:
          "With Temba. Other pairs see it once the court is booked and it is posted.",
      },
      booking: {
        football: "Temba is booking the field. It goes on the board next.",
        padel: "Temba is booking the court. It goes on the board next.",
      },
      onBoard: {
        football: "On the board. The first team to accept plays you.",
        padel: "On the board. The first pair to accept plays you.",
      },
      game: (team: string) => `It's a game: you play ${team}.`,
      gameUnnamed: "It's a game.",
    },
    closed: {
      declined: "Temba could not book it.",
      declinedBecause: (reason: string) => `Temba could not book it. ${reason}`,
      withdrawn: "You withdrew it.",
      suggestionDeclined: "You turned down the new time.",
      expired: "It ran out of time before it could be posted.",
      notAccepted: {
        football: "No team accepted it.",
        padel: "No pair accepted it.",
      },
      challengeWithdrawn: "You withdrew the challenge.",
    },
    actions: {
      accept_suggestion: "Accept the new time",
      decline_suggestion: "Decline",
      withdraw: "Withdraw request",
    },
    menuA11y: (title: string) => `More for the request for ${title}`,
    openChallenge: "Open the challenge",
    viewGame: "View game",
    withdrawConfirm: {
      title: "Withdraw this request?",
      description: "Temba stops working on it. You can ask again at any time.",
      confirm: "Withdraw",
    },
    declineConfirm: {
      title: "Decline the new time?",
      description:
        "The time you asked for is no longer on the table, so the request ends. You can ask again.",
      confirm: "Decline",
    },
    toasts: {
      accepted: "New time accepted",
      declined: "New time declined",
      withdrawn: "Request withdrawn",
    },
  },
  form: {
    title: "Request a challenge",
    lead: {
      football:
        "Pick a time and a place. Temba books the field, then posts it for other teams.",
      padel:
        "Pick a time and a place. Temba books the court, then posts it for other pairs.",
    },
    team: { football: "Team", padel: "Pair" },
    format: "Format",
    venue: "Venue",
    day: "Day",
    time: "Start",
    level: "Level wanted",
    note: "A line about you",
    noteShown: "Shown on the card",
    review: "Review",
    edit: "Edit",
    submit: "Send to Temba",
    sent: "Sent to Temba",
    pickTeam: { football: "Pick a team", padel: "Pick a pair" },
    pickWhen: "Pick a day and a time",
    liveCount: (n: number, cap: number) => `${n} of ${cap} requests open`,
    capNotice: {
      football: (n: number) =>
        plural("en", n, {
          one: "This team has 1 request open. Withdraw it to ask again.",
          other: "This team has {n} requests open. Withdraw one to ask again.",
        }),
      padel: (n: number) =>
        plural("en", n, {
          one: "This pair has 1 request open. Withdraw it to ask again.",
          other: "This pair has {n} requests open. Withdraw one to ask again.",
        }),
    },
    noTeamsTitle: "None of your Teams can ask right now",
    noTeamsCopy:
      "A padel pair needs both players, and a football team five on the Roster.",
    errorTitle: "Your Teams could not be loaded",
    rows: {
      team: { football: "Team", padel: "Pair" },
      format: "Format",
      venue: "Venue",
      when: "When",
      level: "Level wanted",
      note: "Your line",
      rematch: "Rematch",
      next: "Next",
    },
    whenValue: (start: string, duration: string) => `${start}, ${duration}`,
    rematchValue: (team: string) =>
      `${team} get a nudge once it is on the board`,
    next: {
      football:
        "Temba agrees or suggests another time, books the field, then posts it. The first team to accept plays you.",
      padel:
        "Temba agrees or suggests another time, books the court, then posts it. The first pair to accept plays you.",
    },
    rematchAfter: " get a nudge once it is posted, and it stays on the board.",
  },
  operator: {
    title: "Challenge requests",
    lead: "Teams ask for a time and a place. Agree, book the field, then post it.",
    empty: "No requests are waiting.",
    errorTitle: "The requests could not be loaded",
    sections: {
      new: "New",
      waiting: "Waiting for the team",
      booking: "Booking",
      posted: "Posted",
      closed: "Closed",
    },
    venueIn: (place: string, city: string) => `${place}, ${city}`,
    askedBy: (name: string) => `Asked by ${name}`,
    rematch: (team: string) => `Rematch with ${team}`,
    askedFor: (when: string, venue: string) => `Asked for ${when} at ${venue}`,
    status: {
      requested: "Agree, suggest another time, or post.",
      suggested: "The team has not answered the new time yet.",
      suggestionAccepted:
        "The team accepted the new time. Book the field, then post it.",
      booking: "Agreed. Book the field, then post it.",
      onBoard: "On the board. No team has accepted yet.",
      game: (team: string) => `${team} accepted. It's a game.`,
      gameUnnamed: "A team accepted. It's a game.",
      notAccepted: "No team accepted it. Release the field.",
      challengeWithdrawn: "The team withdrew the challenge. Release the field.",
      declined: "Declined.",
      declinedBecause: (reason: string) => `Declined. ${reason}`,
      withdrawn: "The team withdrew it.",
      suggestionDeclined: "The team turned down the new time.",
      expired: "It ran out of time before it was posted.",
    },
    actions: {
      agree: "Agree",
      suggest: "Suggest another time",
      post: "Post",
      decline: "Decline",
    },
    suggest: {
      title: "Suggest another time",
      description: "The team accepts it or declines.",
      day: "Day",
      time: "Start",
      venue: "Venue",
      submit: "Send to the team",
    },
    post: {
      title: "Post to the board",
      description: "Other teams see it, and the first to accept plays.",
      court: "Court",
      noCourt: "No court yet",
      price: "Price per player",
      priceHint: "Optional. Teams see it before they accept.",
      pricePlaceholder: "1.500",
      submit: "Post to the board",
    },
    decline: {
      title: "Decline this request?",
      reason: "Why? The team sees this.",
      submit: "Decline request",
    },
    toasts: {
      agreed: "Agreed. The team is told.",
      suggested: "New time sent to the team",
      posted: "Posted to the board",
      declined: "Request declined",
    },
    openChallenge: "Open the challenge",
    viewGame: "View game",
  },
};
