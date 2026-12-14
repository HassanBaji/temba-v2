import type { ChallengeRequestRowInput } from "@repo/domain/challenge-request";
import { operatorRequestRowView } from "@repo/domain/challenge-request-card";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import { DeclineForm, PostForm, SuggestForm } from "./operator-dialogs";
import type { OperatorVenues } from "./operator-queue-model";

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

const VENUES: OperatorVenues = {
  football: [
    {
      ...ARAD,
      courts: [
        { id: "pitch-1", name: "Pitch 1" },
        { id: "pitch-2", name: "Pitch 2" },
      ],
    },
    { ...GALALI, courts: [] },
  ],
  padel: [],
};

/** Gooz FC asked for Tuesday 15 December, 8:00 PM, at Arad Fort Pitch. */
function row(
  patch: Partial<ChallengeRequestRowInput> = {},
): ChallengeRequestRowInput {
  const asked = { venue: ARAD, startsAt: new Date("2026-12-15T17:00:00.000Z") };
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

function answering(request: ChallengeRequestRowInput, locale: Locale) {
  return { row: request, view: operatorRequestRowView(request, NOW, locale) };
}

function render(form: ReactElement, locale: Locale) {
  return renderToStaticMarkup(
    createElement(LocaleProvider, { locale, children: form }),
  );
}

function suggest(request = row(), locale: Locale = "en") {
  return render(
    createElement(SuggestForm, {
      request: answering(request, locale),
      venues: VENUES,
      now: NOW,
      onSubmit: () => undefined,
    }),
    locale,
  );
}

function post(request = row({ state: "booking" }), locale: Locale = "en") {
  return render(
    createElement(PostForm, {
      request: answering(request, locale),
      venues: VENUES,
      onSubmit: () => undefined,
    }),
    locale,
  );
}

function decline(locale: Locale = "en", pending = false) {
  return render(
    createElement(DeclineForm, {
      request: answering(row(), locale),
      pending,
      onSubmit: () => undefined,
    }),
    locale,
  );
}

/** The `<select>` a label names, as its options. */
function select(html: string, label: string) {
  const id = new RegExp(`<label [^>]*for="([^"]+)"[^>]*>${label}</label>`).exec(
    html,
  )?.[1];
  const element = new RegExp(
    `<select [^>]*id="${id}"[^>]*>(.*?)</select>`,
  ).exec(html)?.[1];
  if (!id || element == null) {
    throw new Error(`no select labelled ${label}`);
  }
  return [...element.matchAll(/<option ([^>]*)>([^<]*)<\/option>/g)].map(
    ([, attributes = "", text]) => ({
      value: /value="([^"]*)"/.exec(attributes)?.[1],
      label: text,
      selected: attributes.includes("selected"),
      disabled: attributes.includes("disabled"),
    }),
  );
}

function submit(html: string) {
  const button = /<button [^>]*type="submit"[^>]*>(.*?)<\/button>/.exec(html);
  return {
    label: button?.[1]?.replace(/<[^>]+>/g, ""),
    variant: /data-variant="([\w-]+)"/.exec(button?.[0] ?? "")?.[1],
    disabled: / disabled=""/.test(button?.[0] ?? ""),
    busy: button?.[0].includes('aria-busy="true"') ?? false,
  };
}

function summary(html: string) {
  return /<div data-slot="operator-request-summary"[^>]*>(.*?)<\/div>/.exec(
    html,
  )?.[1];
}

describe("SuggestForm", () => {
  const html = suggest();

  it("says which request it answers", () => {
    const box = summary(html);
    expect(box).toContain("<bdi>Gooz FC</bdi>");
    expect(box).toContain("Tue 15 Dec, 8:00 PM");
    expect(box).toContain("Arad Fort Pitch, Arad");
  });

  it("opens on the day that stands, among the days a start may still be", () => {
    const days = [
      ...html.matchAll(/<button [^>]*role="radio"[^>]*>.*?<\/button>/g),
    ].map(([day]) => ({
      label: day.replace(/<[^>]+>/g, ""),
      checked: day.includes('aria-checked="true"'),
    }));
    expect(days[0]?.label).toBe("Thu 10 Dec");
    expect(days.filter((day) => day.checked)).toEqual([
      { label: "Tue 15 Dec", checked: true },
    ]);
    expect(html).toContain(">More days</button>");
  });

  it("opens on the start that stands, on the half hour", () => {
    const times = select(html, "Start");
    expect(times.filter((time) => time.selected)).toEqual([
      { value: "1200", label: "8:00 PM", selected: true, disabled: false },
    ]);
    expect(times[0]).toMatchObject({ value: "360", label: "6:00 AM" });
    expect(times.at(-1)).toMatchObject({ value: "1380", label: "11:00 PM" });
    expect(times.some((time) => time.disabled)).toBe(false);
  });

  it("offers the Venues of the request's sport, the standing one picked", () => {
    expect(select(html, "Venue")).toEqual([
      {
        value: "arad",
        label: "Arad Fort Pitch, Arad",
        selected: true,
        disabled: false,
      },
      {
        value: "galali",
        label: "Galali Soccer Complex",
        selected: false,
        disabled: false,
      },
    ]);
  });

  it("cannot be sent while it still reads the terms that stand, and says so", () => {
    expect(html).toContain(
      '<p class="text-meta text-muted-foreground">That is the time and venue already on the request</p>',
    );
    expect(submit(html)).toEqual({
      label: "Send to the team",
      variant: "default",
      disabled: true,
      busy: false,
    });
    expect(html).not.toContain('role="alert"');
  });

  it("disables today's starts that are an hour away or less", () => {
    const soon = suggest(
      row({
        terms: { venue: ARAD, startsAt: new Date("2026-12-10T15:00:00.000Z") },
      }),
    );
    const times = select(soon, "Start");
    const disabled = times.filter((time) => time.disabled);
    expect(disabled.at(-1)?.label).toBe("9:30 AM");
    expect(times.find((time) => time.label === "10:00 AM")?.disabled).toBe(
      false,
    );
    expect(times.find((time) => time.selected)?.label).toBe("6:00 PM");
  });

  it("reads in Arabic from the catalog", () => {
    const copy = messagesFor("ar").challengeRequest;
    const arabic = suggest(row(), "ar");
    expect(arabic).toContain(`>${copy.operator.suggest.day}</div>`);
    expect(submit(arabic).label).toBe(copy.operator.suggest.submit);
    expect(arabic).toContain(`>${copy.errors.sameTerms}</p>`);
    expect(arabic).toContain(
      `>${messagesFor("ar").webChallengeRequest.form.moreDays}</button>`,
    );
  });
});

describe("PostForm", () => {
  const html = post();

  it("offers the Courts of the standing Venue, and posting with no Court yet", () => {
    expect(select(html, "Court")).toEqual([
      { value: "", label: "No court yet", selected: true, disabled: false },
      { value: "pitch-1", label: "Pitch 1", selected: false, disabled: false },
      { value: "pitch-2", label: "Pitch 2", selected: false, disabled: false },
    ]);
  });

  it("offers only no Court when the Venue lists none", () => {
    const galali = post(
      row({
        state: "booking",
        asked: { venue: GALALI, startsAt: NOW },
        terms: {
          venue: GALALI,
          startsAt: new Date("2026-12-15T17:00:00.000Z"),
        },
      }),
    );
    expect(select(galali, "Court").map((court) => court.label)).toEqual([
      "No court yet",
    ]);
  });

  it("takes the price per player in dinars, left to right, and says it is optional", () => {
    const input = /<input [^>]*>/.exec(html)?.[0] ?? "";
    expect(input).toContain('inputMode="decimal"');
    expect(input).toContain('dir="ltr"');
    expect(input).toContain('placeholder="1.500"');
    expect(input).toContain('value=""');
    const hintId = /aria-describedby="([^"]+)"/.exec(input)?.[1];
    expect(html).toMatch(
      new RegExp(
        `<p [^>]*id="${hintId}"[^>]*>Optional\\. Teams see it before they accept\\.</p>`,
      ),
    );
    expect(html).toMatch(/<label [^>]*>Price per player<\/label>/);
  });

  it("shows no problem before a send attempt, and can be sent as it opens", () => {
    expect(html).not.toContain('role="alert"');
    expect(submit(html)).toEqual({
      label: "Post to the board",
      variant: "default",
      disabled: false,
      busy: false,
    });
  });

  it("says which request it posts", () => {
    expect(summary(html)).toContain("<bdi>Gooz FC</bdi>");
    expect(summary(html)).toContain("Tue 15 Dec, 8:00 PM");
  });
});

describe("DeclineForm", () => {
  const html = decline();

  it("asks for a reason the Team will read, 280 characters at most, and counts it", () => {
    const area = /<textarea [^>]*>/.exec(html)?.[0] ?? "";
    expect(area).toContain('maxLength="280"');
    expect(html).toMatch(/<label [^>]*>Why\? The team sees this\.<\/label>/);
    const countId = /aria-describedby="([^"]+)"/.exec(area)?.[1];
    expect(html).toMatch(new RegExp(`<p id="${countId}"[^>]*>0 / 280</p>`));
  });

  it("can be sent with no reason, as a destructive action", () => {
    expect(submit(html)).toEqual({
      label: "Decline request",
      variant: "destructive",
      disabled: false,
      busy: false,
    });
  });

  it("holds the button while the decline is on its way", () => {
    expect(submit(decline("en", true))).toMatchObject({
      disabled: true,
      busy: true,
    });
  });

  it("reads in Arabic from the catalog", () => {
    const copy = messagesFor("ar").challengeRequest.operator.decline;
    const arabic = decline("ar");
    expect(submit(arabic).label).toBe(copy.submit);
    expect(arabic).toContain(`>${copy.reason}</label>`);
  });
});
