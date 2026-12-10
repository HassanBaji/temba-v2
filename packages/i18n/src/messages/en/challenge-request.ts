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
};
