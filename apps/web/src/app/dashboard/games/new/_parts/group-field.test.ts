import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  GroupField,
  type CreateGroup,
} from "~/app/dashboard/games/new/_parts/group-field";
import { LocaleProvider } from "~/components/locale-provider";
import { messagesFor } from "@repo/i18n/messages";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));

const m = messagesFor("en");

function group(overrides: Partial<CreateGroup>): CreateGroup {
  return {
    id: "group-1",
    name: "Budaiya Fives",
    sport: "football",
    memberCount: 22,
    verified: false,
    venueName: null,
    ...overrides,
  };
}

const GROUPS = [
  group({}),
  group({
    id: "group-2",
    name: "Arad Padel Club",
    sport: "padel",
    memberCount: 148,
    verified: true,
    venueName: "Arad Padel",
  }),
];

function render(props: { selectedGroupId: string; fromGroup?: boolean }) {
  return renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale: "en",
      children: createElement(GroupField, {
        groups: GROUPS,
        selectedGroupId: props.selectedGroupId,
        fromGroup: props.fromGroup,
        onGroupId: () => undefined,
      }),
    }),
  );
}

function radios(html: string) {
  return html.match(/<button[^>]*role="radio"[^>]*>/g) ?? [];
}

describe("GroupField", () => {
  it("offers every Group as a choice outside a Group", () => {
    const html = render({ selectedGroupId: "group-1" });
    expect(html).toContain(m.common.required);
    expect(radios(html)).toHaveLength(2);
    expect(radios(html)[0]).toContain('aria-checked="true"');
    expect(html).not.toContain('data-slot="locked-row"');
  });

  it("shows the Group a Game was started from, locked, with its members", () => {
    const html = render({ selectedGroupId: "group-1", fromGroup: true });
    const members = m.publicGames.group.members(22);
    expect(html).toContain(m.publicGames.group.fromGroup);
    expect(html).not.toContain(m.common.required);
    expect(html).toContain('data-slot="locked-row"');
    expect(html).toContain(
      `aria-label="${m.publicGames.group.lockedA11y("Budaiya Fives", members)}"`,
    );
    expect(html).toContain(members);
    expect(radios(html)).toHaveLength(0);
  });

  it("says a Club Group is the venue's own", () => {
    const html = render({ selectedGroupId: "group-2", fromGroup: true });
    expect(html).toContain("Arad Padel Club");
    expect(html).toContain(
      m.publicGames.group.venueGroup(m.publicGames.group.members(148)),
    );
  });

  it("falls back to the choice when the Group it started from is not offered", () => {
    const html = render({ selectedGroupId: "", fromGroup: true });
    expect(html).not.toContain('data-slot="locked-row"');
    expect(radios(html)).toHaveLength(2);
  });
});
