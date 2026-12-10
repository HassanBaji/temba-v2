import { describe, expect, it } from "vitest";

import { maidanHubView, type MaidanHubInput } from "./maidan";

const NOW = new Date("2026-12-10T09:00:00.000Z");

type HubOverrides = {
  [Key in keyof MaidanHubInput]?: MaidanHubInput[Key] extends object | null
    ? Partial<NonNullable<MaidanHubInput[Key]>> | null
    : MaidanHubInput[Key];
};

const GOOZ = {
  id: "gooz",
  displayName: "Gooz FC",
  rosterCount: 14,
  rosterMax: 20,
  otherMemberNames: ["Yousif Kadhem", "Ali Mansoor"],
  viewerActs: true,
};

const SEEF = {
  id: "seef",
  displayName: "Seef Duo",
  rosterCount: 2,
  rosterMax: 2,
  otherMemberNames: ["Khalid Janahi"],
  viewerActs: true,
};

function footballHub(overrides: HubOverrides = {}): MaidanHubInput {
  const base: MaidanHubInput = {
    sport: "football",
    team: {
      count: 1,
      primary: GOOZ,
      actingCount: 1,
      askingCount: 1,
      pendingInvites: 0,
    },
    play: {
      versusOpen: 5,
      rushOpen: 3,
      nextRush: {
        gameId: "rush-1",
        startsAt: new Date("2026-12-11T16:30:00.000Z"),
        seatsLeft: 4,
      },
    },
    requests: {
      live: 2,
      needsAnswer: 1,
      suggestion: {
        requestId: "request-1",
        startsAt: new Date("2026-12-12T16:00:00.000Z"),
        venueName: "Galali Soccer Complex",
        teamName: "Gooz FC",
      },
    },
    operator: null,
  };
  return {
    sport: overrides.sport ?? base.sport,
    team: { ...base.team, ...overrides.team },
    play: { ...base.play, ...overrides.play },
    requests: { ...base.requests, ...overrides.requests },
    operator:
      overrides.operator === undefined
        ? base.operator
        : overrides.operator
          ? { waiting: 0, ...overrides.operator }
          : null,
  };
}

function padelHub(overrides: HubOverrides = {}): MaidanHubInput {
  return footballHub({
    sport: "padel",
    ...overrides,
    team: { primary: SEEF, ...overrides.team },
    play: {
      versusOpen: 4,
      rushOpen: 2,
      nextRush: {
        gameId: "rush-2",
        startsAt: new Date("2026-12-12T15:00:00.000Z"),
        seatsLeft: 1,
      },
      ...overrides.play,
    },
  });
}

const NO_TEAM = { count: 0, primary: null, actingCount: 0, askingCount: 0 };
const NO_REQUESTS = { live: 0, needsAnswer: 0, suggestion: null };

function keys(view: ReturnType<typeof maidanHubView>) {
  return {
    sections: view.sections.map((section) => section.key),
    actions: view.actions.map((action) => action.key),
  };
}

describe("maidanHubView for a football captain", () => {
  const view = maidanHubView(footballHub(), NOW, "en");

  it("leads with the suggestion to answer", () => {
    expect(view.needsYou).toEqual({
      key: "suggestion",
      title: "Temba suggested a new time",
      line: "Sat 12 Dec, 7:00 PM, for your request",
      actionLabel: "Answer",
      target: { kind: "requests" },
      accessibilityLabel:
        "Temba suggested a new time, Sat 12 Dec, 7:00 PM, for your request",
    });
  });

  it("lays out My team, Play and Requests", () => {
    expect(view.sections).toEqual([
      {
        key: "team",
        title: "My team",
        lines: ["Gooz FC", "Squad of 14"],
        target: { kind: "team" },
        pictureLabel: "A team",
        accessibilityLabel: "My team, Gooz FC, Squad of 14",
      },
      {
        key: "play",
        title: "Play",
        lines: ["2 game modes", "8 games open"],
        target: { kind: "play" },
        pictureLabel: "Two teams on a pitch",
        accessibilityLabel: "Play, 2 game modes, 8 games open",
      },
      {
        key: "requests",
        title: "Requests",
        lines: ["2 open", "1 needs your answer"],
        target: { kind: "requests" },
        pictureLabel: "A date and a place",
        accessibilityLabel: "Requests, 2 open, 1 needs your answer",
      },
    ]);
  });

  it("lists the actions that apply, each in its section's colour", () => {
    expect(view.actions).toEqual([
      {
        key: "join",
        title: "Join a game",
        line: "8 open across Versus and Rush",
        section: "play",
        target: { kind: "play" },
        accessibilityLabel: "Join a game, 8 open across Versus and Rush",
      },
      {
        key: "rush",
        title: "Take a seat in Rush",
        line: "Fri 11 Dec, 7:30 PM, 4 seats left",
        section: "play",
        target: { kind: "game", gameId: "rush-1" },
        accessibilityLabel:
          "Take a seat in Rush, Fri 11 Dec, 7:30 PM, 4 seats left",
      },
      {
        key: "request",
        title: "Request a challenge",
        line: "Pick a time and a place, Temba books it",
        section: "requests",
        target: { kind: "request_new" },
        accessibilityLabel:
          "Request a challenge, Pick a time and a place, Temba books it",
      },
      {
        key: "add_player",
        title: "Add a player",
        line: "Gooz FC has 14 of 20",
        section: "team",
        target: { kind: "team_invite", teamId: "gooz" },
        accessibilityLabel: "Add a player, Gooz FC has 14 of 20",
      },
    ]);
  });
});

describe("maidanHubView needs you", () => {
  it("names the Team when the viewer acts for more than one", () => {
    const view = maidanHubView(
      footballHub({ team: { count: 2, actingCount: 2, askingCount: 2 } }),
      NOW,
      "en",
    );
    expect(view.needsYou?.line).toBe("Sat 12 Dec, 7:00 PM, for Gooz FC");
  });

  it("tells an Operator what waits for Temba", () => {
    const view = maidanHubView(
      footballHub({ requests: NO_REQUESTS, operator: { waiting: 3 } }),
      NOW,
      "en",
    );
    expect(view.needsYou).toEqual({
      key: "operator",
      title: "3 requests are waiting for Temba",
      line: "Agree, suggest another time, or post",
      actionLabel: "Open",
      target: { kind: "operator_queue" },
      accessibilityLabel:
        "3 requests are waiting for Temba, Agree, suggest another time, or post",
    });
    expect(
      maidanHubView(
        footballHub({ requests: NO_REQUESTS, operator: { waiting: 1 } }),
        NOW,
        "en",
      ).needsYou?.title,
    ).toBe("1 request is waiting for Temba");
  });

  it("puts an Operator's own suggestion before the queue", () => {
    const view = maidanHubView(
      footballHub({ operator: { waiting: 3 } }),
      NOW,
      "en",
    );
    expect(view.needsYou?.key).toBe("suggestion");
  });

  it("is empty with nothing to answer and nothing waiting", () => {
    expect(
      maidanHubView(footballHub({ requests: NO_REQUESTS }), NOW, "en").needsYou,
    ).toBeNull();
    expect(
      maidanHubView(
        footballHub({ requests: NO_REQUESTS, operator: { waiting: 0 } }),
        NOW,
        "en",
      ).needsYou,
    ).toBeNull();
  });

  it("drops a suggestion whose start is within the hour", () => {
    const view = maidanHubView(
      footballHub(),
      new Date("2026-12-12T15:00:00.000Z"),
      "en",
    );
    expect(view.needsYou).toBeNull();
  });
});

describe("maidanHubView sections", () => {
  it("shows no Requests to a member who acts for no Team", () => {
    const view = maidanHubView(
      footballHub({
        team: {
          primary: { ...GOOZ, viewerActs: false },
          actingCount: 0,
          askingCount: 0,
        },
        requests: NO_REQUESTS,
      }),
      NOW,
      "en",
    );
    expect(keys(view)).toEqual({
      sections: ["team", "play"],
      actions: ["join", "rush"],
    });
  });

  it("reads zero as words", () => {
    const view = maidanHubView(
      footballHub({
        play: { versusOpen: 0, rushOpen: 0, nextRush: null },
        requests: NO_REQUESTS,
      }),
      NOW,
      "en",
    );
    expect(view.sections.map((section) => section.lines)).toEqual([
      ["Gooz FC", "Squad of 14"],
      ["2 game modes", "Nothing open yet"],
      ["Nothing open", "Ask for a time and a place"],
    ]);
    expect(view.actions[0]).toMatchObject({
      key: "join",
      line: "Nothing open right now",
      target: { kind: "play" },
    });
  });

  it("counts one open game and several requests to answer", () => {
    const view = maidanHubView(
      footballHub({
        play: { versusOpen: 1, rushOpen: 0, nextRush: null },
        requests: { live: 3, needsAnswer: 2 },
      }),
      NOW,
      "en",
    );
    expect(view.sections[1]?.lines).toEqual(["2 game modes", "1 game open"]);
    expect(view.sections[2]?.lines).toEqual(["3 open", "2 need your answer"]);
  });
});

describe("maidanHubView for a player with no Team", () => {
  it("offers Create a team first and keeps Rush open", () => {
    const view = maidanHubView(
      footballHub({ team: NO_TEAM, requests: NO_REQUESTS }),
      NOW,
      "en",
    );
    expect(view.needsYou).toBeNull();
    expect(view.sections.map((section) => section.lines)).toEqual([
      ["No team yet", "Create or join one"],
      ["2 game modes", "Rush is open to you"],
    ]);
    expect(view.actions.map((action) => [action.title, action.line])).toEqual([
      ["Create a team", "Name it and add players by phone"],
      ["Join a game", "3 games open"],
      ["Take a seat in Rush", "Fri 11 Dec, 7:30 PM, 4 seats left"],
    ]);
    expect(view.actions[0]).toMatchObject({
      key: "create_team",
      section: "team",
      target: { kind: "team_new" },
    });
  });

  it("tells an invited player that an invite waits", () => {
    const view = maidanHubView(
      footballHub({
        team: { ...NO_TEAM, pendingInvites: 2 },
        requests: NO_REQUESTS,
      }),
      NOW,
      "en",
    );
    expect(view.sections[0]?.lines).toEqual([
      "No team yet",
      "2 invites to answer",
    ]);
  });

  it("does not offer asking to a Team that is short of players", () => {
    for (const [hub, line] of [
      [footballHub, "Add players to ask"],
      [padelHub, "Add your partner to ask"],
    ] as const) {
      const view = maidanHubView(
        hub({ team: { askingCount: 0 }, requests: NO_REQUESTS }),
        NOW,
        "en",
      );
      expect(view.sections.at(-1)?.lines).toEqual(["Nothing open", line]);
      expect(view.actions.map((action) => action.key)).not.toContain("request");
    }
  });

  it("says pair on padel", () => {
    const view = maidanHubView(
      padelHub({ team: NO_TEAM, requests: NO_REQUESTS }),
      NOW,
      "en",
    );
    expect(view.sections[0]).toMatchObject({
      title: "My pair",
      lines: ["No pair yet", "Create or join one"],
      pictureLabel: "A pair",
    });
    expect(view.actions[0]).toMatchObject({
      title: "Create a pair",
      line: "Name it and add your partner by phone",
    });
  });
});

describe("maidanHubView for a padel pair", () => {
  it("names the partner and offers another pair", () => {
    const view = maidanHubView(padelHub(), NOW, "en");
    expect(view.sections[0]).toMatchObject({
      title: "My pair",
      lines: ["Seef Duo", "With Khalid Janahi"],
      pictureLabel: "A pair",
    });
    expect(view.sections[1]).toMatchObject({
      lines: ["2 game modes", "6 games open"],
      pictureLabel: "Two pairs on a padel court",
    });
    expect(view.actions.map((action) => [action.title, action.line])).toEqual([
      ["Join a game", "6 open across Versus and Rush"],
      ["Take a seat in Rush", "Sat 12 Dec, 6:00 PM, 1 seat left"],
      ["Request a challenge", "Pick a time and a place, Temba books it"],
      ["Start another pair", "Play with a different partner"],
    ]);
    expect(view.actions[3]).toMatchObject({
      key: "another_pair",
      section: "team",
      target: { kind: "team_new" },
    });
  });

  it("says a pair is waiting for its partner", () => {
    const view = maidanHubView(
      padelHub({
        team: { primary: { ...SEEF, rosterCount: 1, otherMemberNames: [] } },
      }),
      NOW,
      "en",
    );
    expect(view.sections[0]?.lines).toEqual([
      "Seef Duo",
      "Waiting for your partner",
    ]);
  });
});

describe("maidanHubView actions", () => {
  it("leaves Add a player out of a full Roster and of a Team the viewer does not act for", () => {
    const full = maidanHubView(
      footballHub({ team: { primary: { ...GOOZ, rosterCount: 20 } } }),
      NOW,
      "en",
    );
    expect(keys(full).actions).toEqual(["join", "rush", "request"]);

    const other = maidanHubView(
      footballHub({
        team: { count: 2, primary: { ...GOOZ, viewerActs: false } },
      }),
      NOW,
      "en",
    );
    expect(keys(other).actions).toEqual(["join", "rush", "request"]);
  });

  it("reads a Rush game with no cap as its time alone, and a full one as full", () => {
    const open = maidanHubView(
      footballHub({
        play: {
          nextRush: {
            gameId: "rush-1",
            startsAt: "2026-12-11T16:30:00.000Z",
            seatsLeft: null,
          },
        },
      }),
      NOW,
      "en",
    );
    expect(open.actions[1]?.line).toBe("Fri 11 Dec, 7:30 PM");

    const full = maidanHubView(
      footballHub({
        play: {
          nextRush: {
            gameId: "rush-1",
            startsAt: "2026-12-11T16:30:00.000Z",
            seatsLeft: 0,
          },
        },
      }),
      NOW,
      "en",
    );
    expect(full.actions[1]?.line).toBe("Fri 11 Dec, 7:30 PM, full");
  });

  it("drops a Rush game that has started", () => {
    const view = maidanHubView(
      footballHub(),
      new Date("2026-12-11T16:30:00.000Z"),
      "en",
    );
    expect(keys(view).actions).toEqual(["join", "request", "add_player"]);
  });
});

describe("maidanHubView in Arabic", () => {
  it("reads the hub in Arabic", () => {
    const view = maidanHubView(footballHub(), NOW, "ar");
    expect(view.needsYou?.title).toBe("اقترحت تمبا وقتًا جديدًا");
    expect(view.sections.map((section) => section.title)).toEqual([
      "فريقي",
      "اللعب",
      "الطلبات",
    ]);
    expect(view.actions.map((action) => action.title)).toEqual([
      "انضم إلى مباراة",
      "خذ مقعدًا في راش",
      "اطلب تحديًا",
      "أضف لاعبًا",
    ]);
    expect(maidanHubView(padelHub(), NOW, "ar").sections[0]?.title).toBe(
      "ثنائيّي",
    );
  });
});
