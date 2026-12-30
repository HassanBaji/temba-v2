import { maidanHubView, type MaidanHubInput } from "@repo/domain/maidan";
import type { Locale } from "@repo/i18n/locale";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import {
  MaidanHubFrame,
  MaidanHubView,
  sectionCardTakesRow,
} from "./maidan-hub-view";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/maidan",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

const NOW = new Date("2026-12-10T06:00:00.000Z");

const NO_TEAM: MaidanHubInput["team"] = {
  count: 0,
  primary: null,
  actingCount: 0,
  askingCount: 0,
  pendingInvites: 0,
};

const NOTHING_ASKED: MaidanHubInput["requests"] = {
  live: 0,
  needsAnswer: 0,
  suggestion: null,
};

/** A football captain with a time Temba suggested still to answer. */
function hub(overrides: Partial<MaidanHubInput> = {}): MaidanHubInput {
  return {
    sport: "football",
    team: {
      count: 1,
      primary: {
        id: "gooz",
        displayName: "Gooz FC",
        rosterCount: 14,
        rosterMax: 20,
        otherMemberNames: ["Yousif Kadhem"],
        viewerActs: true,
      },
      actingCount: 1,
      askingCount: 1,
      pendingInvites: 0,
    },
    play: { versusOpen: 5, rushOpen: 3, nextRush: null },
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
    ...overrides,
  };
}

function render(input: MaidanHubInput, locale: Locale = "en") {
  const view = maidanHubView(input, NOW, locale);
  const html = renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(MaidanHubFrame, {
        eyebrow: createElement("p", null, "The sport"),
        children: createElement(MaidanHubView, { view, sport: input.sport }),
      }),
    }),
  );
  return { view, html };
}

function sectionItems(html: string) {
  return html.match(/<li data-section="[a-z]+"[^>]*>/g) ?? [];
}

function sectionKeys(html: string) {
  return sectionItems(html).map(
    (item) => /data-section="([a-z]+)"/.exec(item)?.[1],
  );
}

/** The opening tag of the link a screen reader hears as `label`. */
function linkNamed(html: string, label: string) {
  const links = html.match(/<a [^>]*>/g) ?? [];
  return links.filter((link) => link.includes(`aria-label="${label}"`));
}

function needsYouRow(html: string) {
  return /<div data-slot="maidan-needs-you".*?<\/a><\/div>/.exec(html)?.[0];
}

describe("sectionCardTakesRow", () => {
  it("gives the last card of an odd count the whole row", () => {
    expect([0, 1, 2].map((index) => sectionCardTakesRow(index, 3))).toEqual([
      false,
      false,
      true,
    ]);
    expect(sectionCardTakesRow(0, 1)).toBe(true);
  });

  it("leaves an even count two to a row", () => {
    expect([0, 1].map((index) => sectionCardTakesRow(index, 2))).toEqual([
      false,
      false,
    ]);
    expect([0, 1, 2, 3].map((index) => sectionCardTakesRow(index, 4))).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});

describe("MaidanHubView", () => {
  it("draws My team, Play and Requests in that order for someone who acts for a Team", () => {
    const { html } = render(hub());
    expect(sectionKeys(html)).toEqual(["team", "play", "requests"]);
  });

  it("gives Requests, the lone third card, the whole row until the hub is wide enough for three", () => {
    const { html } = render(hub());
    const [team, play, requests] = sectionItems(html);
    expect(requests).toContain("col-span-2");
    expect(requests).toContain("md:@[36rem]:col-span-1");
    expect(team).not.toContain("col-span-2");
    expect(play).not.toContain("col-span-2");
    expect(html).toContain("grid-cols-2");
    expect(html).toContain("md:@[36rem]:grid-cols-3");
  });

  it("leaves Requests out for a viewer who acts for no Team, the two cards side by side", () => {
    const { html } = render(hub({ team: NO_TEAM, requests: NOTHING_ASKED }));
    expect(sectionKeys(html)).toEqual(["team", "play"]);
    expect(html).not.toContain("col-span-2");
    expect(html).not.toContain("grid-cols-3");
    expect(html).not.toContain("/dashboard/maidan/requests");
  });

  it("makes each card one link, named by its title and both lines", () => {
    const { view, html } = render(hub());
    const hrefs = [
      "/dashboard/maidan/team",
      "/dashboard/maidan/play",
      "/dashboard/maidan/requests",
    ];
    view.sections.forEach((section, index) => {
      expect(section.accessibilityLabel).toContain(section.title);
      expect(section.accessibilityLabel).toContain(section.lines[0]);
      expect(section.accessibilityLabel).toContain(section.lines[1]);
      const [link, ...others] = linkNamed(html, section.accessibilityLabel);
      expect(others).toEqual([]);
      expect(link).toContain(`href="${hrefs[index]}"`);
      expect(link).toContain("focus-visible:ring-[3px]");
    });
  });

  it("puts the suggestion to answer in the needs-you row, with a link to the requests", () => {
    const { view, html } = render(hub());
    const row = needsYouRow(html);
    expect(view.needsYou?.key).toBe("suggestion");
    expect(row).toContain(view.needsYou?.title);
    expect(row).toContain(view.needsYou?.line);
    expect(row).toContain('href="/dashboard/maidan/requests"');
    expect(row).toContain(`>${view.needsYou?.actionLabel}</a>`);
  });

  it("sends an Operator with requests waiting to the queue", () => {
    const { view, html } = render(
      hub({
        team: NO_TEAM,
        requests: NOTHING_ASKED,
        operator: { waiting: 3 },
      }),
    );
    const row = needsYouRow(html);
    expect(view.needsYou?.key).toBe("operator");
    expect(row).toContain(view.needsYou?.title);
    expect(row).toContain('href="/dashboard/operator/requests"');
  });

  it("draws no needs-you row when nothing waits for the viewer", () => {
    const { html } = render(hub({ requests: NOTHING_ASKED }));
    expect(needsYouRow(html)).toBeUndefined();
  });

  it("lists every action on the page from lg, and behind the pinned button below it", () => {
    const { view, html } = render(hub());
    const hrefs: Record<string, string> = {
      join: "/dashboard/maidan/play",
      request: "/dashboard/maidan/requests/new",
      add_player: "/dashboard/teams/gooz?invite=1",
    };
    expect(view.actions.map((action) => action.key)).toEqual(
      Object.keys(hrefs),
    );
    for (const action of view.actions) {
      const [link] = linkNamed(html, action.accessibilityLabel);
      expect(link).toContain(`href="${hrefs[action.key]}"`);
    }
    expect(html).toMatch(/<section[^>]*class="hidden lg:block"/);
    const bar = /<div data-slot="maidan-actions-bar"[^>]*>/.exec(html)?.[0];
    expect(bar).toContain("lg:hidden");
    expect(bar).toContain("fixed");
    expect(html).toMatch(/<button[^>]*aria-haspopup="dialog"/);
  });

  it("is headed Maidan under its eyebrow, with the Arabic name beside it in English", () => {
    const { html } = render(hub());
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*>Maidan<\/h1>/);
    expect(html).toMatch(/<span lang="ar"[^>]*>الميدان<\/span>/);
    expect(html.indexOf("The sport")).toBeGreaterThan(-1);
    expect(html.indexOf("The sport")).toBeLessThan(html.indexOf("<h1"));
  });

  it("is headed with the title alone in Arabic", () => {
    const { html } = render(hub(), "ar");
    expect(html).toMatch(/<h1[^>]*>الميدان<\/h1>/);
    expect(html).not.toContain('lang="ar"');
  });
});
