import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "~/components/locale-provider";
import {
  MAIDAN_RUSH_HREF,
  MAIDAN_VERSUS_HREF,
  NEW_TEAM_HREF,
  OPERATOR_REQUESTS_HREF,
  teamHref,
} from "~/lib/maidan-paths";

import {
  footballInvites,
  footballTeam,
  otherFootballTeams,
  otherPadelPairs,
  padelPair,
} from "./fixtures";
import { MaidanScreenPreviews } from "./maidan-screen-previews";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard/design/maidan",
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));
// An API client with no procedures: a preview that read the API would throw.
vi.mock("~/trpc/react", () => ({ api: {} }));

const LOCALES = ["en", "ar"] as const satisfies readonly Locale[];

/** Each screen's anchor with the catalog key of its heading, in page order. */
const SCREENS = [
  ["hub-football", "hubFootball"],
  ["hub-padel", "hubPadel"],
  ["hub-no-team", "hubNoTeam"],
  ["hub-operator", "hubOperator"],
  ["hub-football-dark", "hubFootballDark"],
  ["actions", "actions"],
  ["team-football", "teamFootball"],
  ["team-padel", "teamPadel"],
  ["team-none", "teamNone"],
  ["play-football", "playFootball"],
  ["play-padel", "playPadel"],
] as const;

type ScreenId = (typeof SCREENS)[number][0];

function draw(locale: Locale) {
  const html = renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale,
      children: createElement(MaidanScreenPreviews),
    }),
  );
  const screens = html
    .split(/(?=<section id="[a-z-]+" aria-labelledby="[a-z-]+-title")/)
    .flatMap((part) => {
      const id = /^<section id="([a-z-]+)"/.exec(part)?.[1];
      return id ? [[id, part] as const] : [];
    });
  return {
    ids: screens.map(([id]) => id),
    screen(id: ScreenId) {
      const found = screens.find(([screenId]) => screenId === id)?.[1];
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

function sections(html: string) {
  return [...html.matchAll(/data-section="([a-z]+)"/g)].map(
    (match) => match[1],
  );
}

describe("MaidanScreenPreviews", () => {
  it.each(LOCALES)(
    "draws every screen once under its heading, without the API (%s)",
    (locale) => {
      const headings = messagesFor(locale).webMaidan.preview;
      expect(PAGES[locale].ids).toEqual(SCREENS.map(([id]) => id));
      for (const [id, key] of SCREENS) {
        const heading = new RegExp(`<h2 id="${id}-title"[^>]*>([^<]*)</h2>`);
        expect(heading.exec(PAGES[locale].screen(id))?.[1]).toBe(
          drawn(headings[key]),
        );
      }
    },
  );

  it.each(LOCALES)(
    "shows the hub with and without a Team, a row that needs the viewer and a Requests card (%s)",
    (locale) => {
      const page = PAGES[locale];
      const hubs = [
        ["hub-football", ["team", "play", "requests"], true],
        ["hub-padel", ["team", "play", "requests"], false],
        ["hub-no-team", ["team", "play"], false],
        ["hub-operator", ["team", "play"], true],
        ["hub-football-dark", ["team", "play", "requests"], true],
      ] as const;
      for (const [id, cards, needsYou] of hubs) {
        const hub = page.screen(id);
        expect(sections(hub)).toEqual(cards);
        expect(count(hub, 'data-slot="maidan-needs-you"')).toBe(
          needsYou ? 1 : 0,
        );
        expect(count(hub, 'data-slot="maidan-actions-bar"')).toBe(1);
        expect(count(hub, "<h1")).toBe(1);
      }
      expect(page.screen("hub-no-team")).toContain(`href="${NEW_TEAM_HREF}"`);
      expect(page.screen("hub-operator")).toContain(
        `href="${OPERATOR_REQUESTS_HREF}"`,
      );
      expect(page.screen("hub-football-dark")).toMatch(
        /<div class="dark [^"]*">/,
      );
      expect(page.screen("hub-football")).not.toMatch(/<div class="dark /);
    },
  );

  it.each(LOCALES)(
    "lists the football captain's actions as one list (%s)",
    (locale) => {
      const actions = PAGES[locale].screen("actions");
      expect(count(actions, 'data-slot="maidan-action-list"')).toBe(1);
      expect(count(actions, "<li")).toBe(4);
      expect(count(actions, "<a ")).toBe(4);
    },
  );

  it.each(LOCALES)(
    "shows My team with a football Team and with a padel pair (%s)",
    (locale) => {
      const teams = [
        ["team-football", footballTeam, otherFootballTeams, 5],
        ["team-padel", padelPair, otherPadelPairs, 2],
      ] as const;
      for (const [id, primary, others, rosterRows] of teams) {
        const team = PAGES[locale].screen(id);
        expect(team).toContain(`>${drawn(primary.displayName)}</h1>`);
        for (const slot of [
          "maidan-team-record",
          "maidan-buttons",
          "maidan-team-roster",
          "maidan-team-others",
          "maidan-team-create",
        ]) {
          expect(count(team, `data-slot="${slot}"`)).toBe(1);
        }
        const roster = team.slice(
          team.indexOf('data-slot="maidan-team-roster"'),
          team.indexOf('data-slot="maidan-team-others"'),
        );
        expect(count(roster, "<li")).toBe(rosterRows + 1);
        expect(roster).toContain(`href="${teamHref(primary.id)}"`);
        for (const other of others) {
          expect(team).toContain(`href="${teamHref(other.id)}"`);
        }
        expect(team).toContain(`href="${NEW_TEAM_HREF}"`);
        expect(team).not.toContain('data-slot="maidan-team-empty"');
        expect(team).not.toContain('data-slot="team-invites"');
      }
    },
  );

  it.each(LOCALES)(
    "shows My team with no Team: what to do, the invite to answer and the way to a Team (%s)",
    (locale) => {
      const none = PAGES[locale].screen("team-none");
      expect(none).toContain(
        `>${drawn(messagesFor(locale).maidanTeam.title.football)}</h1>`,
      );
      expect(count(none, 'data-slot="maidan-team-empty"')).toBe(1);
      expect(count(none, 'data-slot="team-invites"')).toBe(1);
      for (const invite of footballInvites) {
        expect(none).toContain(`>${drawn(invite.displayName)}</p>`);
      }
      expect(count(none, "<button")).toBe(footballInvites.length);
      expect(none).toContain(`href="${NEW_TEAM_HREF}"`);
      for (const slot of [
        "maidan-team-record",
        "maidan-buttons",
        "maidan-team-roster",
        "maidan-team-others",
        "maidan-team-create",
      ]) {
        expect(none).not.toContain(`data-slot="${slot}"`);
      }
    },
  );

  it.each(LOCALES)(
    "shows Play with a row for each Game mode (%s)",
    (locale) => {
      for (const id of ["play-football", "play-padel"] as const) {
        const play = PAGES[locale].screen(id);
        expect(play).toContain(
          `>${drawn(messagesFor(locale).maidan.play.title)}</h1>`,
        );
        expect(count(play, 'data-slot="maidan-buttons"')).toBe(1);
        const modes = play.slice(play.indexOf('data-slot="maidan-modes"'));
        expect(count(modes, "<li")).toBe(2);
        expect(modes.indexOf(`href="${MAIDAN_VERSUS_HREF}"`)).toBeGreaterThan(
          0,
        );
        expect(modes.indexOf(`href="${MAIDAN_RUSH_HREF}"`)).toBeGreaterThan(
          modes.indexOf(`href="${MAIDAN_VERSUS_HREF}"`),
        );
      }
    },
  );
});
