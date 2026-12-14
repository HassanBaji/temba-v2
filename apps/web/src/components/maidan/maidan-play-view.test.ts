import type { MaidanHubInput } from "@repo/domain/maidan";
import { maidanModesView, maidanPlayActions } from "@repo/domain/maidan-play";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { MaidanPlayView } from "./maidan-play-view";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/maidan/play",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

const VERSUS = "/dashboard/maidan/play/versus";
const RUSH = "/dashboard/maidan/play/rush";

type Standing = { teams: number; acts: number; versus: number; rush: number };

function hub({ teams, acts, versus, rush }: Standing): MaidanHubInput {
  return {
    sport: "football",
    team: {
      count: teams,
      primary:
        teams > 0
          ? {
              id: "gooz",
              displayName: "Gooz FC",
              rosterCount: 14,
              rosterMax: 20,
              otherMemberNames: ["Yousif Kadhem"],
              viewerActs: acts > 0,
            }
          : null,
      actingCount: acts,
      askingCount: acts,
      pendingInvites: 0,
    },
    play: { versusOpen: versus, rushOpen: rush, nextRush: null },
    requests: { live: 0, needsAnswer: 0, suggestion: null },
    operator: null,
  };
}

function render(standing: Standing) {
  const input = hub(standing);
  return renderToStaticMarkup(
    createElement(MaidanPlayView, {
      actions: maidanPlayActions(input, "en"),
      modes: maidanModesView(input, "en"),
      sport: input.sport,
    }),
  );
}

/** The buttons under the lead, as their opening tags and labels. */
function buttons(html: string) {
  const row = /<div data-slot="maidan-buttons".*?<\/div>/.exec(html)?.[0] ?? "";
  return [...row.matchAll(/(<a [^>]*>)([^<]*)<\/a>/g)].map((match) => ({
    tag: match[1] ?? "",
    label: match[2],
  }));
}

function joinHref(standing: Standing) {
  const [join] = buttons(render(standing));
  expect(join?.label).toBe("Join a game");
  return /href="([^"]*)"/.exec(join?.tag ?? "")?.[1];
}

describe("MaidanPlayView: where Join a game opens", () => {
  it("opens Rush for a player with no Team, whatever Versus has", () => {
    expect(joinHref({ teams: 0, acts: 0, versus: 5, rush: 0 })).toBe(RUSH);
    expect(joinHref({ teams: 0, acts: 0, versus: 0, rush: 3 })).toBe(RUSH);
  });

  it("opens Versus for a player with a Team when Versus has a Challenge open", () => {
    expect(joinHref({ teams: 1, acts: 1, versus: 2, rush: 3 })).toBe(VERSUS);
  });

  it("opens Rush when only Rush has something open", () => {
    expect(joinHref({ teams: 1, acts: 1, versus: 0, rush: 3 })).toBe(RUSH);
  });

  it("opens Versus when nothing is open anywhere", () => {
    expect(joinHref({ teams: 1, acts: 0, versus: 0, rush: 0 })).toBe(VERSUS);
  });
});

describe("MaidanPlayView", () => {
  it("draws Join a game alone, solid and across the row, for someone who acts for no Team", () => {
    const row = buttons(render({ teams: 1, acts: 0, versus: 2, rush: 1 }));
    expect(row.map((button) => button.label)).toEqual(["Join a game"]);
    expect(row[0]?.tag).toContain('data-variant="default"');
    expect(row[0]?.tag).toContain("flex-1");
  });

  it("adds Request a challenge in outline, each taking half, for someone who acts for a Team", () => {
    const row = buttons(render({ teams: 1, acts: 1, versus: 2, rush: 1 }));
    expect(row.map((button) => button.label)).toEqual([
      "Join a game",
      "Request a challenge",
    ]);
    expect(
      row.map((button) => /data-variant="([a-z]+)"/.exec(button.tag)?.[1]),
    ).toEqual(["default", "outline"]);
    expect(row[1]?.tag).toContain('href="/dashboard/maidan/requests/new"');
    for (const button of row) {
      expect(button.tag).toContain("flex-1");
    }
    expect(row[1]?.tag).not.toContain("shadow-xs");
  });

  it("lists Versus then Rush, each a link to its own page with its square picture", () => {
    const html = render({ teams: 1, acts: 1, versus: 2, rush: 1 });
    const list =
      /<section[^>]*data-slot="maidan-modes".*?<\/section>/.exec(html)?.[0] ??
      "";
    const rows = list.match(/<a [^>]*>/g) ?? [];
    expect(rows.map((row) => /href="([^"]*)"/.exec(row)?.[1])).toEqual([
      VERSUS,
      RUSH,
    ]);
    expect(rows[0]).toContain(
      'aria-label="Versus, Team against team, 2 challenges open"',
    );
    expect(rows[1]).toContain(
      'aria-label="Rush, Join on your own, 1 game open"',
    );
    expect(list.match(/<svg data-slot="mode-picture"[^>]*>/g)).toHaveLength(2);
    for (const picture of list.match(/<svg data-slot="mode-picture"[^>]*>/g) ??
      []) {
      expect(picture).toContain("size-[68px]");
      expect(picture).toContain("rounded-[11px]");
      expect(picture).toContain('aria-hidden="true"');
    }
    expect(list).toMatch(/<h2[^>]*>Modes<\/h2><p [^>]*>2<\/p>/);
  });

  it("is the Play section page: its title as the h1 and the way back to the hub", () => {
    const html = render({ teams: 0, acts: 0, versus: 0, rush: 0 });
    expect(html).toMatch(/<h1[^>]*>Play<\/h1>/);
    expect(html).toContain('href="/dashboard/maidan"');
    expect(html).toContain(
      "Each mode has its own page with the games Temba has posted.",
    );
  });
});
