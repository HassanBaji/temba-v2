import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";
import {
  isRequestFromPublic,
  RequestCard,
} from "~/components/requests/request-card";
import { publicRequestLine } from "@repo/domain/game-audience";
import {
  waitingRequestCard,
  type WaitingRequest,
} from "@repo/domain/waiting-requests";
import { messagesFor } from "@repo/i18n/messages";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

const HOUR = 60 * 60 * 1000;
const copy = messagesFor("en").publicGames.requests;

const BASE = {
  id: "request-1",
  createdAt: new Date(Date.now() - 3 * HOUR),
  user: { id: "user-1", name: "Omar Tawfeeq", image: null },
  levelTenths: 32,
  invitedBy: null,
  invitedByViewer: false,
};

const SEAT_HOLD: WaitingRequest = {
  ...BASE,
  kind: "seat_hold",
  game: {
    id: "game-1",
    sport: "football",
    startsAt: new Date(Date.now() + 48 * HOUR),
    groupId: "group-1",
    groupName: "Budaiya Fives",
    levelMinTenths: null,
    levelMaxTenths: null,
    registeredCount: 12,
    capacity: 14,
  },
  seatHeldUntil: new Date(Date.now() + 21 * HOUR),
  group: { id: "group-1", name: "Budaiya Fives" },
};

const GROUP_JOIN: WaitingRequest = {
  ...BASE,
  kind: "group_join",
  levelTenths: null,
  group: { id: "group-1", name: "Budaiya Fives", sport: "football" },
  source: "group_page",
  note: null,
  gamesWithMembers: 0,
};

function render(request: WaitingRequest) {
  return renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale: "en",
      children: createElement(RequestCard, {
        request,
        onApprove: () => undefined,
        onDecline: () => undefined,
      }),
    }),
  );
}

describe("isRequestFromPublic", () => {
  it("is true for a seat or a Group join asked from the Public listing", () => {
    expect(isRequestFromPublic({ ...SEAT_HOLD, fromPublic: true })).toBe(true);
    expect(isRequestFromPublic({ ...GROUP_JOIN, source: "public_game" })).toBe(
      true,
    );
  });

  it("is false for a request that came another way", () => {
    expect(isRequestFromPublic(SEAT_HOLD)).toBe(false);
    expect(isRequestFromPublic(GROUP_JOIN)).toBe(false);
  });
});

describe("RequestCard", () => {
  it("labels a seat asked from Public, with what was asked and the Level", () => {
    const request: WaitingRequest = { ...SEAT_HOLD, fromPublic: true };
    const html = render(request);
    const level = waitingRequestCard(request, "en").level;
    expect(html).toContain('data-slot="request-from-public"');
    expect(html).toContain(copy.fromPublic);
    expect(html).toContain(
      publicRequestLine({ holdsSeat: true, levelLabel: level }, "en"),
    );
    expect(html).not.toContain(copy.approveNote);
  });

  it("labels a Group join asked from Public, with no rating yet", () => {
    const html = render({ ...GROUP_JOIN, source: "public_game" });
    expect(html).toContain(copy.fromPublic);
    expect(html).toContain(`${copy.joinOnly} ${copy.noRating}`);
  });

  it("leaves a request that came another way as it was", () => {
    const html = render(SEAT_HOLD);
    expect(html).not.toContain('data-slot="request-from-public"');
    expect(html).toContain(waitingRequestCard(SEAT_HOLD, "en").context);
  });
});
