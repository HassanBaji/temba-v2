import { describe, expect, it } from "vitest";

import {
  notificationRows,
  type NotificationRowInput,
} from "./notifications-model";

const NOW = new Date("2026-10-10T06:00:00.000Z");

function item(patch: Partial<NotificationRowInput>): NotificationRowInput {
  return {
    id: "n1",
    type: "group_member_joined",
    audience: "admin",
    createdAt: new Date("2026-10-10T05:58:00.000Z"),
    readAt: null,
    actor: { name: "Sara", image: "https://img.example/sara.png" },
    group: { id: "g1", name: "Night Crew", sport: "padel" },
    game: null,
    challenge: null,
    ...patch,
  };
}

describe("notificationRows", () => {
  it("builds an unread row that opens the Group", () => {
    const [row] = notificationRows([item({})], "en", NOW);
    expect(row).toMatchObject({
      id: "n1",
      unread: true,
      path: "/groups/g1",
      age: "2m",
      group: null,
      sport: "padel",
      leading: {
        kind: "actor",
        name: "Sara",
        image: "https://img.example/sara.png",
      },
    });
    expect(row?.title.map((part) => part.text).join("")).toBe(
      "Sara joined Night Crew",
    );
  });

  it("marks a read row as read", () => {
    const [row] = notificationRows(
      [item({ readAt: new Date("2026-10-10T05:59:00.000Z") })],
      "en",
      NOW,
    );
    expect(row?.unread).toBe(false);
  });

  it("leaves out a Notification with no copy or no target", () => {
    expect(
      notificationRows(
        [item({ type: "something_new" }), item({ id: "n2", group: null })],
        "en",
        NOW,
      ),
    ).toEqual([]);
  });

  it("uses an icon for a linked history", () => {
    const [row] = notificationRows(
      [
        item({
          type: "history_linked",
          audience: "player",
          actor: null,
          group: null,
          gameCount: 3,
        }),
      ],
      "en",
      NOW,
    );
    expect(row?.leading).toEqual({ kind: "history" });
    expect(row?.path).toBe("/games?tab=history");
  });

  it("marks a row with the Game's sport ahead of the Group's", () => {
    const [row] = notificationRows(
      [
        item({
          type: "game_player_joined",
          game: {
            id: "game1",
            name: "Friday Football",
            format: "friendly_game",
            sport: "football",
            windowStart: new Date("2026-10-09T16:00:00.000Z"),
          },
        }),
      ],
      "en",
      NOW,
    );
    expect(row?.sport).toBe("football");
  });

  it("marks a Level row with the Level's sport and a Team row with the Team's", () => {
    const [level, team] = notificationRows(
      [
        item({
          type: "level_set",
          audience: "player",
          group: null,
          levelSet: { level: "72", levelBand: "C2", sport: "football" },
        }),
        item({
          id: "n2",
          type: "team_invite_received",
          audience: "player",
          group: null,
          team: { name: "Gooz FC", sport: "football" },
        }),
      ],
      "en",
      NOW,
    );
    expect(level?.sport).toBe("football");
    expect(team?.sport).toBe("football");
  });

  it("leaves an account row unmarked", () => {
    const [row] = notificationRows(
      [
        item({
          type: "history_linked",
          audience: "player",
          actor: null,
          group: null,
          gameCount: 3,
        }),
      ],
      "en",
      NOW,
    );
    expect(row?.sport).toBeNull();
  });

  it("reads a padel Level check verdict and its move, and opens the Game", () => {
    const closed = item({
      type: "performance_ratings_closed",
      audience: "player",
      actor: null,
      group: null,
      game: {
        id: "game1",
        name: "Thursday Padel",
        format: "friendly_game",
        windowStart: new Date("2026-10-08T16:00:00.000Z"),
      },
      levelCheckMove: {
        agreed: false,
        band: "C+",
        levelBefore: "3.10",
        levelAfter: "3.45",
      },
    });
    const [row] = notificationRows([closed], "en", NOW);
    expect(row?.path).toBe("/games/game1");
    expect(row?.subline).toBe("Players placed you at C+: level 3.10 to 3.45.");
    const [arabic] = notificationRows([closed], "ar", NOW);
    expect(arabic?.subline).toContain("C+");
    expect(arabic?.subline).toContain("3.45");
  });

  it("marks a score added and a Match not played with their own icons", () => {
    const game = {
      id: "game-1",
      name: null,
      format: "friendly",
      windowStart: NOW,
    };
    const rows = notificationRows(
      [
        item({ id: "n1", type: "score_added", audience: "player", game }),
        item({ id: "n2", type: "match_not_played", audience: "player", game }),
      ],
      "en",
      NOW,
    );
    expect(rows.map((row) => [row.leading.kind, row.path])).toEqual([
      ["score", "/games/game-1"],
      ["notPlayed", "/games/game-1"],
    ]);
  });
});
