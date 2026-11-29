import { plural } from "../../plural";

const teams = (n: number) =>
  plural("en", n, { one: "1 team", other: "{n} teams" });
const players = (n: number) =>
  plural("en", n, { one: "1 player", other: "{n} players" });
const courts = (n: number) =>
  plural("en", n, { one: "1 court", other: "{n} courts" });
const matches = (n: number) =>
  plural("en", n, { one: "1 match", other: "{n} matches" });
const rounds = (n: number) =>
  plural("en", n, { one: "1 round", other: "{n} rounds" });

export const socialCreate = {
  type: {
    hint: "Tap one and you are on step 2. Both count toward your Level.",
  },
  where: {
    subtitle: "Where and when. Format and players come next.",
    finishHint:
      "How long you have the courts. The next step tells you what fits in that time.",
  },
  size: {
    teamsTitle: "Teams",
    playersTitle: "Players",
    teamsUnit: (n: number) => plural("en", n, { one: "team", other: "teams" }),
    playersUnit: (n: number) =>
      plural("en", n, { one: "player", other: "players" }),
    fewerTeams: "Fewer teams",
    moreTeams: "More teams",
    fewerPlayers: "Fewer players",
    morePlayers: "More players",
    /** The header under the big number: "teams, 6 courts". */
    headerTeams: (teamCount: number, courtCount: number) =>
      `${plural("en", teamCount, { one: "team", other: "teams" })}, ${courts(courtCount)}`,
    headerPlayers: (playerCount: number, courtCount: number) =>
      `${plural("en", playerCount, { one: "player", other: "players" })}, ${courts(courtCount)}`,
  },
  courts: {
    count: courts,
    fromTeams: (n: number) => `from ${teams(n)}`,
    fromPlayers: (n: number) => `from ${players(n)}`,
    twoTeamsACourt: "Two teams a court.",
    fourPlayersACourt: "Four players a court.",
    nobodyWaits: "Nobody waits.",
    teamsWait: (n: number) =>
      plural("en", n, {
        one: "1 team waits each round.",
        other: "{n} teams wait each round.",
      }),
    playersWait: (n: number) =>
      plural("en", n, {
        one: "1 player waits each round.",
        other: "{n} players wait each round.",
      }),
    venueHasNone: "The venue has none on record, so they are settled there.",
    allVenueHas: (n: number) =>
      plural("en", n, {
        one: "The one court the venue has.",
        other: "All {n} the venue has.",
      }),
    name: "Name the courts",
    optional: "Optional",
    namedOf: (named: number, total: number) => `${named} of ${total}`,
    namedNote: (named: number, total: number) =>
      `${named} of ${total} named. The rest are settled at the venue.`,
    allNamedNote: "Every court is named.",
    nameHint: (total: number) =>
      plural("en", total, {
        one: "Pick the court, or leave it to be settled at the venue.",
        other: "Pick up to {n}, or leave them to be settled at the venue.",
      }),
    reviewWorkedOut: (n: number) => `${n}, worked out`,
    reviewNamed: (n: number, named: number) => `${n}, ${named} named`,
    tooMany: (n: number) =>
      plural("en", n, {
        one: "Name one Court at most",
        other: "Name {n} Courts at most",
      }),
  },
  gameLength: {
    title: "Game length",
    optional: "Optional",
    notSet: "Not set",
    minutes: (n: number) => `${n} min`,
    unit: "minutes",
    shorter: "Shorter game",
    longer: "Longer game",
    hint: "Any length from 10 to 120 minutes, in steps of 5. It only tells you what fits before the finish.",
    boardHint:
      "Any length from 10 to 120 minutes, in steps of 5. The Live board counts each round down from it.",
  },
  duration: (hours: number, minutes: number) =>
    hours === 0
      ? `${minutes} min`
      : minutes === 0
        ? `${hours} h`
        : `${hours} h ${minutes}`,
  summary: {
    matchesInRounds: (matchCount: number, roundCount: number) =>
      `${matches(matchCount)} in ${rounds(roundCount)}`,
    matchesARound: (n: number) =>
      plural("en", n, {
        one: "1 match a round",
        other: "{n} matches a round",
      }),
    groupsThenKnockout: (poolMatches: number, knockoutMatches: number) =>
      `${plural("en", poolMatches, { one: "1 group match", other: "{n} group matches" })}, then ${knockoutMatches} knockout`,
    king: (courtCount: number) => `${courts(courtCount)}, winners move up`,
    groupsOnly: "Everyone in a group meets once. One table for each group.",
    oneGroup: "Everyone meets once. One table.",
    rounds: "One table. Add rounds for as long as you play.",
    knockoutOnly: "Lose once and you are done for the day.",
    groupsThenKnockoutLine: "The best in each group carry on.",
    kingLine: (finish: string) =>
      `Runs until your ${finish} finish. Nothing is scored.`,
    americano: (roundMax: number) =>
      `A new partner every round. ${rounds(roundMax)} would be everyone with everyone.`,
    fits: (length: string, play: string, done: string, finish: string) =>
      `At ${length} a game, about ${play} of play. Done around ${done}, before your ${finish} finish.`,
    endsAtFinish: (length: string, play: string, finish: string) =>
      `At ${length} a game, about ${play} of play. Done at your ${finish} finish.`,
    runsPast: (
      length: string,
      play: string,
      done: string,
      over: string,
      finish: string,
    ) =>
      `At ${length} a game, about ${play} of play. Done around ${done}, ${over} past your ${finish} finish.`,
    roundsFit: (length: string, roundCount: number, finish: string) =>
      plural("en", roundCount, {
        one: `At ${length} a game, 1 round fits before your ${finish} finish.`,
        other: `At ${length} a game, {n} rounds fit before your ${finish} finish.`,
      }),
    noRoundFits: (length: string, finish: string) =>
      `At ${length} a game, not one round fits before your ${finish} finish.`,
  },
  entry: {
    title: "Entry",
    allOptional: "All optional",
    hint: "Each row opens in place. Leave them and the social is open and free.",
    whoCanEnter: "Who can enter",
    price: "Price per player",
    payments: "Payments",
    whoItsFor: "Who it’s for",
    whoCanTakeASeat: "Who can take a seat",
    howPeopleJoin: "How people join",
    rating: "Rating",
    series: "Series",
    anyone: "Anyone",
    notSet: "Not set",
    free: "Free",
    notTracked: "Not tracked",
    tracked: "Tracked",
    paymentsNeedPrice:
      "Set a price per player first. Then you can track who has paid.",
    anyoneWithLink: "Anyone with the link",
    noSeries: "None",
    levelRange: (min: string, max: string) => `${min} to ${max}`,
    levelFrom: (min: string) => `${min} and up`,
    levelUpTo: (max: string) => `Up to ${max}`,
  },
  review: {
    title: "Review",
    group: "Group",
    venue: "Venue",
    when: "When",
    format: "Format",
    teams: "Teams",
    players: "Players",
    courts: "Courts",
    gameLength: "Game length",
    play: "Play",
    inPairs: (n: number) => `${n}, in pairs`,
    alone: (n: number) => `${n}, signing up alone`,
    whenValue: (day: string, start: string, finish: string) =>
      `${day}, ${start} to ${finish}`,
    groupsValue: (format: string, groupCount: number) =>
      `${format}, ${plural("en", groupCount, { one: "1 group", other: "{n} groups" })}`,
    playMatches: (matchCount: number) => matches(matchCount),
    playEstimate: (matchCount: number, play: string, done: string) =>
      `${matches(matchCount)}, about ${play}, done around ${done}`,
    playOpen: "Until you end it",
  },
  matchCourt: {
    numbered: (n: number) => `Court ${n}`,
    onTheDay: "Court set on the day",
    nextFree: "Next free court",
  },
  played: {
    /** The one estimate line on a Social's own screen. */
    estimate: (play: string, length: string, done: string) =>
      `About ${play} of play at ${length} a game, done around ${done}.`,
    roundsFit: (length: string, roundCount: number) =>
      plural("en", roundCount, {
        one: `At ${length} a game, 1 round fits.`,
        other: `At ${length} a game, {n} rounds fit.`,
      }),
    noClock: "Rounds follow each other, with no clock times.",
    window: (start: string, finish: string) => `${start} until ${finish}`,
    teams: (n: number) => plural("en", n, { one: "team", other: "teams" }),
    players: (n: number) =>
      plural("en", n, { one: "player", other: "players" }),
    courts: (n: number) => plural("en", n, { one: "court", other: "courts" }),
    rounds: (n: number) => plural("en", n, { one: "round", other: "rounds" }),
    roundMatches: matches,
    nextRounds: "Next rounds",
  },
};
