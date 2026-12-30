import type { ChallengeTeamInviteInput } from "@repo/domain/challenges-tab";
import type { MaidanHubInput } from "@repo/domain/maidan";
import type { MaidanTeamInput } from "@repo/domain/maidan-team";
import { formatsPlayable } from "@repo/domain/team-roster";

/** A Thursday morning in Bahrain: every date in these previews is read from it. */
export const MAIDAN_PREVIEW_NOW = new Date("2026-12-10T06:00:00.000Z");

type PrimaryTeam = NonNullable<MaidanTeamInput["primary"]>;
type Member = PrimaryTeam["members"][number];

function member(id: string, name: string, flags: Partial<Member> = {}): Member {
  return {
    id,
    userId: `user-${id}`,
    name,
    image: null,
    isCreator: false,
    isViewer: false,
    level: null,
    levelBand: null,
    preferredPosition: null,
    footballRole: null,
    footballPosition: null,
    ...flags,
  };
}

const SQUAD_NAMES = [
  "Mohamed Isa",
  "Jassim Rashed",
  "Sayed Mahdi",
  "Abdulla Fardan",
  "Omar Aziz",
  "Faisal Buali",
  "Mahmood Jaffar",
  "Ebrahim Saleh",
  "Talal Yusuf",
];

const squadMembers: Member[] = [
  member("hh", "Hassan Haji", {
    isCreator: true,
    isViewer: true,
    footballRole: "outfield",
    footballPosition: "def",
    ovr: 74,
  }),
  member("yk", "Yousif Kadhem", { footballRole: "keeper", ovr: 71 }),
  member("am", "Ali Mansoor", {
    footballRole: "outfield",
    footballPosition: "def",
    ovr: 69,
  }),
  member("ha", "Hussain Abbas", {
    footballRole: "outfield",
    footballPosition: "mid",
    ovr: 76,
  }),
  member("ns", "Noor Salman", {
    footballRole: "outfield",
    footballPosition: "fwd",
    ovr: 78,
  }),
  ...SQUAD_NAMES.map((name, index) =>
    member(`p${index}`, name, {
      footballRole: "outfield",
      footballPosition: index % 2 === 0 ? "mid" : "fwd",
      ovr: 62 + index,
    }),
  ),
];

/** Design 3a: the captain's football Team, 14 of 20 on the Roster. */
export const footballTeam: PrimaryTeam = {
  id: "gooz",
  displayName: "Gooz FC",
  sport: "football",
  waitingForPartner: false,
  record: { gamesPlayed: 7, wins: 4, draws: 1, losses: 2 },
  form: [],
  formGames: [
    { result: "lost", playedAt: new Date("2026-10-22T17:00:00.000Z") },
    { result: "won", playedAt: new Date("2026-10-29T17:00:00.000Z") },
    { result: "won", playedAt: new Date("2026-11-05T17:00:00.000Z") },
    { result: "draw", playedAt: new Date("2026-11-12T17:00:00.000Z") },
    { result: "lost", playedAt: new Date("2026-11-19T17:00:00.000Z") },
    { result: "won", playedAt: new Date("2026-11-26T17:00:00.000Z") },
    { result: "won", playedAt: new Date("2026-12-03T17:00:00.000Z") },
  ],
  rivals: [],
  closestRival: null,
  challengeGames: [],
  games: [],
  members: squadMembers,
  roster: {
    min: 2,
    max: 20,
    completeAt: 5,
    count: squadMembers.length,
    complete: true,
    full: false,
    formatsPlayable: formatsPlayable(squadMembers.length),
  },
  groupTag: null,
  canClearGroupTag: false,
  groupTagOptions: [],
  canInvite: true,
  canDissolve: true,
  viewerCanLeave: false,
  viewerActsForTeam: true,
  createdAt: new Date("2026-09-03T10:00:00.000Z"),
};

/** Design 7c: a padel pair, both players on it. */
export const padelPair: PrimaryTeam = {
  id: "seef",
  displayName: "Seef Duo",
  sport: "padel",
  waitingForPartner: false,
  record: { gamesPlayed: 8, wins: 6, draws: 0, losses: 2 },
  form: [],
  formGames: [
    { result: "won", playedAt: new Date("2026-10-30T17:00:00.000Z") },
    { result: "lost", playedAt: new Date("2026-11-06T17:00:00.000Z") },
    { result: "won", playedAt: new Date("2026-11-13T17:00:00.000Z") },
    { result: "won", playedAt: new Date("2026-11-20T17:00:00.000Z") },
    { result: "won", playedAt: new Date("2026-11-27T17:00:00.000Z") },
  ],
  rivals: [],
  closestRival: null,
  challengeGames: [],
  games: [],
  members: [
    member("hh", "Hassan Haji", {
      isCreator: true,
      isViewer: true,
      preferredPosition: "right",
      level: "3.4",
      levelBand: "C2",
    }),
    member("kj", "Khalid Janahi", {
      preferredPosition: "left",
      level: "3.8",
      levelBand: "C1",
    }),
  ],
  roster: {
    min: 2,
    max: 2,
    completeAt: 2,
    count: 2,
    complete: true,
    full: true,
    formatsPlayable: [],
  },
  groupTag: null,
  canClearGroupTag: false,
  groupTagOptions: [],
  canInvite: false,
  canDissolve: true,
  viewerCanLeave: false,
  viewerActsForTeam: true,
  createdAt: new Date("2026-08-14T10:00:00.000Z"),
};

export const otherFootballTeams: MaidanTeamInput["others"] = [
  {
    id: "lions",
    displayName: "Karbabad Lions",
    sport: "football",
    incomplete: false,
    members: [{ name: "Hassan Haji" }],
    rosterCount: 6,
    record: { wins: 1, draws: 0, losses: 1 },
    groupTag: null,
  },
];

export const otherPadelPairs: MaidanTeamInput["others"] = [
  {
    id: "kings",
    displayName: "Court Kings",
    sport: "padel",
    incomplete: false,
    members: [{ name: "Hassan Haji" }, { name: "Ahmed Buhazza" }],
    rosterCount: 2,
    record: { wins: 3, draws: 0, losses: 4 },
    groupTag: null,
  },
];

/** A Team the viewer was added to and has not joined yet. */
export const footballInvites: ChallengeTeamInviteInput[] = [
  {
    id: "invite-hidd",
    displayName: "Hidd United",
    sport: "football",
    rosterCount: 4,
    invitedBy: { name: "Noor Salman" },
  },
];

const NO_REQUESTS: MaidanHubInput["requests"] = {
  live: 0,
  needsAnswer: 0,
  suggestion: null,
};

/** Design 2a and 2b: a football captain, with a time Temba suggested still to answer. */
export const footballHub: MaidanHubInput = {
  sport: "football",
  team: {
    count: 2,
    primary: {
      id: footballTeam.id,
      displayName: "Gooz FC",
      rosterCount: 14,
      rosterMax: 20,
      otherMemberNames: squadMembers.slice(1).map((one) => one.name ?? ""),
      viewerActs: true,
    },
    actingCount: 1,
    askingCount: 1,
    pendingInvites: 1,
  },
  play: {
    versusOpen: 5,
    rushOpen: 3,
    nextRush: {
      gameId: "rush-friday",
      startsAt: new Date("2026-12-11T16:30:00.000Z"),
      seatsLeft: 4,
    },
  },
  requests: {
    live: 2,
    needsAnswer: 1,
    suggestion: {
      requestId: "request-saturday",
      startsAt: new Date("2026-12-12T16:00:00.000Z"),
      venueName: "Galali Soccer Complex",
      teamName: "Gooz FC",
    },
  },
  operator: null,
};

/** Design 7a: a padel player with a pair and one request with Temba. */
export const padelHub: MaidanHubInput = {
  sport: "padel",
  team: {
    count: 2,
    primary: {
      id: padelPair.id,
      displayName: "Seef Duo",
      rosterCount: 2,
      rosterMax: 2,
      otherMemberNames: ["Khalid Janahi"],
      viewerActs: true,
    },
    actingCount: 2,
    askingCount: 2,
    pendingInvites: 0,
  },
  play: {
    versusOpen: 4,
    rushOpen: 2,
    nextRush: {
      gameId: "rush-saturday",
      startsAt: new Date("2026-12-12T15:00:00.000Z"),
      seatsLeft: 1,
    },
  },
  requests: { live: 1, needsAnswer: 0, suggestion: null },
  operator: null,
};

/** Design 2d: a player with no Team of the sport. */
export const noTeamHub: MaidanHubInput = {
  sport: "football",
  team: {
    count: 0,
    primary: null,
    actingCount: 0,
    askingCount: 0,
    pendingInvites: 0,
  },
  play: footballHub.play,
  requests: NO_REQUESTS,
  operator: null,
};

/** An Operator with no Team of their own, and requests waiting for Temba. */
export const operatorHub: MaidanHubInput = {
  ...noTeamHub,
  operator: { waiting: 3 },
};
