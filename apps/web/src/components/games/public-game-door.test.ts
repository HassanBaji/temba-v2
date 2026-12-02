import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { PublicGameDoorPanel } from "~/components/games/public-game-door";
import { LocaleProvider } from "~/components/locale-provider";
import { groupHomeHref } from "~/lib/dashboard-paths";
import type { PublicGameDoor } from "@repo/domain/game-audience";
import { messagesFor } from "@repo/i18n/messages";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => undefined }),
}));
vi.mock("~/lib/set-locale-action", () => ({
  setLocaleAction: async () => undefined,
}));
vi.mock("~/trpc/react", () => {
  const idle = () => ({ isPending: false, mutate: () => undefined });
  return {
    api: {
      useUtils: () => ({}),
      games: { joinGroupFromPublicGame: { useMutation: idle } },
      groups: { withdrawJoinRequest: { useMutation: idle } },
    },
  };
});

const m = messagesFor("en");
const copy = m.publicGames.door;

const DOOR: PublicGameDoor = {
  group: {
    id: "group-1",
    name: "Budaiya Fives",
    imageUrl: null,
    memberCount: 22,
  },
  asks: true,
  approverName: "Hassan",
  status: "open",
  request: null,
};

function render(door: PublicGameDoor, registrationStatus = "open") {
  return renderToStaticMarkup(
    createElement(LocaleProvider, {
      locale: "en",
      children: createElement(PublicGameDoorPanel, {
        gameId: "game-1",
        door,
        registrationStatus,
      }),
    }),
  );
}

function buttons(html: string) {
  return [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map(
    (match) => match[1],
  );
}

describe("PublicGameDoorPanel", () => {
  it("shows the Group and both ways in, with who approves", () => {
    const html = render(DOOR);
    expect(html).toContain(`href="${groupHomeHref("group-1")}"`);
    expect(html).toContain(`aria-label="${copy.openGroup("Budaiya Fives")}"`);
    expect(html).toContain(m.publicGames.group.members(22));
    expect(html).toContain(copy.note);
    expect(buttons(html)).toEqual([copy.joinAndPlay, copy.joinOnly]);
    expect(html).toContain(copy.approves("Hassan"));
    expect(html).not.toContain('data-slot="public-game-door-requested"');
  });

  it("says a seat is taken at once where nobody is asked", () => {
    const html = render({ ...DOOR, asks: false });
    expect(html).toContain(copy.straightAway);
    expect(render({ ...DOOR, asks: false }, "full")).toContain(
      copy.fullStraightAway,
    );
  });

  it("leaves only Just join the group once the Game takes no more players", () => {
    const html = render(DOOR, "closed");
    expect(buttons(html)).toEqual([copy.joinOnly]);
  });

  it("shows the request that waits, with Withdraw as the one action", () => {
    const html = render({
      ...DOOR,
      status: "requested",
      request: { id: "request-1", holdsSeat: true },
    });
    expect(html).toContain('data-slot="public-game-door-requested"');
    expect(html).toContain('role="status"');
    expect(html).toContain(copy.requestSentHeld);
    expect(html).toContain(copy.asked("Hassan"));
    expect(buttons(html)).toEqual([copy.withdraw]);
  });

  it("offers nothing to a player who may not join the Group", () => {
    const html = render({ ...DOOR, status: "blocked" });
    expect(buttons(html)).toEqual([]);
    expect(html).toContain(copy.blocked);
  });
});
