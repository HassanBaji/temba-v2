import { challengeMinePostedView } from "@repo/domain/challenge-mine";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";
import { maidanChallengeHref } from "~/lib/maidan-paths";
import type { RouterOutputs } from "~/trpc/react";

import { ChallengeMineSegment } from "./challenge-mine-segment";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/maidan/play/versus",
  useRouter: () => ({ refresh: () => undefined, push: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));
vi.mock("~/trpc/react", () => ({ api: {} }));

type MineItem = RouterOutputs["challenges"]["listMine"]["items"][number];
type PostedItem = Extract<MineItem, { kind: "posted" }>;
type Card = PostedItem["challenge"];

const LOCALES = ["en", "ar"] as const satisfies readonly Locale[];

/** A Thursday morning in Bahrain: the segment reads the clock itself. */
const NOW = new Date("2026-12-10T06:00:00.000Z");

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterAll(() => {
  vi.useRealTimers();
});

/** Gooz FC's own Challenge from before requests: what it prefers, and two Proposals in. */
function card(overrides: Partial<Card> = {}): Card {
  return {
    id: "challenge-preference",
    state: "open",
    sport: "football",
    sideSize: 6,
    levelMinTenths: null,
    levelMaxTenths: null,
    days: ["fri", "sat"],
    timings: ["evening"],
    exactSlots: [],
    durationMinutes: 60,
    note: null,
    createdAt: new Date("2026-12-08T07:00:00.000Z"),
    expiresAt: new Date("2026-12-15T07:00:00.000Z"),
    proposalCount: 2,
    venues: [{ id: "galali", name: "Galali Soccer Complex", city: "Galali" }],
    posted: null,
    team: {
      id: "gooz",
      displayName: "Gooz FC",
      rosterCount: 14,
      members: [
        { userId: "user-hh", name: "Hassan Haji", image: null },
        { userId: "user-yk", name: "Yousif Kadhem", image: null },
      ],
      teamLevel: null,
      record: { gamesPlayed: 7, wins: 4, draws: 1, losses: 2 },
    },
    postedBy: { id: "user-hh", name: "Hassan Haji" },
    nudgedTeam: null,
    viewerTeamIsNudged: false,
    viewer: { eligibleTeams: [], ineligibleReason: "own", actsForPoster: true },
    ...overrides,
  };
}

/** The same Team's request once Temba posted it: Saturday at seven, booked and priced. */
const TEMBA_POSTED = card({
  id: "challenge-posted",
  sideSize: 7,
  days: [],
  timings: [],
  venues: [],
  proposalCount: 0,
  expiresAt: new Date("2026-12-12T15:00:00.000Z"),
  posted: {
    venue: { id: "galali", name: "Galali Soccer Complex", city: "Galali" },
    court: { id: "pitch-2", name: "Pitch 2" },
    startsAt: new Date("2026-12-12T16:00:00.000Z"),
    pricePerPlayerFils: 2500,
  },
});

function item(challenge: Card): PostedItem {
  return {
    kind: "posted",
    key: `posted:${challenge.id}`,
    challengeId: challenge.id,
    challenge,
  };
}

/** Text as React writes it into markup. */
function drawn(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}

function row(challenge: Card, locale: Locale) {
  const html = renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(ChallengeMineSegment, {
        items: [item(challenge)],
        sport: "football",
        onConfirm: () => undefined,
        onDecline: () => undefined,
      }),
    }),
  );
  const start = html.indexOf('data-slot="mine-posted"');
  const posted = start < 0 ? "" : html.slice(start);
  const closes = posted.indexOf(
    '<div aria-hidden="true" data-slot="mine-posted-closes">',
  );
  return {
    link: /<a [^>]*>.*?<\/a>/.exec(posted)?.[0] ?? "",
    /** What stands under the seats, hidden from a screen reader; null when nothing does. */
    closes: closes < 0 ? null : posted.slice(closes),
    view: challengeMinePostedView(challenge, NOW, locale),
  };
}

describe("ChallengeMineSegment, your Team's open Challenge", () => {
  it.each(LOCALES)(
    "counts the Proposals and the days left beside the title of one that takes Proposals (%s)",
    (locale) => {
      const { link, closes, view } = row(card(), locale);
      expect(view.posted).toBe(false);
      expect(link).toContain(
        `href="${maidanChallengeHref("challenge-preference")}"`,
      );
      expect(link).toContain(`aria-label="${drawn(view.accessibilityLabel)}"`);
      expect(link).toContain(`>${drawn(view.title)}</p>`);
      expect(link).toContain(`>${drawn(view.line)}</p>`);
      expect(link).toContain(`>${drawn(view.proposalsLine)}</p>`);
      expect(view.daysLeftLine).not.toBeNull();
      expect(link).toContain(`>${drawn(view.daysLeftLine ?? "")}</p>`);
      expect(closes).toBeNull();
    },
  );

  it.each(LOCALES)(
    "says the price under the line of one Temba posted, and when it closes under the seats (%s)",
    (locale) => {
      const onBoard = messagesFor(locale).challenge.posted.onBoard.football;
      const { link, closes, view } = row(TEMBA_POSTED, locale);
      expect(view.posted).toBe(true);
      expect(view.priceLine).not.toBeNull();
      expect(link).toContain(
        `href="${maidanChallengeHref("challenge-posted")}"`,
      );
      expect(link).toContain(`>${drawn(view.line)}</p>`);
      expect(link).toContain(`>${drawn(view.priceLine ?? "")}</p>`);
      expect(link).not.toContain(`>${drawn(view.proposalsLine)}</p>`);

      expect(closes).toContain(`>${drawn(view.proposalsLine)}</p>`);
      expect(closes).toContain(`>${drawn(onBoard)}</p>`);
      expect(view.accessibilityLabel).toContain(view.proposalsLine);
      expect(view.accessibilityLabel).toContain(onBoard);
      expect(link).toContain(`aria-label="${drawn(view.accessibilityLabel)}"`);
    },
  );
});
