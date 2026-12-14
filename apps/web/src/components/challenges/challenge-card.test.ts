import {
  challengeCardView,
  type ChallengeCardInput,
} from "@repo/domain/challenge-card";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import { ChallengeCard } from "./challenge-card";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/maidan/play/versus",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

/** Thursday 10 December 2026, 9:00 AM in Bahrain. */
const NOW = new Date("2026-12-10T06:00:00.000Z");

const MEMBERS = ["Ali Mansoor", "Hussain Abbas", "Noor Salman"].map((name) => ({
  name,
}));

/** A Challenge a Team posted itself: what it prefers, and two Proposals so far. */
function preference(
  patch: Partial<ChallengeCardInput> = {},
): ChallengeCardInput {
  return {
    id: "challenge-1",
    sport: "football",
    sideSize: 7,
    levelMinTenths: null,
    levelMaxTenths: null,
    days: ["tue", "thu"],
    timings: ["evening"],
    exactSlots: [new Date("2026-12-12T16:00:00.000Z")],
    venues: [{ name: "Arad Fort Pitch" }, { name: "Galali Soccer Complex" }],
    note: "We play to the whistle.",
    proposalCount: 2,
    expiresAt: new Date("2026-12-15T06:00:00.000Z"),
    team: {
      displayName: "Budaiya United",
      rosterCount: 12,
      teamLevel: { level: "3.4", band: "C", ovr: 72 },
      members: MEMBERS,
    },
    viewer: { ineligibleReason: null },
    ...patch,
  };
}

/** The same Team's Challenge as Temba posted it: Friday 9:00 PM on Pitch 2, 1.500 BD each. */
function posted(patch: Partial<ChallengeCardInput> = {}): ChallengeCardInput {
  return preference({
    days: [],
    timings: [],
    exactSlots: [],
    venues: [],
    proposalCount: 0,
    posted: {
      venue: { id: "arad", name: "Arad Fort Pitch", city: "Arad" },
      court: { id: "pitch-2", name: "Pitch 2" },
      startsAt: new Date("2026-12-11T18:00:00.000Z"),
      pricePerPlayerFils: 1500,
    },
    ...patch,
  });
}

function card(input: ChallengeCardInput, locale: Locale = "en") {
  const view = challengeCardView(input, locale, NOW);
  const html = renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(ChallengeCard, { card: view }),
    }),
  );
  return { view, html };
}

function accept(html: string) {
  return /<a [^>]*href="([^"]*\?accept=1)"[^>]*>([^<]*)<\/a>/.exec(html);
}

function terms(html: string) {
  const list = /<ul data-slot="posted-terms"[^>]*>(.*?)<\/ul>/.exec(html)?.[1];
  return list == null
    ? null
    : [...list.matchAll(/<li [^>]*>([^<]*)<\/li>/g)].map(([, term]) => term);
}

/** The card's spoken label repeats every line, so the order is read from what is drawn. */
function inOrder(html: string, parts: readonly string[]) {
  const drawn = html.replace(/ aria-label="[^"]*"/g, "");
  const found = parts.map((part) => drawn.indexOf(part));
  expect(found.every((index) => index >= 0)).toBe(true);
  expect([...found].sort((a, b) => a - b)).toEqual(found);
}

describe("ChallengeCard posted by Temba", () => {
  const { view, html } = card(posted());

  it("reads the set start, Format, price and place in place of what a Team prefers", () => {
    expect(html).toContain(
      '<p class="text-body font-medium">Fri 11 Dec, 9:00 PM</p>',
    );
    expect(terms(html)).toEqual(["7-a-side", "1.500 BD each"]);
    expect(html).toContain(
      '<span class="truncate">Arad Fort Pitch, Pitch 2</span>',
    );
    expect(html).not.toContain("Tue, Thu");
    expect(html).not.toContain("Any day");
    expect(html).not.toContain("proposal");
  });

  it("has Accept as its primary action, opening the detail with the sheet up", () => {
    const link = accept(html);
    expect(link?.[1]).toBe("/dashboard/maidan/challenges/challenge-1?accept=1");
    expect(link?.[2]).toBe("Accept");
    expect(link?.[0]).toContain("bg-control text-on-control");
  });

  it("ends on the hour it stops taking an accept", () => {
    expect(view.acceptByLine).toBe("Accept by Fri 8:00 PM");
    expect(html).toContain(">Accept by Fri 8:00 PM</p>");
  });

  it("lays the card out as the board's other cards", () => {
    inOrder(html, [
      ">Budaiya United</h3>",
      "Fri 11 Dec, 9:00 PM",
      'data-slot="posted-terms"',
      "We play to the whistle.",
      "Arad Fort Pitch, Pitch 2",
      ">Accept</a>",
      "Accept by Fri 8:00 PM",
    ]);
    expect(html).toContain(
      `aria-label="${view.accessibilityLabel.replaceAll("'", "&#x27;")}"`,
    );
  });

  it("leaves out the price tag when no price is set, and the Format on padel", () => {
    const base = posted().posted;
    if (!base) {
      throw new Error("the posted fixture has no terms");
    }
    expect(
      terms(
        card(posted({ posted: { ...base, pricePerPlayerFils: null } })).html,
      ),
    ).toEqual(["7-a-side"]);
    expect(
      terms(card(posted({ posted: { ...base, pricePerPlayerFils: 0 } })).html),
    ).toEqual(["7-a-side", "Free"]);
    const padel = card(
      posted({
        sport: "padel",
        sideSize: null,
        posted: { ...base, court: null, pricePerPlayerFils: null },
      }),
    );
    expect(terms(padel.html)).toBeNull();
    expect(padel.html).toContain(
      '<span class="truncate">Arad Fort Pitch</span>',
    );
  });

  it("greys and says why when none of the viewer's Teams may accept, with no Accept", () => {
    const blocked = card(
      posted({ viewer: { ineligibleReason: "roster_short" } }),
    );
    expect(blocked.html).toMatch(/^<div class="[^"]*opacity-50[^"]*"/);
    expect(blocked.html).toContain("Your Roster is short for 7-a-side");
    expect(accept(blocked.html)).toBeNull();
    expect(blocked.html).not.toContain(">Accept<");
  });

  it("keeps Accept for a viewer with no Team yet: the detail leads to creating one", () => {
    const noTeam = card(posted({ viewer: { ineligibleReason: "no_team" } }));
    expect(accept(noTeam.html)?.[2]).toBe("Accept");
    expect(noTeam.html).toContain("You need a football team to accept");
  });

  it("draws Accept and the closing hour in Arabic from the catalog", () => {
    const arabic = card(posted(), "ar");
    expect(accept(arabic.html)?.[2]).toBe(
      messagesFor("ar").challenge.accept.cta,
    );
    expect(arabic.view.acceptByLine).toBeTruthy();
    expect(arabic.html).toContain(`>${arabic.view.acceptByLine}</p>`);
  });
});

describe("ChallengeCard a Team posted itself", () => {
  const { view, html } = card(preference());

  it("reads what the Team prefers, as before", () => {
    expect(view.posted).toBe(false);
    expect(html).toContain(
      `<p class="text-body font-medium">${view.daysLine}</p>`,
    );
    expect(html).toContain(
      `<p class="text-meta text-muted-foreground">${view.slotsLine}</p>`,
    );
    expect(html).toContain(`<span class="truncate">${view.venuesLine}</span>`);
    expect(html).toContain(
      `<p class="text-eyebrow text-muted-foreground -mt-1.5">${view.footerLine}</p>`,
    );
    expect(view.daysLine).toBe("Tue, Thu evenings");
    expect(view.venuesLine).toBe("Arad Fort Pitch, Galali Soccer Complex");
    expect(view.footerLine).toBe("2 proposals, 5 days left");
  });

  it("draws no posted terms and keeps Accept", () => {
    expect(terms(html)).toBeNull();
    expect(html).not.toContain("Accept by");
    expect(accept(html)?.[1]).toBe(
      "/dashboard/maidan/challenges/challenge-1?accept=1",
    );
  });

  it("keeps its parts in the order the board has always drawn them", () => {
    inOrder(html, [
      ">Budaiya United</h3>",
      view.sportLine,
      view.daysLine,
      view.slotsLine ?? "",
      "We play to the whistle.",
      view.venuesLine,
      ">Accept</a>",
      view.footerLine,
    ]);
  });

  it("leaves out the slots line when the Team named no exact time", () => {
    const loose = card(preference({ exactSlots: [] }));
    expect(loose.view.slotsLine).toBeNull();
    expect(loose.html).not.toContain(
      '<p class="text-meta text-muted-foreground">Or ',
    );
  });
});
