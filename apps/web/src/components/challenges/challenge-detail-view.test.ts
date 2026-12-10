import { challengeCardView } from "@repo/domain/challenge-card";
import { challengeDetailFooter } from "@repo/domain/challenge-detail";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import {
  ChallengeOpenDetail,
  challengeDetailTitle,
  type ChallengeDetailInput,
} from "./challenge-detail-view";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/maidan/challenges/challenge-1",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

/** Thursday 10 December 2026, 9:00 AM in Bahrain. */
const NOW = new Date("2026-12-10T06:00:00.000Z");
const GOOZ = { id: "team-gooz", displayName: "Gooz FC" };
const noop = () => undefined;

/** A Challenge Karbabad Lions posted themselves: what they prefer, and Proposals. */
const preference: ChallengeDetailInput = {
  id: "challenge-1",
  sport: "football",
  sideSize: 6,
  levelMinTenths: null,
  levelMaxTenths: null,
  days: ["tue", "thu"],
  timings: ["evening"],
  exactSlots: [],
  venues: [{ name: "Arad Fort Pitch" }],
  note: "Looking for a steady weekly game.",
  proposalCount: 2,
  expiresAt: new Date("2026-12-15T06:00:00.000Z"),
  createdAt: new Date("2026-12-08T06:00:00.000Z"),
  postedBy: { name: "Khalid Ahmed" },
  state: "open",
  team: {
    id: "team-lions",
    displayName: "Karbabad Lions",
    rosterCount: 11,
    teamLevel: { level: "3.0", band: "C", ovr: 66 },
    members: [{ name: "Khalid Ahmed" }, { name: "Ali Mansoor" }],
    record: { wins: 5, draws: 1, losses: 4 },
  },
  teamFaces: [],
  viewer: {
    eligibleTeams: [GOOZ],
    ineligibleReason: null,
    actsForPoster: false,
  },
  viewerEligibleTeams: [GOOZ],
  viewerProposals: [],
  proposalQueue: [],
  viewerCanDecide: false,
  viewerCanWithdraw: false,
};

function unable(
  ineligibleReason: ChallengeDetailInput["viewer"]["ineligibleReason"],
): ChallengeDetailInput {
  return {
    ...preference,
    viewer: { eligibleTeams: [], ineligibleReason, actsForPoster: false },
    viewerEligibleTeams: [],
  };
}

const proposal: ChallengeDetailInput["proposalQueue"][number] = {
  id: "proposal-1",
  challengeId: "challenge-1",
  status: "pending",
  team: GOOZ,
  proposedBy: { id: "user-hh", name: "Hassan Haji" },
  startsAt: new Date("2026-12-12T16:00:00.000Z"),
  venue: { id: "venue-arad", name: "Arad Fort Pitch", city: "Arad" },
  court: null,
  pricePerPlayerFils: null,
  expiresAt: new Date("2030-01-01T00:00:00.000Z"),
  sentAt: new Date("2026-12-10T04:00:00.000Z"),
};

function draw(data: ChallengeDetailInput, locale: Locale = "en") {
  const html = renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(ChallengeOpenDetail, {
        data,
        now: NOW,
        withdrawingProposalId: null,
        onAccept: noop,
        onChangeProposal: noop,
        onWithdrawProposal: noop,
        onConfirmProposal: noop,
        onDeclineProposal: noop,
        onWithdraw: noop,
      }),
    }),
  );
  const at = html.indexOf("max-lg:fixed");
  return { html, bar: at < 0 ? null : html.slice(at) };
}

/** Text as React writes it into markup. */
function drawn(text: string) {
  return text.replaceAll("'", "&#x27;");
}

describe("ChallengeOpenDetail, a Challenge a Team posted itself", () => {
  const copy = messagesFor("en").challenge;

  it("names the page as its card does", () => {
    expect(challengeDetailTitle(preference, NOW, "en")).toBe(
      challengeCardView(preference, "en", NOW).title,
    );
    expect(draw(preference).html).toContain(
      `<h1 class="sr-only">${drawn(challengeDetailTitle(preference, NOW, "en"))}</h1>`,
    );
  });

  it("lists what the Team prefers, not set terms", () => {
    const { html } = draw(preference);
    expect(html).toContain(`>${copy.detailScreen.rows.days}<`);
    expect(html).toContain(`>${copy.detailScreen.rows.venues}<`);
    expect(html).not.toContain(`>${copy.posted.rows.price}<`);
    expect(html).not.toContain(drawn(copy.posted.onBoard.football));
  });

  it("offers Accept over the count of Proposals", () => {
    const footer = challengeDetailFooter(2, "en");
    const { bar } = draw(preference);
    expect(bar).toContain(`>${footer.title}</p>`);
    expect(bar).toContain(`>${footer.hint}</p>`);
    expect(bar).toMatch(
      new RegExp(`<button [^>]*>${copy.accept.cta}</button>`),
    );
    expect(bar).not.toContain('disabled=""');
  });

  it("holds Accept under the reason when no Team of the viewer's may propose", () => {
    for (const reason of ["roster_short", "not_acting", "no_team"] as const) {
      const data = unable(reason);
      const why = challengeCardView(data, "en", NOW).greyedLine;
      const { bar } = draw(data);
      expect(why, reason).toBeTruthy();
      expect(bar, reason).toContain(`>${drawn(why ?? "")}</p>`);
      expect(bar, reason).toMatch(/<button [^>]*disabled=""/);
      expect(bar, reason).not.toContain("<a ");
    }
  });

  it("gives the Team that posted it its Proposals and Withdraw, and no Accept", () => {
    const { html, bar } = draw({
      ...preference,
      viewer: {
        eligibleTeams: [],
        ineligibleReason: "own",
        actsForPoster: true,
      },
      viewerEligibleTeams: [],
      viewerCanDecide: true,
      viewerCanWithdraw: true,
      proposalQueue: [proposal],
    });
    expect(bar).toBeNull();
    expect(html).toContain(`>${copy.detail.withdraw}</button>`);
    expect(html).toMatch(/<article [^>]*aria-label="Gooz FC[^"]*"/);
    expect(html).not.toContain(drawn(copy.posted.onBoard.football));
  });

  it("shows the viewer's own Proposal in place of Accept", () => {
    const { html, bar } = draw({
      ...preference,
      viewerProposals: [proposal],
    });
    expect(bar).toBeNull();
    expect(html).toContain(`aria-label="${drawn(copy.proposal.pendingTitle)}"`);
  });

  it("drops the actions once it is over", () => {
    for (const state of ["expired", "withdrawn"] as const) {
      const { html, bar } = draw({ ...preference, state });
      expect(bar, state).toBeNull();
      expect(html, state).not.toContain("<button");
    }
  });

  it("reads in Arabic from the catalog", () => {
    const arabic = messagesFor("ar").challenge;
    const { bar } = draw(preference, "ar");
    expect(bar).toContain(`>${arabic.accept.cta}</button>`);
    expect(bar).toContain(`>${challengeDetailFooter(2, "ar").title}</p>`);
  });
});
