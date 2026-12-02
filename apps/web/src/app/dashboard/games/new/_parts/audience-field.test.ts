import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  AudienceFacts,
  AudienceField,
  ShowInPublicCard,
} from "~/app/dashboard/games/new/_parts/audience-field";
import { LocaleProvider } from "~/components/locale-provider";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

function render(children: ReactElement, locale: Locale = "en") {
  return renderToStaticMarkup(
    createElement(LocaleProvider, { locale, children }),
  );
}

function radios(html: string) {
  return html.match(/<button[^>]*role="radio"[^>]*>/g) ?? [];
}

const copy = messagesFor("en").publicGames;

describe("AudienceField", () => {
  it("offers With a group and No group, with the group picked first", () => {
    const html = render(
      createElement(AudienceField, {
        audience: "members",
        onGroup: () => undefined,
        onPublic: () => undefined,
      }),
    );
    expect(html).toContain(copy.who.title);
    const [withGroup, noGroup] = radios(html);
    expect(withGroup).toContain('aria-checked="true"');
    expect(noGroup).toContain('aria-checked="false"');
    for (const text of [
      copy.who.withGroup,
      copy.who.withGroupNote,
      copy.who.noGroup,
      copy.who.noGroupNote,
      copy.facts.members,
      copy.facts.groupOnly,
      copy.facts.groupStanding,
    ]) {
      expect(html).toContain(text);
    }
  });

  it("marks No group and says what a Public Game means", () => {
    const html = render(
      createElement(AudienceField, {
        audience: "public",
        onGroup: () => undefined,
        onPublic: () => undefined,
      }),
    );
    const [withGroup, noGroup] = radios(html);
    expect(withGroup).toContain('aria-checked="false"');
    expect(noGroup).toContain('aria-checked="true"');
    expect(html).toContain(copy.facts.insideRange);
    expect(html).toContain(copy.facts.publicRatingAtVerified);
  });

  it("reads in Arabic", () => {
    const html = render(
      createElement(AudienceField, {
        audience: "members",
        onGroup: () => undefined,
        onPublic: () => undefined,
      }),
      "ar",
    );
    expect(html).toContain(messagesFor("ar").publicGames.who.title);
    expect(html).not.toContain(copy.who.title);
  });
});

describe("AudienceFacts", () => {
  it("says what a Public Game counts toward once its Venue is picked", () => {
    const facts = (partnerVenue: boolean | null) =>
      render(
        createElement(AudienceFacts, { audience: "public", partnerVenue }),
      );
    expect(facts(true)).toContain(`>${copy.facts.publicRating}<`);
    expect(facts(false)).toContain(copy.facts.nothing);
    expect(facts(null)).toContain(copy.facts.publicRatingAtVerified);
  });

  it("names the Group and Public for a Group's Game shown in Public", () => {
    const html = render(
      createElement(AudienceFacts, { audience: "group_and_public" }),
    );
    expect(html).toContain(`aria-label="${copy.facts.label}"`);
    expect(html).toContain(copy.facts.membersAndJoiners);
    expect(html).toContain(copy.facts.groupAndPublic);
  });
});

describe("ShowInPublicCard", () => {
  function card(shown: boolean, newPlayersAsk = true) {
    return render(
      createElement(ShowInPublicCard, {
        shown,
        newPlayersAsk,
        onShown: () => undefined,
        onNewPlayersAsk: () => undefined,
      }),
    );
  }

  it("is one switch, off, with no New players choice", () => {
    const html = card(false);
    expect(html).toContain(copy.show.title);
    expect(html).toContain(copy.show.note);
    expect(html).toMatch(/role="switch"[^>]*aria-checked="false"/);
    expect(html).not.toContain(copy.newPlayers.title);
    expect(radios(html)).toHaveLength(0);
  });

  it("asks how new players get in once it is on, Ask me first by default", () => {
    const html = card(true);
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/);
    expect(html).toContain(copy.newPlayers.title);
    const [ask, open] = radios(html);
    expect(ask).toContain('aria-checked="true"');
    expect(open).toContain('aria-checked="false"');
  });

  it("shows Join straight away as picked", () => {
    const [ask, open] = radios(card(true, false));
    expect(ask).toContain('aria-checked="false"');
    expect(open).toContain('aria-checked="true"');
  });
});
