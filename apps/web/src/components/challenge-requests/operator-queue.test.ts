import type { ChallengeRequestRowInput } from "@repo/domain/challenge-request";
import {
  groupOperatorQueue,
  operatorRequestRowView,
} from "@repo/domain/challenge-request-card";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import { OperatorQueue, type OperatorQueueHandlers } from "./operator-queue";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/operator/requests",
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
  id: string,
  patch: Partial<ChallengeRequestRowInput> = {},
): ChallengeRequestRowInput {
  const asked = { venue: ARAD, startsAt: new Date("2026-12-15T17:00:00.000Z") };
  return {
    id,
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

const moved = {
  venue: GALALI,
  startsAt: new Date("2026-12-16T16:00:00.000Z"),
};

function challenge(
  patch: Partial<NonNullable<ChallengeRequestRowInput["challenge"]>> = {},
): ChallengeRequestRowInput["challenge"] {
  return {
    id: "challenge-1",
    state: "open",
    gameId: null,
    pricePerPlayerFils: 1500,
    court: { id: "pitch-2", name: "Pitch 2" },
    opponent: null,
    ...patch,
  };
}

const ROWS: ChallengeRequestRowInput[] = [
  request("new", {
    note: "We bring bibs and a ball.",
    rematchTeam: { id: "lions", displayName: "Karbabad Lions" },
  }),
  request("waiting", {
    state: "suggested",
    suggestion: { ...moved, accepted: false },
    terms: moved,
  }),
  request("booking", { state: "booking" }),
  request("on-board", { state: "posted", challenge: challenge() }),
  request("game", {
    state: "posted",
    challenge: challenge({
      id: "challenge-2",
      state: "confirmed",
      gameId: "game-1",
      opponent: { id: "lions", displayName: "Karbabad Lions" },
    }),
  }),
  request("closed", {
    state: "declined",
    declineReason: "The pitch is closed that evening.",
  }),
];

const IDLE: OperatorQueueHandlers = {
  agreeingId: null,
  busy: false,
  onAction: () => undefined,
};

function queue(
  rows: readonly ChallengeRequestRowInput[] = ROWS,
  {
    locale = "en",
    ...handlers
  }: Partial<OperatorQueueHandlers> & {
    locale?: Locale;
  } = {},
) {
  const sections = groupOperatorQueue(rows, NOW, locale).map((section) => ({
    ...section,
    rows: section.rows.map((row) => operatorRequestRowView(row, NOW, locale)),
  }));
  const html = renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(OperatorQueue, {
        sections,
        ...IDLE,
        ...handlers,
      }),
    }),
  );
  return {
    html,
    sections: [...html.matchAll(/<section [^>]*>.*?<\/section>/g)].map(
      ([section]) => ({
        key: /data-section="(\w+)"/.exec(section)?.[1],
        title: /<h2 [^>]*>([^<]*)<\/h2>/.exec(section)?.[1],
        count: /<\/h2><p [^>]*>([^<]*)<\/p>/.exec(section)?.[1],
        labelledBy: /aria-labelledby="([^"]+)"/.exec(section)?.[1],
        headId: /<h2 id="([^"]+)"/.exec(section)?.[1],
        html: section,
      }),
    ),
  };
}

function buttons(html: string) {
  return [...html.matchAll(/<button [^>]*>.*?<\/button>/g)].map(([button]) => ({
    label: button.replace(/<[^>]+>/g, ""),
    variant: /data-variant="([\w-]+)"/.exec(button)?.[1],
    disabled: / disabled=""/.test(button),
    busy: button.includes('aria-busy="true"'),
  }));
}

function links(html: string) {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href, inner]) => ({ href, label: inner?.replace(/<[^>]+>/g, "") }),
  );
}

function section(key: string) {
  const found = queue().sections.find((candidate) => candidate.key === key);
  if (!found) {
    throw new Error(`the queue has no ${key} section`);
  }
  return found.html;
}

describe("OperatorQueue", () => {
  it("lists the sections in the queue's order, each with its count", () => {
    expect(
      queue().sections.map(({ key, title, count }) => [key, title, count]),
    ).toEqual([
      ["new", "New", "1"],
      ["waiting", "Waiting for the team", "1"],
      ["booking", "Booking", "1"],
      ["posted", "Posted", "2"],
      ["closed", "Closed", "1"],
    ]);
  });

  it("names each section by its own heading", () => {
    const { sections } = queue();
    for (const { labelledBy, headId } of sections) {
      expect(headId).toBeTruthy();
      expect(labelledBy).toBe(headId);
    }
    expect(new Set(sections.map(({ headId }) => headId)).size).toBe(5);
  });

  it("leaves out a section with nothing in it", () => {
    expect(
      queue([request("only", { state: "booking" })]).sections.map(
        ({ key }) => key,
      ),
    ).toEqual(["booking"]);
  });

  it("offers Agree first on a new request, then the other answers outlined", () => {
    expect(buttons(section("new"))).toEqual([
      { label: "Agree", variant: "default", disabled: false, busy: false },
      {
        label: "Suggest another time",
        variant: "outline",
        disabled: false,
        busy: false,
      },
      { label: "Post", variant: "outline", disabled: false, busy: false },
      { label: "Decline", variant: "outline", disabled: false, busy: false },
    ]);
  });

  it("never posts over a suggestion the Team has not answered", () => {
    expect(buttons(section("waiting")).map((button) => button.label)).toEqual([
      "Suggest another time",
      "Decline",
    ]);
  });

  it("leads with Post once a request is being booked", () => {
    expect(
      buttons(section("booking")).map(({ label, variant }) => [label, variant]),
    ).toEqual([
      ["Post", "default"],
      ["Suggest another time", "outline"],
      ["Decline", "outline"],
    ]);
  });

  it("leads a posted request to its Challenge, and to its Game once it has one", () => {
    const posted = section("posted");
    expect(buttons(posted)).toEqual([]);
    expect(links(posted)).toEqual([
      {
        href: "/dashboard/maidan/challenges/challenge-1",
        label: "Open the challenge",
      },
      {
        href: "/dashboard/maidan/challenges/challenge-2",
        label: "Open the challenge",
      },
      { href: "/dashboard/games/game-1", label: "View game" },
    ]);
  });

  it("has nothing to do on a closed request, and says how it ended", () => {
    const closed = section("closed");
    expect(buttons(closed)).toEqual([]);
    expect(links(closed)).toEqual([]);
    expect(closed).toContain("Declined. The pitch is closed that evening.");
  });

  it("reads the Team, the standing start and Venue, the facts and the Team's line", () => {
    const fresh = section("new");
    expect(fresh).toMatch(
      /<h3 id="[^"]+" class="[^"]*"><bdi>Gooz FC<\/bdi><\/h3>/,
    );
    expect(fresh).toContain(">yesterday</span>");
    expect(fresh).toContain(">Tue 15 Dec, 8:00 PM</p>");
    expect(fresh).toContain(">Arad Fort Pitch, Arad</p>");
    const facts = [
      ...fresh.matchAll(/<li class="[^"]*rounded-\[6px\][^"]*">([^<]*)<\/li>/g),
    ].map(([, fact]) => fact);
    expect(facts).toEqual([
      "Football",
      "7-a-side",
      "Open to any level",
      "60 min",
      "Asked by Hassan Haji",
      "Rematch with Karbabad Lions",
    ]);
    expect(fresh).toContain("<bdi>We bring bibs and a ball.</bdi>");
    expect(fresh).toContain("Agree, suggest another time, or post.");
  });

  it("says what the Team first asked for once the terms moved", () => {
    const waiting = section("waiting");
    expect(waiting).toContain(">Wed 16 Dec, 7:00 PM</p>");
    expect(waiting).toContain(">Galali Soccer Complex</p>");
    expect(waiting).toContain(
      "Asked for Tue 15 Dec, 8:00 PM at Arad Fort Pitch",
    );
    expect(section("new")).not.toContain("Asked for");
  });

  it("shows the agree on its way and holds every button meanwhile", () => {
    const { html } = queue(ROWS, { agreeingId: "new", busy: true });
    const all = buttons(html);
    expect(all.every((button) => button.disabled)).toBe(true);
    expect(all.filter((button) => button.busy)).toEqual([
      { label: "Agree", variant: "default", disabled: true, busy: true },
    ]);
  });

  it("labels the sections and the answers from the Arabic catalog", () => {
    const copy = messagesFor("ar").challengeRequest.operator;
    const { html, sections } = queue(ROWS, { locale: "ar" });
    expect(sections.map(({ title }) => title)).toEqual([
      copy.sections.new,
      copy.sections.waiting,
      copy.sections.booking,
      copy.sections.posted,
      copy.sections.closed,
    ]);
    expect(buttons(html).map((button) => button.label)).toEqual([
      copy.actions.agree,
      copy.actions.suggest,
      copy.actions.post,
      copy.actions.decline,
      copy.actions.suggest,
      copy.actions.decline,
      copy.actions.post,
      copy.actions.suggest,
      copy.actions.decline,
    ]);
    expect(links(html).map((link) => link.label)).toEqual([
      copy.openChallenge,
      copy.openChallenge,
      copy.viewGame,
    ]);
  });
});
