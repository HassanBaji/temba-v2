import { challengeCardView } from "@repo/domain/challenge-card";
import { requestFormProblems } from "@repo/domain/challenge-request-form";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";

import {
  footballForm,
  formOptions,
  postedDetailBlocked,
  REQUESTS_PREVIEW_NOW,
} from "./fixtures";
import { RequestsPreviews } from "./requests-previews";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/design/maidan/requests",
  useRouter: () => ({ refresh: () => undefined, push: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));
vi.mock("~/trpc/react", () => ({ api: {} }));

const LOCALES = ["en", "ar"] as const satisfies readonly Locale[];

/** Each screen's anchor with the catalog key of its heading, in page order. */
const SCREENS = [
  ["requests", "requests"],
  ["requests-dark", "requestsDark"],
  ["requests-padel", "requestsPadel"],
  ["requests-empty", "requestsEmpty"],
  ["requests-no-team", "requestsNoTeam"],
  ["requests-loading", "requestsLoading"],
  ["form", "form"],
  ["review", "review"],
  ["form-padel", "formPadel"],
  ["form-no-teams", "formNoTeams"],
  ["card-posted", "cardPosted"],
  ["card-preference", "cardPreference"],
  ["detail", "detail"],
  ["detail-dark", "detailDark"],
  ["detail-blocked", "detailBlocked"],
  ["detail-no-team", "detailNoTeam"],
  ["detail-owner", "detailOwner"],
  ["detail-accepted", "detailAccepted"],
  ["accept-one", "acceptOne"],
  ["accept-pick", "acceptPick"],
  ["accept-blocked", "acceptBlocked"],
  ["accept-no-team", "acceptNoTeam"],
  ["queue", "queue"],
  ["suggest", "suggest"],
  ["post", "post"],
  ["decline", "decline"],
] as const;

type ScreenId = (typeof SCREENS)[number][0];

function draw(locale: Locale) {
  const html = renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(RequestsPreviews),
    }),
  );
  const drawn = html
    .split(/(?=<section id="[a-z-]+" aria-labelledby="[a-z-]+-title")/)
    .flatMap((part) => {
      const id = /^<section id="([a-z-]+)"/.exec(part)?.[1];
      return id ? [[id, part] as const] : [];
    });
  return {
    ids: drawn.map(([id]) => id),
    screen(id: ScreenId) {
      const found = drawn.find(([drawnId]) => drawnId === id)?.[1];
      if (found == null) {
        throw new Error(`the preview has no ${id} screen`);
      }
      return found;
    },
  };
}

const PAGES = { en: draw("en"), ar: draw("ar") };

/** Text as React writes it into markup. */
function drawn(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}

function count(html: string, needle: string) {
  return html.split(needle).length - 1;
}

function submit(html: string) {
  return /<button [^>]*type="submit"[^>]*>/.exec(html)?.[0] ?? "";
}

function slot(html: string, name: string) {
  const start = html.indexOf(`data-slot="${name}"`);
  return start < 0 ? null : html.slice(start);
}

describe("RequestsPreviews", () => {
  it.each(LOCALES)(
    "draws every screen once under its heading (%s)",
    (locale) => {
      const headings = messagesFor(locale).webChallengeRequest.preview;
      expect(PAGES[locale].ids).toEqual(SCREENS.map(([id]) => id));
      for (const [id, key] of SCREENS) {
        expect(PAGES[locale].screen(id)).toContain(
          `<h2 id="${id}-title" class="text-meta font-semibold">${drawn(headings[key])}</h2>`,
        );
      }
    },
  );

  it.each(LOCALES)(
    "lists four open requests, one waiting for an answer, over three earlier (%s)",
    (locale) => {
      const copy = messagesFor(locale).challengeRequest;
      const requests = PAGES[locale].screen("requests");
      expect(count(requests, 'data-slot="request-card"')).toBe(4);
      expect(count(requests, 'data-slot="earlier-request"')).toBe(3);
      expect(count(requests, 'data-slot="needs-answer-dot"')).toBe(1);
      expect(requests).toContain(
        `>${drawn(copy.card.actions.accept_suggestion)}</button>`,
      );
      expect(requests).toContain(
        `>${drawn(copy.card.actions.decline_suggestion)}</button>`,
      );
      expect(requests).toContain('href="/dashboard/maidan/requests/new"');
      expect(requests).toContain(
        'href="/dashboard/maidan/challenges/challenge-on-board"',
      );
      expect(requests).toContain('href="/dashboard/games/game-gooz-lions"');
    },
  );

  it.each(LOCALES)(
    "covers the padel, empty, no-Team and loading pages (%s)",
    (locale) => {
      const page = PAGES[locale];
      const padel = page.screen("requests-padel");
      expect(count(padel, 'data-slot="request-card"')).toBe(2);
      expect(count(padel, 'data-slot="earlier-request"')).toBe(0);

      const empty = page.screen("requests-empty");
      expect(empty).toContain('data-slot="requests-empty"');
      expect(empty).toContain('href="/dashboard/maidan/requests/new"');
      expect(empty).not.toContain('data-slot="request-card"');

      const noTeam = page.screen("requests-no-team");
      expect(noTeam).toContain('data-slot="no-teams-notice"');
      expect(noTeam).toContain('href="/dashboard/maidan/team"');
      expect(noTeam).not.toContain('href="/dashboard/maidan/requests/new"');
      expect(noTeam).not.toContain('data-slot="requests-empty"');

      const loading = page.screen("requests-loading");
      expect(loading).toContain('data-slot="requests-skeleton"');
      expect(loading).toContain('aria-busy="true"');
      expect(loading).not.toContain('href="/dashboard/maidan/requests/new"');
    },
  );

  it.each(LOCALES)(
    "shows the form's problems where it was sent with them, and none elsewhere (%s)",
    (locale) => {
      const problems = requestFormProblems(
        footballForm,
        formOptions,
        REQUESTS_PREVIEW_NOW,
        locale,
      );
      expect(Object.keys(problems).sort()).toEqual(["format", "venue", "when"]);
      const form = PAGES[locale].screen("form");
      expect(count(form, 'role="alert"')).toBe(3);
      for (const problem of Object.values(problems)) {
        expect(form).toContain(`>${drawn(problem)}</p>`);
      }
      expect(count(form, 'role="radio" aria-checked="true"')).toBe(1);
      expect(form).toMatch(/<button [^>]*role="radio"[^>]* disabled=""/);

      const padel = PAGES[locale].screen("form-padel");
      expect(padel).not.toContain('role="alert"');
      expect(padel).not.toMatch(/<button [^>]* disabled=""/);

      const noTeams = PAGES[locale].screen("form-no-teams");
      expect(noTeams).toContain('data-slot="no-teams-notice"');
      expect(noTeams).not.toContain("<form");
    },
  );

  it("repaints the dark screens from a dark frame, and only those", () => {
    for (const id of ["requests-dark", "detail-dark"] as const) {
      expect(PAGES.en.screen(id)).toContain(
        '<div class="dark border-rule bg-background text-foreground',
      );
    }
    expect(PAGES.en.screen("requests")).not.toContain('class="dark ');
    expect(PAGES.en.screen("detail")).not.toContain('class="dark ');
    expect(
      count(PAGES.en.screen("requests-dark"), 'data-slot="request-card"'),
    ).toBe(4);
  });

  it.each(LOCALES)("reviews a Rematch with its nudge on (%s)", (locale) => {
    const copy = messagesFor(locale).challengeRequest.form;
    const review = PAGES[locale].screen("review");
    expect(review).toContain(`>${drawn(copy.submit)}</button>`);
    expect(review).toContain(`>${drawn(copy.edit)}</button>`);
    expect(review).toMatch(
      /<button [^>]*role="switch"[^>]*aria-checked="true"/,
    );
    expect(count(review, 'role="radio"')).toBe(2);
  });

  it.each(LOCALES)(
    "sets a posted card beside a preference one (%s)",
    (locale) => {
      const posted = PAGES[locale].screen("card-posted");
      expect(posted).toContain('data-slot="posted-terms"');
      expect(posted).toContain(
        'href="/dashboard/maidan/challenges/challenge-posted?accept=1"',
      );
      const preference = PAGES[locale].screen("card-preference");
      expect(preference).not.toContain('data-slot="posted-terms"');
      expect(preference).toContain(
        'href="/dashboard/maidan/challenges/challenge-preference?accept=1"',
      );
    },
  );

  it.each(LOCALES)(
    "draws a posted Challenge's page for each viewer, and once accepted (%s)",
    (locale) => {
      const page = PAGES[locale];
      const copy = messagesFor(locale).challenge;
      const bar = (id: ScreenId) => {
        const html = page.screen(id);
        const at = html.indexOf("max-lg:fixed");
        return at < 0 ? null : html.slice(at);
      };

      const detail = page.screen("detail");
      expect(bar("detail")).toContain(`>${drawn(copy.accept.cta)}</button>`);
      expect(bar("detail")).not.toContain('disabled=""');
      expect(bar("detail")).toContain(
        `>${drawn(copy.posted.firstToAccept.football)}</p>`,
      );
      expect(detail).not.toContain(drawn(copy.posted.onBoard.football));

      const why = challengeCardView(
        postedDetailBlocked,
        locale,
        REQUESTS_PREVIEW_NOW,
      ).greyedLine;
      expect(why).toBeTruthy();
      expect(bar("detail-blocked")).toContain(`>${drawn(why ?? "")}</p>`);
      expect(bar("detail-blocked")).toMatch(/<button [^>]*disabled=""/);

      expect(bar("detail-no-team")).toContain(
        `>${drawn(copy.posted.noTeam.football)}</p>`,
      );
      expect(bar("detail-no-team")).toContain('href="/dashboard/teams/new"');
      expect(bar("detail-no-team")).not.toContain("<button");

      const owner = page.screen("detail-owner");
      expect(bar("detail-owner")).toBeNull();
      expect(owner).toContain(`>${drawn(copy.posted.onBoard.football)}</p>`);
      expect(owner).toContain(`>${drawn(copy.detail.withdraw)}</button>`);

      const accepted = page.screen("detail-accepted");
      expect(accepted).toContain(
        `>${drawn(copy.detailScreen.status.accepted)}</p>`,
      );
      expect(accepted).toContain('href="/dashboard/games/game-budaiya-gooz"');
      expect(accepted).toContain(
        `>${drawn(copy.detailScreen.confirmed.requestedBy)}<`,
      );
      expect(accepted).toContain("surface-focus");
    },
  );

  it.each(LOCALES)("draws the Accept sheet's four endings (%s)", (locale) => {
    const page = PAGES[locale];
    const copy = messagesFor(locale).challenge.posted;
    const action = (id: ScreenId) =>
      slot(page.screen(id), "posted-accept-action") ?? "";

    expect(action("accept-one")).toContain("<button");
    expect(page.screen("accept-one")).not.toContain('role="radiogroup"');

    expect(count(page.screen("accept-pick"), 'role="radio"')).toBe(2);
    expect(action("accept-pick")).toContain("<button");

    expect(action("accept-blocked")).not.toContain("<button");
    expect(action("accept-blocked")).not.toContain("<a ");
    expect(action("accept-blocked")).toContain("text-muted-foreground");

    expect(action("accept-no-team")).not.toContain("<button");
    expect(action("accept-no-team")).toContain('href="/dashboard/teams/new"');
    expect(action("accept-no-team")).toContain(
      `>${drawn(copy.noTeam.football)}</p>`,
    );
  });

  it.each(LOCALES)(
    "fills every section of the Operator queue, in order (%s)",
    (locale) => {
      const queue = PAGES[locale].screen("queue");
      expect(
        [...queue.matchAll(/data-section="(\w+)"/g)].map(([, key]) => key),
      ).toEqual(["new", "waiting", "booking", "posted", "closed"]);
      expect(count(queue, 'data-slot="operator-request"')).toBe(9);
    },
  );

  it.each(LOCALES)("opens each Operator dialog's form (%s)", (locale) => {
    const page = PAGES[locale];
    const copy = messagesFor(locale).challengeRequest;

    const suggest = page.screen("suggest");
    expect(suggest).toContain(`>${drawn(copy.operator.suggest.title)}</h3>`);
    expect(suggest).toContain(`>${drawn(copy.errors.sameTerms)}</p>`);
    expect(submit(suggest)).toContain('disabled=""');

    const post = page.screen("post");
    expect(post).toContain(`>${drawn(copy.operator.post.title)}</h3>`);
    expect(post).toContain(`>${drawn(copy.operator.post.noCourt)}</option>`);
    expect(count(post, "<option")).toBe(3);
    expect(submit(post)).not.toContain('disabled=""');

    const decline = page.screen("decline");
    expect(decline).toContain(`>${drawn(copy.operator.decline.title)}</h3>`);
    expect(decline).toContain('maxLength="280"');
    expect(submit(decline)).toContain('data-variant="destructive"');
  });
});
