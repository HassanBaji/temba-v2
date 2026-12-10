import type { ChallengeRequestRowInput } from "@repo/domain/challenge-request";
import { challengeRequestCardView } from "@repo/domain/challenge-request-card";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import {
  EarlierRequestRow,
  RequestCard,
  type RequestCardHandlers,
} from "./request-card";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/maidan/requests",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

/** Thursday 10 December 2026, 9:00 AM in Bahrain. */
const NOW = new Date("2026-12-10T06:00:00.000Z");
const ARAD = { id: "arad", name: "Arad Fort Pitch", city: "Arad" };
const GALALI = { id: "galali", name: "Galali Soccer Complex", city: null };

function request(
  patch: Partial<ChallengeRequestRowInput> = {},
): ChallengeRequestRowInput {
  const asked = { venue: ARAD, startsAt: new Date("2026-12-11T18:00:00.000Z") };
  return {
    id: "request-1",
    sport: "football",
    state: "requested",
    team: { id: "gooz", displayName: "Gooz FC" },
    requestedBy: { id: "user-1", name: "Hassan Haji" },
    sideSize: 7,
    levelMinTenths: null,
    levelMaxTenths: null,
    durationMinutes: 60,
    note: null,
    asked,
    suggestion: null,
    terms: asked,
    declineReason: null,
    rematchTeam: null,
    challenge: null,
    createdAt: new Date("2026-12-09T09:00:00.000Z"),
    updatedAt: new Date("2026-12-09T09:00:00.000Z"),
    ...patch,
  };
}

/** Temba moved Friday 9:00 PM to Saturday 7:00 PM at Galali, and waits for the answer. */
function suggested(): ChallengeRequestRowInput {
  const suggestion = {
    venue: GALALI,
    startsAt: new Date("2026-12-12T16:00:00.000Z"),
  };
  return request({
    state: "suggested",
    suggestion: { ...suggestion, accepted: false },
    terms: suggestion,
  });
}

function onBoard(
  challenge: Partial<NonNullable<ChallengeRequestRowInput["challenge"]>> = {},
) {
  return request({
    state: "posted",
    challenge: {
      id: "challenge-1",
      state: "open",
      gameId: null,
      pricePerPlayerFils: 1500,
      court: { id: "pitch-2", name: "Pitch 2" },
      opponent: null,
      ...challenge,
    },
  });
}

const IDLE: RequestCardHandlers = {
  acceptingId: null,
  busy: false,
  onAction: () => undefined,
};

function card(
  row: ChallengeRequestRowInput,
  {
    locale = "en",
    ...handlers
  }: Partial<RequestCardHandlers> & {
    locale?: Locale;
  } = {},
) {
  return renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(RequestCard, {
        view: challengeRequestCardView(row, NOW, locale),
        ...IDLE,
        ...handlers,
      }),
    }),
  );
}

function earlier(row: ChallengeRequestRowInput, locale: Locale = "en") {
  return renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(EarlierRequestRow, {
        view: challengeRequestCardView(row, NOW, locale),
      }),
    }),
  );
}

function buttons(html: string) {
  return [...html.matchAll(/<button [^>]*>.*?<\/button>/g)].map(([button]) => ({
    label: button.replace(/<[^>]+>/g, ""),
    variant: /data-variant="([\w-]+)"/.exec(button)?.[1],
    disabled: / disabled=""/.test(button),
    busy: button.includes('aria-busy="true"'),
    describedBy: /aria-describedby="([^"]+)"/.exec(button)?.[1],
  }));
}

function links(html: string) {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href, inner]) => ({ href, label: inner?.replace(/<[^>]+>/g, "") }),
  );
}

describe("RequestCard with a new time to answer", () => {
  const html = card(suggested());

  it("reads what Temba suggests over what was asked", () => {
    expect(html).toMatch(
      /<h3 id="[^"]+" class="[^"]*">Temba suggests Sat 12 Dec, 7:00 PM<\/h3>/,
    );
    expect(html).toContain(
      "At Galali Soccer Complex. You asked for Fri 11 Dec, 9:00 PM.",
    );
  });

  it("marks the card with the solid dot in place of when it was asked", () => {
    const dot = /<span [^>]*data-slot="needs-answer-dot"[^>]*>/.exec(html)?.[0];
    expect(dot).toContain('aria-hidden="true"');
    expect(dot).toContain("bg-ink");
    expect(dot).toContain("rounded-full");
    expect(html).not.toContain("yesterday");
  });

  it("offers Decline, outlined, then Accept the new time, solid", () => {
    const [decline, accept, ...rest] = buttons(html);
    expect(decline).toMatchObject({
      label: "Decline",
      variant: "outline",
      disabled: false,
    });
    expect(accept).toMatchObject({
      label: "Accept the new time",
      variant: "default",
      disabled: false,
      busy: false,
    });
    expect(rest.map((button) => button.label)).toEqual(["Withdraw request"]);
    expect(rest[0]?.variant).toBe("ghost");
  });

  it("names the request each button acts on", () => {
    const titleId = /<h3 id="([^"]+)"/.exec(html)?.[1];
    expect(titleId).toBeTruthy();
    expect(buttons(html).map((button) => button.describedBy)).toEqual([
      titleId,
      titleId,
      titleId,
    ]);
  });

  it("keeps the stepper and has no footnote and no link", () => {
    expect(html).toContain('data-slot="request-stepper"');
    expect(html).not.toContain("With Temba.");
    expect(links(html)).toEqual([]);
  });

  it("shows the accept on its way and holds every button meanwhile", () => {
    const pending = buttons(
      card(suggested(), { acceptingId: "request-1", busy: true }),
    );
    expect(pending.map((button) => button.disabled)).toEqual([
      true,
      true,
      true,
    ]);
    expect(pending.map((button) => button.busy)).toEqual([false, true, false]);
    const other = buttons(
      card(suggested(), { acceptingId: "request-9", busy: true }),
    );
    expect(other.some((button) => button.busy)).toBe(false);
  });

  it("labels the answers from the Arabic catalog", () => {
    const copy = messagesFor("ar").challengeRequest.card;
    expect(
      buttons(card(suggested(), { locale: "ar" })).map(
        (button) => button.label,
      ),
    ).toEqual([
      copy.actions.decline_suggestion,
      copy.actions.accept_suggestion,
      copy.actions.withdraw,
    ]);
  });
});

describe("RequestCard still with Temba", () => {
  const html = card(request());

  it("reads the start, the place and when it was asked, with no dot", () => {
    expect(html).toContain(">Fri 11 Dec, 9:00 PM</h3>");
    expect(html).toContain("Arad Fort Pitch, 7-a-side, for Gooz FC");
    expect(html).toMatch(
      /<span class="[^"]*text-muted-foreground[^"]*">yesterday<\/span>/,
    );
    expect(html).not.toContain('data-slot="needs-answer-dot"');
  });

  it("says where it stands and offers only the quiet Withdraw", () => {
    expect(html).toContain('data-slot="request-stepper"');
    expect(html).toContain(
      "With Temba. Other teams see it once the field is booked and it is posted.",
    );
    expect(buttons(html)).toMatchObject([
      { label: "Withdraw request", variant: "ghost", disabled: false },
    ]);
    expect(links(html)).toEqual([]);
  });

  it("holds Withdraw while another answer is on its way", () => {
    expect(buttons(card(request(), { busy: true }))).toMatchObject([
      { label: "Withdraw request", disabled: true },
    ]);
  });
});

describe("RequestCard on the board", () => {
  const html = card(onBoard());

  it("reads the Court and the price, and leads to its Challenge", () => {
    expect(html).toContain("Arad Fort Pitch, Pitch 2");
    expect(html).toContain("1.500 BD each");
    expect(html).toContain("On the board. The first team to accept plays you.");
    expect(links(html)).toEqual([
      {
        href: "/dashboard/maidan/challenges/challenge-1",
        label: "Open the challenge",
      },
    ]);
  });

  it("makes the whole card the link's target and has nothing to withdraw here", () => {
    expect(html).toMatch(/<li [^>]*class="[^"]*relative[^"]*"/);
    expect(/<a [^>]*class="([^"]*)"/.exec(html)?.[1]).toContain(
      "after:absolute after:inset-0",
    );
    expect(buttons(html)).toEqual([]);
  });
});

describe("EarlierRequestRow", () => {
  it("says why Temba declined", () => {
    const html = earlier(
      request({
        state: "declined",
        declineReason: "The pitch is closed that evening.",
      }),
    );
    expect(html).toContain(">Fri 11 Dec, 9:00 PM</h3>");
    expect(html).toContain(
      "Temba could not book it. The pitch is closed that evening.",
    );
    expect(html).not.toContain('data-slot="request-stepper"');
    expect(links(html)).toEqual([]);
    expect(buttons(html)).toEqual([]);
  });

  it("says a withdrawn request was withdrawn, and a turned-down time was turned down", () => {
    expect(earlier(request({ state: "withdrawn" }))).toContain(
      "You withdrew it.",
    );
    const declinedTime = suggested();
    expect(
      earlier({
        ...declinedTime,
        state: "withdrawn",
        terms: declinedTime.asked,
      }),
    ).toContain("You turned down the new time.");
  });

  it("leads to the Game a request became", () => {
    const html = earlier(
      onBoard({
        state: "confirmed",
        gameId: "game-1",
        opponent: { id: "lions", displayName: "Karbabad Lions" },
      }),
    );
    expect(html).toContain("It&#x27;s a game: you play Karbabad Lions.");
    expect(links(html)).toEqual([
      { href: "/dashboard/games/game-1", label: "View game" },
    ]);
  });

  it("leads nowhere once the Challenge closed with no Team on it", () => {
    const html = earlier(onBoard({ state: "expired" }));
    expect(html).toContain("No team accepted it.");
    expect(links(html)).toEqual([]);
  });
});
