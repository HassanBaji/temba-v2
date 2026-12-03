import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  PublicListingLines,
  PublicOriginLine,
} from "~/components/games/public-listing";
import { LocaleProvider } from "~/components/locale-provider";
import { publicListing } from "@repo/domain/game-audience";
import { messagesFor } from "@repo/i18n/messages";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

const copy = messagesFor("en").publicGames.card;

const GAME = {
  isPublic: true,
  groupId: "group-1",
  groupName: "Budaiya Fives",
  rated: false,
  newPlayersAsk: true,
  levelMinTenths: null,
  levelMaxTenths: null,
  sport: "football",
};

function render(children: ReactElement) {
  return renderToStaticMarkup(
    createElement(LocaleProvider, { locale: "en", children }),
  );
}

describe("PublicOriginLine", () => {
  it("names the Group a Game shown in Public belongs to", () => {
    const listing = publicListing(GAME, "en")!;
    const html = render(
      createElement(PublicOriginLine, { origin: listing.origin }),
    );
    expect(html).toContain('data-origin="group"');
    expect(html).toContain(copy.originA11y("Budaiya Fives"));
    expect(html).toContain(">Budaiya Fives<");
  });

  it("says Public game where there is no Group", () => {
    const listing = publicListing(
      { ...GAME, groupId: null, groupName: null },
      "en",
    )!;
    const html = render(
      createElement(PublicOriginLine, { origin: listing.origin }),
    );
    expect(html).toContain('data-origin="public"');
    expect(html).toContain(`>${copy.publicGame}<`);
  });
});

describe("PublicListingLines", () => {
  it("says a seat goes through the Group, and who approves", () => {
    const html = render(
      createElement(PublicListingLines, {
        listing: publicListing(GAME, "en")!,
      }),
    );
    expect(html).toContain(copy.joinGroupToPlay);
    expect(html).toContain(copy.organizerApproves);
  });

  it("says a new player joins straight away where nobody is asked", () => {
    const html = render(
      createElement(PublicListingLines, {
        listing: publicListing({ ...GAME, newPlayersAsk: false }, "en")!,
      }),
    );
    expect(html).toContain(copy.joinStraightAway);
  });

  it("gives a Public Game its range and what it counts toward", () => {
    const listing = publicListing(
      {
        ...GAME,
        groupId: null,
        groupName: null,
        rated: true,
        levelMinTenths: 30,
        levelMaxTenths: 40,
      },
      "en",
    )!;
    const html = render(createElement(PublicListingLines, { listing }));
    expect(listing.entry).not.toBe(copy.anyRating);
    expect(html).toContain(listing.entry);
    expect(html).toContain(copy.countsPublicRating);
  });
});
