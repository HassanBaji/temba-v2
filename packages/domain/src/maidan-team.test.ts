import { describe, expect, it } from "vitest";

import { maidanTeamView, type MaidanTeamInput } from "./maidan-team";
import type { TeamDetailInput } from "./team-detail";
import { formatsPlayable } from "./team-roster";

const NOW = new Date("2026-12-10T09:00:00.000Z");

type Primary = NonNullable<MaidanTeamInput["primary"]>;

function member(
  id: string,
  name: string,
  flags: Partial<TeamDetailInput["members"][number]> = {},
): TeamDetailInput["members"][number] {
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

function pair(overrides: Partial<Primary> = {}): Primary {
  return {
    id: "seef",
    displayName: "Seef Duo",
    sport: "padel",
    waitingForPartner: false,
    record: { gamesPlayed: 8, wins: 6, draws: 0, losses: 2 },
    form: [],
    formGames: [
      { result: "won", playedAt: new Date("2026-11-02T17:00:00.000Z") },
      { result: "lost", playedAt: new Date("2026-11-09T17:00:00.000Z") },
      { result: "won", playedAt: new Date("2026-11-16T17:00:00.000Z") },
    ],
    rivals: [],
    closestRival: null,
    challengeGames: [],
    games: [],
    members: [
      member("hh", "Hassan Haji", { isCreator: true, isViewer: true }),
      member("kj", "Khalid Janahi"),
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
    createdAt: new Date("2026-09-03T10:00:00.000Z"),
    ...overrides,
  };
}

function squad(count: number, overrides: Partial<Primary> = {}): Primary {
  const members = Array.from({ length: count }, (_, index) =>
    member(`p${index}`, `Player ${index}`),
  );
  members[0] = member("hh", "Hassan Haji", {
    isCreator: true,
    isViewer: true,
  });
  return pair({
    id: "gooz",
    displayName: "Gooz FC",
    sport: "football",
    record: { gamesPlayed: 7, wins: 4, draws: 1, losses: 2 },
    formGames: Array.from({ length: 7 }, (_, index) => ({
      result: index % 3 === 0 ? ("lost" as const) : ("won" as const),
      playedAt: new Date(Date.UTC(2026, 10, index + 1, 17)),
    })),
    members,
    roster: {
      min: 2,
      max: 20,
      completeAt: 5,
      count,
      complete: count >= 5,
      full: count >= 20,
      formatsPlayable: formatsPlayable(count),
    },
    canInvite: true,
    ...overrides,
  });
}

function otherTeam(id: string, displayName: string, sport: string) {
  return {
    id,
    displayName,
    sport,
    incomplete: false,
    members: [{ name: "Hassan Haji" }],
    rosterCount: 6,
    record: { wins: 1, draws: 0, losses: 1 },
    groupTag: null,
  };
}

describe("maidanTeamView with a football Team", () => {
  const view = maidanTeamView(
    {
      sport: "football",
      primary: squad(14),
      others: [otherTeam("lions", "Karbabad Lions", "football")],
    },
    NOW,
    "en",
  );

  it("is titled with the Team and says who the viewer is and what it plays", () => {
    expect(view.title).toBe("Gooz FC");
    expect(view.lead).toBe("You are the captain. Plays 5, 6 and 7-a-side");
    expect(view.empty).toBeNull();
  });

  it("shows the record tiles and the newest five results, oldest first", () => {
    expect(view.team?.tiles.map((tile) => tile.key)).toEqual([
      "wins",
      "draws",
      "losses",
      "games",
    ]);
    expect(view.team?.lastFive.label).toBe("Last five");
    expect(view.team?.lastFive.slots.map((slot) => slot.variant)).toEqual([
      "won",
      "lost",
      "won",
      "won",
      "lost",
    ]);
  });

  it("offers a request first, then adding a player while the Roster has room", () => {
    expect(view.team?.buttons).toEqual([
      {
        key: "request",
        label: "Request a challenge",
        target: { kind: "request_new" },
        solid: true,
      },
      {
        key: "add_player",
        label: "Add a player",
        target: { kind: "team_invite", teamId: "gooz" },
        solid: false,
      },
    ]);
  });

  it("previews five of the Roster and opens the Team for the rest", () => {
    expect(view.team?.roster.rows).toHaveLength(5);
    expect(view.team?.roster.open).toEqual({
      label: "All 14 players",
      target: { kind: "team_home", teamId: "gooz" },
    });
  });

  it("lists the other Teams and offers another", () => {
    expect(view.others?.title).toBe("Other teams");
    expect(view.others?.rows.map((row) => [row.title, row.target])).toEqual([
      ["Karbabad Lions", { kind: "team_home", teamId: "lions" }],
    ]);
    expect(view.create).toEqual({
      label: "Create another team",
      target: { kind: "team_new" },
    });
  });
});

describe("maidanTeamView roles and Rosters", () => {
  it("does not offer a request below five players or to someone who does not act", () => {
    const short = maidanTeamView(
      { sport: "football", primary: squad(4), others: [] },
      NOW,
      "en",
    );
    expect(short.team?.buttons.map((button) => button.key)).toEqual([
      "add_player",
      "join_game",
    ]);
    expect(short.lead).toBe("You are the captain");

    const memberOnly = squad(8, {
      viewerActsForTeam: false,
      canInvite: false,
    });
    memberOnly.members[0] = member("hh", "Hassan Haji", { isViewer: true });
    const view = maidanTeamView(
      { sport: "football", primary: memberOnly, others: [] },
      NOW,
      "en",
    );
    expect(view.lead).toBe("You are on the roster. Plays 5, 6 and 7-a-side");
    expect(view.team?.buttons).toEqual([
      {
        key: "join_game",
        label: "Join a game",
        target: { kind: "play" },
        solid: true,
      },
    ]);
  });

  it("names a Group Organizer who acts for the Team without being on it", () => {
    const organized = squad(8);
    organized.members[0] = member("p0", "Player 0", { isCreator: true });
    const view = maidanTeamView(
      { sport: "football", primary: organized, others: [] },
      NOW,
      "en",
    );
    expect(view.lead).toBe("You organize this team. Plays 5, 6 and 7-a-side");
  });

  it("stops offering a player once the Roster is full", () => {
    const view = maidanTeamView(
      { sport: "football", primary: squad(20), others: [] },
      NOW,
      "en",
    );
    expect(view.team?.buttons.map((button) => button.key)).toEqual([
      "request",
      "join_game",
    ]);
  });

  it("opens the Team page by name when the preview already shows everyone", () => {
    const view = maidanTeamView(
      { sport: "football", primary: squad(5), others: [] },
      NOW,
      "en",
    );
    expect(view.team?.roster.rows).toHaveLength(5);
    expect(view.team?.roster.open.label).toBe("Open the team page");
  });
});

describe("maidanTeamView with a padel pair", () => {
  it("names the partner and pads the last five with games not played yet", () => {
    const view = maidanTeamView(
      { sport: "padel", primary: pair(), others: [] },
      NOW,
      "en",
    );
    expect(view.title).toBe("Seef Duo");
    expect(view.lead).toBe("You and Khalid Janahi");
    expect(view.team?.lastFive.slots.map((slot) => slot.variant)).toEqual([
      "won",
      "lost",
      "won",
      "not-played",
      "not-played",
    ]);
    expect(view.team?.buttons.map((button) => button.key)).toEqual([
      "request",
      "join_game",
    ]);
    expect(view.team?.roster.open.label).toBe("Open the pair page");
    expect(view.create.label).toBe("Start another pair");
  });

  it("asks for the partner first while the pair waits for one", () => {
    const waiting = pair({
      waitingForPartner: true,
      canInvite: true,
      members: [
        member("hh", "Hassan Haji", { isCreator: true, isViewer: true }),
      ],
      roster: {
        min: 2,
        max: 2,
        completeAt: 2,
        count: 1,
        complete: false,
        full: false,
        formatsPlayable: [],
      },
    });
    const view = maidanTeamView(
      { sport: "padel", primary: waiting, others: [] },
      NOW,
      "en",
    );
    expect(view.lead).toBe("Waiting for your partner");
    expect(view.team?.buttons).toEqual([
      {
        key: "invite_partner",
        label: "Invite your partner",
        target: { kind: "team_invite", teamId: "seef" },
        solid: true,
      },
      {
        key: "join_game",
        label: "Join a game",
        target: { kind: "play" },
        solid: false,
      },
    ]);
  });

  it("isolates the partner's name in Arabic", () => {
    const view = maidanTeamView(
      { sport: "padel", primary: pair(), others: [] },
      NOW,
      "ar",
    );
    expect(view.lead).toContain("Khalid Janahi");
    expect(view.lead).not.toBe("You and Khalid Janahi");
  });
});

describe("maidanTeamView with no Team", () => {
  it("says so per sport and offers the first one", () => {
    const football = maidanTeamView(
      { sport: "football", primary: null, others: [] },
      NOW,
      "en",
    );
    expect(football.title).toBe("My team");
    expect(football.team).toBeNull();
    expect(football.others).toBeNull();
    expect(football.empty?.title).toBe("No team yet");
    expect(football.create.label).toBe("Create a team");

    const padel = maidanTeamView(
      { sport: "padel", primary: null, others: [] },
      NOW,
      "en",
    );
    expect(padel.title).toBe("My pair");
    expect(padel.empty?.title).toBe("No pair yet");
    expect(padel.create.label).toBe("Create a pair");
  });
});
