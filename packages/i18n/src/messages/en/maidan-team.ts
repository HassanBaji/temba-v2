import { plural } from "../../plural";

/** Maidan › My team: the page's own lines around the Team it shows. */
export const maidanTeam = {
  title: { football: "My team", padel: "My pair" },
  lead: {
    captain: "You are the captain",
    organizer: "You organize this team",
    member: "You are on the roster",
    pair: (partner: string) => `You and ${partner}`,
    waiting: "Waiting for your partner",
  },
  lastFive: "Last five",
  buttons: {
    request: "Request a challenge",
    addPlayer: "Add a player",
    invitePartner: "Invite your partner",
    joinGame: "Join a game",
  },
  roster: {
    all: (n: number) =>
      plural("en", n, { one: "The 1 player", other: "All {n} players" }),
    open: { football: "Open the team page", padel: "Open the pair page" },
  },
  others: { football: "Other teams", padel: "Other pairs" },
  invites: "Invites",
  create: {
    football: "Create a team",
    padel: "Create a pair",
    another: { football: "Create another team", padel: "Start another pair" },
  },
  empty: {
    football: {
      title: "No team yet",
      line: "Create one, or ask a captain to add you. Invites show up here.",
    },
    padel: {
      title: "No pair yet",
      line: "Create one and add your partner. Invites show up here.",
    },
  },
};
