import type { ChallengeRequestRowInput } from "@repo/domain/challenge-request";
import { challengeRequestCardView } from "@repo/domain/challenge-request-card";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { RequestStepper } from "./request-stepper";

const NOW = new Date("2026-12-10T06:00:00.000Z");
const ARAD = { id: "arad", name: "Arad Fort Pitch", city: "Arad" };

type State = ChallengeRequestRowInput["state"];

function row(state: State): ChallengeRequestRowInput {
  const asked = { venue: ARAD, startsAt: new Date("2026-12-15T17:00:00.000Z") };
  return {
    id: "request-1",
    sport: "football",
    state,
    team: { id: "gooz", displayName: "Gooz FC" },
    requestedBy: { id: "user-1", name: "Hassan Haji" },
    sideSize: 6,
    levelMinTenths: null,
    levelMaxTenths: null,
    durationMinutes: 60,
    note: null,
    asked,
    suggestion: state === "suggested" ? { ...asked, accepted: false } : null,
    terms: asked,
    declineReason: null,
    rematchTeam: null,
    challenge:
      state === "posted"
        ? {
            id: "challenge-1",
            state: "open",
            gameId: null,
            pricePerPlayerFils: null,
            court: null,
            opponent: null,
          }
        : null,
    createdAt: new Date("2026-12-09T09:00:00.000Z"),
    updatedAt: new Date("2026-12-09T09:00:00.000Z"),
  };
}

/** The stepper of a request in `state`, and each step as it is drawn. */
function stepper(state: State, locale: Locale = "en") {
  const { steps } = challengeRequestCardView(row(state), NOW, locale);
  if (!steps) {
    throw new Error(`a ${state} request has no stepper`);
  }
  const html = renderToStaticMarkup(createElement(RequestStepper, { steps }));
  const items = [...html.matchAll(/<li [^>]*>.*?<\/li>/g)].map(([item]) => {
    const label =
      /<span aria-hidden="true" class="([^"]*)">([^<]+)<\/span>/.exec(item);
    return {
      status: /data-status="(\w+)"/.exec(item)?.[1],
      current: item.includes('aria-current="step"'),
      solid: item.includes("bg-ink"),
      hatched: item.includes('class="hatch '),
      label: label?.[2],
      labelClass: label?.[1] ?? "",
      spoken: /<span class="sr-only">([^<]*)<\/span>/.exec(item)?.[1],
    };
  });
  return { html, items };
}

describe("RequestStepper", () => {
  it("is an ordered list of the three steps", () => {
    const { html, items } = stepper("requested");
    expect(html).toMatch(/^<ol data-slot="request-stepper"/);
    expect(html).toContain("grid-cols-3 gap-[3px]");
    expect(items.map((item) => item.label)).toEqual([
      "Requested",
      "Booking",
      "Posted",
    ]);
  });

  it("draws a requested request: the first step under way, two still ahead", () => {
    const { items } = stepper("requested");
    expect(items.map((item) => item.status)).toEqual([
      "current",
      "todo",
      "todo",
    ]);
    expect(items.map((item) => item.solid)).toEqual([true, false, false]);
    expect(items.map((item) => item.hatched)).toEqual([false, true, true]);
    expect(items.map((item) => item.current)).toEqual([true, false, false]);
  });

  it("draws a request being booked, or waiting on a new time: Requested done, Booking under way", () => {
    for (const state of ["booking", "suggested"] as const) {
      const { items } = stepper(state);
      expect(items.map((item) => item.status)).toEqual([
        "done",
        "current",
        "todo",
      ]);
      expect(items.map((item) => item.solid)).toEqual([true, true, false]);
      expect(items.map((item) => item.hatched)).toEqual([false, false, true]);
      expect(items.map((item) => item.current)).toEqual([false, true, false]);
    }
  });

  it("draws a posted request with all three done and none current", () => {
    const { items } = stepper("posted");
    expect(items.map((item) => item.status)).toEqual(["done", "done", "done"]);
    expect(items.every((item) => item.solid && !item.hatched)).toBe(true);
    expect(items.some((item) => item.current)).toBe(false);
  });

  it("sizes every segment 5px high with a 2px radius, and hides it from a screen reader", () => {
    const { html } = stepper("booking");
    const segments = [
      ...html.matchAll(/<span aria-hidden="true" class="([^"]*)"><\/span>/g),
    ].map(([, className]) => className ?? "");
    expect(segments).toHaveLength(3);
    for (const className of segments) {
      expect(className).toContain("h-[5px]");
      expect(className).toContain("rounded-[2px]");
    }
  });

  it("writes a done label plain, the current one semibold and one ahead muted", () => {
    const [done = "", current = "", todo = ""] = stepper("booking").items.map(
      (item) => item.labelClass,
    );
    expect(done).toContain("text-[11px]");
    expect(done).not.toContain("font-semibold");
    expect(done).not.toContain("text-muted-foreground");
    expect(current).toContain("font-semibold");
    expect(current).not.toContain("text-muted-foreground");
    expect(todo).toContain("text-muted-foreground");
    expect(todo).not.toContain("font-semibold");
  });

  it("tells a screen reader where each step stands, in the reader's language", () => {
    expect(stepper("booking").items.map((item) => item.spoken)).toEqual([
      "Requested, done",
      "Booking, now",
      "Posted, not yet",
    ]);
    const copy = messagesFor("ar").challengeRequest.card;
    const arabic = stepper("requested", "ar").items;
    expect(arabic.map((item) => item.label)).toEqual([
      copy.steps.requested,
      copy.steps.booking,
      copy.steps.posted,
    ]);
    expect(arabic.map((item) => item.spoken)).toEqual([
      copy.stepA11y(copy.steps.requested, copy.stepStatus.current),
      copy.stepA11y(copy.steps.booking, copy.stepStatus.todo),
      copy.stepA11y(copy.steps.posted, copy.stepStatus.todo),
    ]);
  });

  it("has no stepper to draw for a closed request", () => {
    for (const state of ["declined", "withdrawn", "expired"] as const) {
      expect(challengeRequestCardView(row(state), NOW, "en").steps).toBeNull();
    }
  });
});
