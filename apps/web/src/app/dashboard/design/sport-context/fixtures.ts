import type {
  HomeCardGame,
  HomeCardItem,
} from "@repo/domain/home-up-next-card";
import type {
  HubGameFootball,
  HubGameOccupant,
} from "@repo/domain/hub-game-row";
import type {
  MyGroupTierData,
  RatingsLevelData,
} from "@repo/domain/ratings-screen";

import type { HomeLevel } from "~/components/home/home-model";

/** Tuesday 1 December 2026, 9:00 AM in Bahrain. */
export const SPORT_CONTEXT_PREVIEW_NOW = new Date("2026-12-01T06:00:00Z");

const VIEWER = "user-hassan-haji";

function player(name: string): HubGameOccupant {
  const userId = `user-${name.toLowerCase().replace(/ /g, "-")}`;
  return { userId, name, image: null, isViewer: userId === VIEWER };
}

function game(
  overrides: Pick<
    HomeCardGame,
    | "id"
    | "name"
    | "sport"
    | "groupId"
    | "startTime"
    | "windowEnd"
    | "venue"
    | "courtName"
    | "registeredUserCount"
    | "playersAllowed"
  > &
    Partial<HomeCardGame>,
): HomeCardGame {
  return {
    hasCustomName: true,
    format: "friendly_game",
    registrationMode: "individual",
    isPublic: false,
    rated: true,
    ratingScope: "temba",
    groupName: overrides.name,
    windowStart: overrides.startTime,
    pricePerPlayerFils: null,
    levelMinTenths: null,
    levelMaxTenths: null,
    registeredTeamCount: 0,
    teamsAllowed: null,
    registrationStatus: "open",
    isRegistered: true,
    isSeated: true,
    isWaitlisted: false,
    canRegister: false,
    canWaitlist: false,
    sides: [],
    poolCount: null,
    tournamentShape: null,
    tournament: null,
    matchId: null,
    roundNumber: null,
    roundCount: null,
    poolMatch: null,
    knockoutMatch: null,
    football: null,
    phase: "upcoming",
    viewerIsOrganizer: false,
    ...overrides,
  };
}

function item(value: HomeCardGame): HomeCardItem {
  return {
    key: `game:${value.id}`,
    startsAt: value.startTime,
    sport: value.sport === "football" ? "football" : "padel",
    game: value,
  };
}

const FOOTBALL_SIDE_SIZE = 7;

const footballTeams: HubGameFootball = {
  sideSize: FOOTBALL_SIDE_SIZE,
  sides: [
    {
      sideIndex: 1,
      bib: "black",
      members: [
        "Yousif Khalil",
        "Hassan Haji",
        "Ali Mansoor",
        "Salman Hamad",
        "Hamad Ali",
        "Nasser Saleh",
      ].map(player),
    },
    {
      sideIndex: 2,
      bib: "white",
      members: [
        "Ahmed Salem",
        "Osama Majid",
        "Faisal Jaber",
        "Khalid Rashid",
        "Yusuf Hasan",
        "Omar Tariq",
      ].map(player),
    },
  ],
  viewer: { sideIndex: 1, role: "outfield", position: "def" },
  score: null,
  matchId: null,
  matchStatus: null,
  needsViewerConfirmation: false,
  enteredByName: null,
};

/** Football with teams made: 7 a side, 12 of 14 in. */
export const footballUpNext = {
  sideSize: FOOTBALL_SIDE_SIZE,
  item: item(
    game({
      id: "game-karbabad-friday",
      name: "Karbabad Friday Football",
      sport: "football",
      groupId: "group-karbabad",
      rated: false,
      ratingScope: "group",
      startTime: new Date("2026-12-04T16:00:00Z"),
      windowEnd: new Date("2026-12-04T17:30:00Z"),
      venue: {
        id: "venue-galali",
        name: "Galali Soccer Complex",
        city: "Galali",
      },
      courtName: "Pitch 2",
      registeredUserCount: 12,
      playersAllowed: 14,
      football: footballTeams,
    }),
  ),
};

/** Padel: 3 of 4 in, one seat open beside Ahmed. */
export const padelUpNext = {
  sideSize: null,
  item: item(
    game({
      id: "game-tuesday-night",
      name: "Tuesday Night Padel",
      sport: "padel",
      groupId: "group-tuesday-night",
      startTime: new Date("2026-12-03T16:00:00Z"),
      windowEnd: new Date("2026-12-03T17:30:00Z"),
      venue: { id: "venue-ace", name: "Ace Padel", city: "Manama" },
      courtName: "Court 2",
      levelMinTenths: 25,
      levelMaxTenths: 35,
      registeredUserCount: 3,
      playersAllowed: 4,
      sides: [
        {
          sideIndex: 0,
          left: player("Khalid Jassim"),
          right: player("Hassan Haji"),
        },
        { sideIndex: 1, left: null, right: player("Ahmed Bucheeri") },
      ],
    }),
  ),
};

/** A lead Group, a second Group and one still Provisional. */
export const groupTiers: MyGroupTierData[] = [
  {
    groupId: "group-karbabad",
    name: "Karbabad Friday Football",
    memberCount: 22,
    band: "hamour",
    place: 3,
    points: 1318,
    provisional: false,
    gamesOfFive: 5,
  },
  {
    groupId: "group-thursday",
    name: "Thursday Football",
    memberCount: 13,
    band: "kanaad",
    place: 6,
    points: 1201,
    provisional: false,
    gamesOfFive: 5,
  },
  {
    groupId: "group-gooz",
    name: "Gooz of Arad",
    memberCount: 10,
    band: null,
    place: null,
    points: null,
    provisional: true,
    gamesOfFive: 2,
  },
];

const padelRating: RatingsLevelData = {
  face: "level",
  levelValue: 3.1,
  rating: {
    levelBand: "C2",
    provisional: false,
    ratedMatchesRemaining: 0,
    ceilingBand: "B3",
    atCeiling: false,
  },
  ratedMatchCount: 31,
  changeOverLast: {
    matches: 8,
    delta: 0.2,
    points: [2.9, 2.95, 2.9, 3, 3.05, 3, 3.05, 3.1],
  },
  lastMatch: null,
};

const footballRating: RatingsLevelData = {
  face: "ovr",
  levelValue: 4.2,
  rating: { levelBand: "C1", provisional: false, ratedMatchesRemaining: 0 },
  ratedMatchCount: 18,
  changeOverLast: null,
  lastMatch: null,
};

export const padelLevel: HomeLevel = {
  kind: "rated",
  input: {
    ...padelRating,
    sport: "padel",
    history: ["2.9", "2.95", "2.9", "3.0", "3.05", "3.0", "3.05", "3.1"],
    historySteps: ["won", "lost", "won", "won", "lost", "won", "won"],
    historyMatchCount: 7,
  },
};

/** The "Your sports" sheet of a player in three football Groups and two padel ones. */
export const sportSheet = {
  sports: ["football", "padel"],
  groupSports: ["football", "football", "football", "padel", "padel"],
  levels: { football: footballRating, padel: padelRating },
  groupTiers,
} as const;
