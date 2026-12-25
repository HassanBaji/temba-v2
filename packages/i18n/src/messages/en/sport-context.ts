import { plural } from "../../plural";

/**
 * The Sport context (ADR-0124): the switch in the headers, the "Your sports" sheet,
 * the switch toast and the sport-named lines of Games, Groups, Challenges and
 * Profile.
 */
export const sportContext = {
  switched: (sport: string) => `Switched to ${sport}`,
  header: {
    switchSport: (sport: string) => `${sport}. Switch sport`,
  },
  sheet: {
    title: "Your sports",
    lead: "Home, Games, Groups and Maidan follow the one you pick.",
    footer:
      "Your profile, marks, notifications and payments are the same in both.",
    groups: (n: number) =>
      n === 0
        ? "No groups yet"
        : plural("en", n, { one: "1 group", other: "{n} groups" }),
    groupTier: "group tier",
    ovr: "OVR",
    level: (level: string) => `level ${level}`,
    active: "Active",
    rowSpoken: (parts: string[]) => parts.join(", "),
  },
  allGames: {
    football: "All football games",
    padel: "All padel games",
  },
  noGamesComingUp: {
    football: "No football games coming up.",
    padel: "No padel games coming up.",
  },
  noGamesPlayed: {
    football: "No football games played yet.",
    padel: "No padel games played yet.",
  },
  noGroups: {
    football: "You’re in no football group yet.",
    padel: "You’re in no padel group yet.",
  },
  noPublicGroups: {
    football: "No public football groups to join right now.",
    padel: "No public padel groups to join right now.",
  },
  noChallenges: {
    football: "No open football challenges right now.",
    padel: "No open padel challenges right now.",
  },
  noTeams: {
    football: "You’re in no football team yet.",
    padel: "You’re in no padel team yet.",
  },
  otherSportMayHave: {
    football: "Padel may still have some. Switch sport at the top.",
    padel: "Football may still have some. Switch sport at the top.",
  },
  hubs: {
    noPublicGames: {
      football: "No public football games right now.",
      padel: "No public padel games right now.",
    },
    noChallengesOfYours: {
      football: "No football challenges of yours yet.",
      padel: "No padel challenges of yours yet.",
    },
    filteredChallengesCopy: "Try another level, area or day.",
  },
  groupTier: {
    title: "Group tier",
    points: "Points",
    tier: "Tier",
    gamesOfFive: (played: number, total: number) =>
      `${played} of ${total} games`,
    spoken: (group: string, points: string, tier: string) =>
      `${group}, ${points} points, ${tier}`,
  },
  who: {
    pitch: "The pitch",
    court: "The court",
    openSeat: "Open",
    net: "Net",
  },
  home: {
    teamFilled: (filled: number, size: number) => `${filled} of ${size}`,
    teamPlayers: (n: number) =>
      plural("en", n, { one: "1 player", other: "{n} players" }),
  },
  webHome: {
    previewTitle: "Sport context",
  },
  notificationSport: (sport: string) => `${sport} notification`,
};
