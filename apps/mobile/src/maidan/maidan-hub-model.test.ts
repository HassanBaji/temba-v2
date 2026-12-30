import { maidanHubView, type MaidanHubInput } from "@repo/domain/maidan";
import { describe, expect, it } from "vitest";

import { hubInThisApp, sectionRows } from "./maidan-hub-model";

const NOW = new Date("2026-12-10T09:00:00.000Z");
const LATER = new Date("2026-12-12T16:00:00.000Z");

function hub(overrides: Partial<MaidanHubInput> = {}): MaidanHubInput {
  return {
    sport: "football",
    team: {
      count: 1,
      primary: {
        id: "t1",
        displayName: "Gooz FC",
        rosterCount: 14,
        rosterMax: 20,
        otherMemberNames: [],
        viewerActs: true,
      },
      actingCount: 1,
      askingCount: 1,
      pendingInvites: 0,
    },
    play: { versusOpen: 5, rushOpen: 3, nextRush: null },
    requests: { live: 2, needsAnswer: 0, suggestion: null },
    operator: null,
    ...overrides,
  };
}

const SUGGESTION = {
  requestId: "r1",
  startsAt: LATER,
  venueName: "Arad Fort",
  teamName: "Gooz FC",
};

describe("sectionRows", () => {
  it("sets two cards as one row", () => {
    expect(sectionRows(["team", "play"])).toEqual([["team", "play"]]);
  });

  it("gives the third card a row of its own", () => {
    expect(sectionRows(["team", "play", "requests"])).toEqual([
      ["team", "play"],
      ["requests"],
    ]);
  });

  it("pairs every card of an even count", () => {
    expect(sectionRows([1, 2, 3, 4])).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("has no row to draw with no card", () => {
    expect(sectionRows([])).toEqual([]);
  });
});

describe("hubInThisApp", () => {
  it("keeps the hub of a player whose every target has a screen", () => {
    const view = maidanHubView(
      hub({ requests: { live: 2, needsAnswer: 1, suggestion: SUGGESTION } }),
      NOW,
      "en",
    );
    expect(view.needsYou?.key).toBe("suggestion");
    expect(hubInThisApp(view)).toEqual(view);
  });

  it("leaves out the Operator's row: its queue is on the web", () => {
    const view = maidanHubView(hub({ operator: { waiting: 3 } }), NOW, "en");
    expect(view.needsYou?.key).toBe("operator");
    const shown = hubInThisApp(view);
    expect(shown.needsYou).toBeNull();
    expect(shown.sections).toEqual(view.sections);
    expect(shown.actions).toEqual(view.actions);
  });

  it("keeps an Operator's own suggestion to answer", () => {
    const view = maidanHubView(
      hub({
        requests: { live: 1, needsAnswer: 1, suggestion: SUGGESTION },
        operator: { waiting: 3 },
      }),
      NOW,
      "en",
    );
    expect(hubInThisApp(view).needsYou?.key).toBe("suggestion");
  });

  it("drops an action or a section that has no screen here", () => {
    const view = maidanHubView(hub(), NOW, "en");
    const [team, ...sections] = view.sections;
    const [join, ...actions] = view.actions;
    if (!team || !join) {
      throw new Error("The hub should have sections and actions.");
    }
    const shown = hubInThisApp({
      needsYou: null,
      sections: [{ ...team, target: { kind: "operator_queue" } }, ...sections],
      actions: [{ ...join, target: { kind: "operator_queue" } }, ...actions],
    });
    expect(shown.sections).toEqual(sections);
    expect(shown.actions).toEqual(actions);
  });
});
