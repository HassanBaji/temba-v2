import { plural } from "../../plural";

/** Maidan (ADR-0125): the hub, its sections, Play and the Game modes. */
export const maidan = {
  title: "Maidan",
  /** The name in Arabic, set beside the title in English. */
  titleArabic: "الميدان",
  backA11y: "Back to Maidan",
  hub: {
    sectionsTitle: "Sections",
    sectionsHint: "tap to open",
    actionsTitle: "Actions",
    sheetTitle: "What do you want to do?",
    loading: "Loading Maidan",
    errorTitle: "Maidan could not be loaded",
  },
  needsYou: {
    suggestionTitle: "Temba suggested a new time",
    suggestionLine: (when: string) => `${when}, for your request`,
    suggestionLineFor: (when: string, team: string) => `${when}, for ${team}`,
    answer: "Answer",
    operatorTitle: (n: number) =>
      plural("en", n, {
        one: "1 request is waiting for Temba",
        other: "{n} requests are waiting for Temba",
      }),
    operatorLine: "Agree, suggest another time, or post",
    open: "Open",
  },
  sections: {
    team: {
      title: { football: "My team", padel: "My pair" },
      squad: (n: number) => `Squad of ${n}`,
      withPartner: (name: string) => `With ${name}`,
      waitingPartner: "Waiting for your partner",
      noneTitle: { football: "No team yet", padel: "No pair yet" },
      noneLine: "Create or join one",
      invited: (n: number) =>
        plural("en", n, {
          one: "1 invite to answer",
          other: "{n} invites to answer",
        }),
      picture: { football: "A team", padel: "A pair" },
    },
    play: {
      title: "Play",
      modes: (n: number) =>
        plural("en", n, { one: "1 game mode", other: "{n} game modes" }),
      open: (n: number) =>
        n === 0
          ? "Nothing open yet"
          : plural("en", n, { one: "1 game open", other: "{n} games open" }),
      rushOpen: "Rush is open to you",
      picture: {
        football: "Two teams on a pitch",
        padel: "Two pairs on a padel court",
      },
    },
    requests: {
      title: "Requests",
      open: (n: number) => (n === 0 ? "Nothing open" : `${n} open`),
      needsAnswer: (n: number) =>
        plural("en", n, {
          one: "1 needs your answer",
          other: "{n} need your answer",
        }),
      ask: "Ask for a time and a place",
      cannotAsk: {
        football: "Add players to ask",
        padel: "Add your partner to ask",
      },
      picture: "A date and a place",
    },
  },
  actions: {
    join: {
      title: "Join a game",
      line: (n: number) =>
        n === 0 ? "Nothing open right now" : `${n} open across Versus and Rush`,
    },
    rush: {
      title: "Take a seat in Rush",
      line: (when: string, seats: string) => `${when}, ${seats}`,
      seatsLeft: (n: number) =>
        n === 0
          ? "full"
          : plural("en", n, { one: "1 seat left", other: "{n} seats left" }),
    },
    request: {
      title: "Request a challenge",
      line: "Pick a time and a place, Temba books it",
    },
    addPlayer: {
      title: "Add a player",
      line: (team: string, count: number, max: number) =>
        `${team} has ${count} of ${max}`,
    },
    anotherPair: {
      title: "Start another pair",
      line: "Play with a different partner",
    },
    create: {
      title: { football: "Create a team", padel: "Create a pair" },
      line: {
        football: "Name it and add players by phone",
        padel: "Name it and add your partner by phone",
      },
    },
  },
  play: {
    title: "Play",
    lead: "Every game mode in Maidan. More get added here.",
    join: "Join a game",
    request: "Request a challenge",
    modesTitle: "Modes",
    footnote: "Each mode has its own page with the games Temba has posted.",
  },
  modes: {
    versus: {
      title: "Versus",
      tagline: { football: "Team against team", padel: "Pair against pair" },
      open: (n: number) =>
        n === 0
          ? "None open yet"
          : plural("en", n, {
              one: "1 challenge open",
              other: "{n} challenges open",
            }),
      picture: {
        football: "Two teams facing each other on a pitch",
        padel: "Two pairs facing each other on a court",
      },
    },
    rush: {
      title: "Rush",
      tagline: {
        football: "Join on your own",
        padel: "Join alone, get a partner",
      },
      open: (n: number) =>
        n === 0
          ? "None open yet"
          : plural("en", n, { one: "1 game open", other: "{n} games open" }),
      picture: {
        football: "Single players filling the seats of one game",
        padel: "Single players filling a court",
      },
    },
  },
  versus: {
    title: "Versus",
    lead: {
      football:
        "Team against team. Temba posts the challenge, the first team to accept plays.",
      padel:
        "Pair against pair. Temba posts the challenge, the first pair to accept plays.",
    },
    segmentsLabel: "Versus sections",
    footnote: {
      football:
        "The hatched seats are the opponent that hasn't been found yet. The first team to accept plays.",
      padel:
        "The hatched seats are the opponent that hasn't been found yet. The first pair to accept plays.",
    },
    emptyTitle: "Nothing on the board yet",
    emptyCopy: {
      football:
        "Temba posts a challenge here once a team asks for one and the field is booked.",
      padel:
        "Temba posts a challenge here once a pair asks for one and the court is booked.",
    },
  },
  rush: {
    title: "Rush",
    lead: {
      football: "Join on your own. Temba posts the game, you take a seat.",
      padel:
        "Join alone, get a partner. Temba posts the game, you take a seat.",
    },
    emptyTitle: "No Rush games yet",
    emptyCopy: "Temba posts them here.",
    errorTitle: "Rush games could not be loaded",
  },
};
