import {
  postedAcceptView,
  type PostedAcceptInput,
} from "@repo/domain/challenge-accept";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import { PostedAcceptPanel } from "./challenge-posted-accept-dialog";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/maidan/challenges/challenge-1",
  useRouter: () => ({ refresh: () => undefined, push: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));
vi.mock("~/trpc/react", () => ({ api: {} }));

const GOOZ = { id: "gooz", displayName: "Gooz FC" };
const OLD_BOYS = { id: "old-boys", displayName: "Arad Old Boys" };

/** Budaiya United's Challenge as Temba posted it: Friday 9:00 PM on Pitch 2, 1.500 BD each. */
function challenge(
  viewer: PostedAcceptInput["viewer"],
  patch: Partial<PostedAcceptInput> = {},
): PostedAcceptInput {
  return {
    sport: "football",
    sideSize: 7,
    team: { displayName: "Budaiya United" },
    posted: {
      venue: { id: "arad", name: "Arad Fort Pitch", city: "Arad" },
      court: { id: "pitch-2", name: "Pitch 2" },
      startsAt: new Date("2026-12-11T18:00:00.000Z"),
      pricePerPlayerFils: 1500,
    },
    viewer,
    ...patch,
  };
}

function panel(
  card: PostedAcceptInput,
  {
    locale = "en",
    teamId,
    pending = false,
  }: { locale?: Locale; teamId?: string | null; pending?: boolean } = {},
) {
  const view = postedAcceptView(card, locale);
  if (!view) {
    throw new Error("a posted Challenge has an Accept sheet");
  }
  const html = renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(PostedAcceptPanel, {
        view,
        teamId: teamId === undefined ? view.defaultTeamId : teamId,
        pending,
        onTeam: () => undefined,
        onConfirm: () => undefined,
      }),
    }),
  );
  const [terms = "", action = ""] = html.split(
    /(?=<div data-slot="posted-accept-action")/,
  );
  return { view, html, terms, action };
}

function buttons(html: string) {
  return [...html.matchAll(/<button [^>]*>.*?<\/button>/g)].map(([button]) => ({
    label: button.replace(/<[^>]+>/g, ""),
    role: /role="(\w+)"/.exec(button)?.[1],
    checked: /aria-checked="(\w+)"/.exec(button)?.[1],
    disabled: / disabled=""/.test(button),
    busy: button.includes('aria-busy="true"'),
  }));
}

/** A line as React writes it into markup. */
function drawn(line: string | null) {
  return (line ?? "").replaceAll("'", "&#x27;");
}

function links(html: string) {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href, inner]) => ({ href, label: inner?.replace(/<[^>]+>/g, "") }),
  );
}

describe("PostedAcceptPanel for a viewer with one Team that may accept", () => {
  const { terms, action } = panel(
    challenge({ eligibleTeams: [GOOZ], ineligibleReason: null }),
  );

  it("lists the terms Temba set, then the Team that accepts", () => {
    const order = [
      "Fri 11 Dec, 9:00 PM",
      "Arad Fort Pitch, Pitch 2",
      "7-a-side",
      "1.500 BD each",
      "Your team",
      "Gooz FC",
    ].map((part) => terms.indexOf(part));
    expect(order.every((index) => index >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("asks for no choice of Team", () => {
    expect(terms).not.toContain('role="radio"');
    expect(buttons(terms)).toEqual([]);
  });

  it("confirms with Accept, make it a game", () => {
    expect(buttons(action)).toEqual([
      {
        label: "Accept, make it a game",
        role: undefined,
        checked: undefined,
        disabled: false,
        busy: false,
      },
    ]);
    expect(links(action)).toEqual([]);
  });

  it("holds the button while the accept is on its way", () => {
    const pending = panel(
      challenge({ eligibleTeams: [GOOZ], ineligibleReason: null }),
      { pending: true },
    );
    expect(buttons(pending.action)).toMatchObject([
      { label: "Accept, make it a game", disabled: true, busy: true },
    ]);
  });
});

describe("PostedAcceptPanel for a viewer with two Teams that may accept", () => {
  const card = challenge({
    eligibleTeams: [GOOZ, OLD_BOYS],
    ineligibleReason: null,
  });

  it("offers the Teams as one choice, the first picked", () => {
    const { terms } = panel(card);
    expect(terms).toMatch(/<div [^>]*role="radiogroup"[^>]*aria-labelledby="/);
    expect(buttons(terms)).toMatchObject([
      { label: "Gooz FC", role: "radio", checked: "true" },
      { label: "Arad Old Boys", role: "radio", checked: "false" },
    ]);
    expect(terms).toMatch(/<p id="[^"]+" class="[^"]*">Your team<\/p>/);
  });

  it("keeps the Team out of the terms list while it is a choice", () => {
    const { terms } = panel(card);
    const list = terms.slice(0, terms.indexOf('role="radiogroup"'));
    expect(list).toContain("1.500 BD each");
    expect(list).not.toContain("Gooz FC");
  });

  it("marks the Team that was picked and confirms for it", () => {
    const { terms, action } = panel(card, { teamId: "old-boys" });
    expect(buttons(terms)).toMatchObject([
      { label: "Gooz FC", checked: "false" },
      { label: "Arad Old Boys", checked: "true" },
    ]);
    expect(buttons(action)).toMatchObject([
      { label: "Accept, make it a game", disabled: false },
    ]);
  });

  it("holds the choice and the button while the accept is on its way", () => {
    const { terms, action } = panel(card, { pending: true });
    expect(buttons(terms).every((button) => button.disabled)).toBe(true);
    expect(buttons(action)).toMatchObject([{ disabled: true, busy: true }]);
  });
});

describe("PostedAcceptPanel when the viewer's Team does not qualify", () => {
  const blockedBy = (reason: PostedAcceptInput["viewer"]["ineligibleReason"]) =>
    panel(challenge({ eligibleTeams: [], ineligibleReason: reason }));

  it("says why in the muted colour where the button would be", () => {
    const { view, action } = blockedBy("roster_short");
    expect(view.blocked).toBe("Your Roster is short for 7-a-side");
    expect(view.noTeam).toBeNull();
    expect(action).toContain(
      '<p class="text-meta text-muted-foreground">Your Roster is short for 7-a-side</p>',
    );
  });

  it("offers no confirm button and no way to create a Team", () => {
    for (const reason of [
      "roster_short",
      "level_outside",
      "shares_member",
      "own",
      "not_acting",
    ] as const) {
      const { view, html, terms, action } = blockedBy(reason);
      expect(view.blocked, reason).toBeTruthy();
      expect(action, reason).toContain(`>${drawn(view.blocked)}</p>`);
      expect(buttons(html), reason).toEqual([]);
      expect(links(html), reason).toEqual([]);
      expect(html, reason).not.toContain("Accept, make it a game");
      expect(terms, reason).not.toContain('role="radio"');
    }
  });

  it("still lists the terms, without a Team row", () => {
    const { terms } = blockedBy("level_outside");
    expect(terms).toContain("Fri 11 Dec, 9:00 PM");
    expect(terms).toContain("Arad Fort Pitch, Pitch 2");
    expect(terms).not.toContain("Your team");
  });

  it("says it in Arabic from the catalog", () => {
    const { view, action } = panel(
      challenge({ eligibleTeams: [], ineligibleReason: "level_outside" }),
      { locale: "ar" },
    );
    expect(view.blocked).toBe(
      messagesFor("ar").challenge.ineligible.levelOutside,
    );
    expect(action).toContain(`>${drawn(view.blocked)}</p>`);
    expect(buttons(action)).toEqual([]);
  });
});

describe("PostedAcceptPanel for a viewer with no Team of the sport", () => {
  it("says a Team is needed and leads to creating one, with no confirm button", () => {
    const { view, html, action } = panel(
      challenge({ eligibleTeams: [], ineligibleReason: "no_team" }),
    );
    expect(view.blocked).toBeNull();
    expect(action).toContain(
      '<p class="text-meta text-muted-foreground">You need a football team to accept</p>',
    );
    expect(links(action)).toEqual([
      { href: "/dashboard/teams/new", label: view.noTeam?.actionLabel },
    ]);
    expect(buttons(html)).toEqual([]);
    expect(html).not.toContain("Accept, make it a game");
  });

  it("draws the view's own line, and no button, when it names no Team and no reason", () => {
    for (const reason of [null, undefined] as const) {
      const { view, html, action } = panel(
        challenge({ eligibleTeams: [], ineligibleReason: reason }),
      );
      const line = view.blocked ?? view.noTeam?.line;
      expect(line).toBeTruthy();
      expect(action).toContain(
        `<p class="text-meta text-muted-foreground">${drawn(line ?? "")}</p>`,
      );
      expect(links(action)).toHaveLength(view.noTeam ? 1 : 0);
      expect(buttons(html)).toEqual([]);
    }
  });

  it("asks a padel viewer for a pair", () => {
    const { action } = panel(
      challenge(
        { eligibleTeams: [], ineligibleReason: "no_team" },
        { sport: "padel", sideSize: null },
      ),
    );
    expect(action).toContain("You need a padel pair to accept");
  });
});

describe("postedAcceptView on a Challenge that takes Proposals", () => {
  it("has no Accept sheet", () => {
    const card = challenge({ eligibleTeams: [GOOZ] }, { posted: null });
    expect(postedAcceptView(card, "en")).toBeNull();
  });
});
