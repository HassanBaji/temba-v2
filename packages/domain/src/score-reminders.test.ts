import assert from "node:assert/strict";
import { describe, it } from "vitest";

import { notificationDaySections } from "./notification-days";
import {
  homeEndedLabel,
  homeScorePromptLine,
  homeScorePromptOpen,
  notificationsRemindersView,
  scoreReminderRows,
  type ScoreReminder,
} from "./score-reminders";

/** Sat 26 Dec 2026, 10:00 PM in Bahrain. */
const ENDED = new Date("2026-12-26T19:00:00.000Z");
const HOUR = 60 * 60 * 1000;

function after(hours: number, from = ENDED) {
  return new Date(from.getTime() + hours * HOUR);
}

function reminder(overrides: Partial<ScoreReminder> = {}): ScoreReminder {
  return {
    matchId: "match-1",
    gameId: "game-1",
    sport: "padel",
    startsAt: "2026-12-26T17:30:00.000Z",
    endedAt: ENDED,
    venueName: "World Padel Academy",
    partners: ["Khalid Jassim"],
    opponents: ["Ahmed Bader", "Dana Ali"],
    ...overrides,
  };
}

describe("Home's score prompt", () => {
  it("is open for 24 hours after the Game ends", () => {
    assert.equal(homeScorePromptOpen(ENDED, after(0)), true);
    assert.equal(homeScorePromptOpen(ENDED, after(23.99)), true);
    assert.equal(homeScorePromptOpen(ENDED, after(24)), false);
  });

  it("says how long ago the Game ended", () => {
    assert.equal(homeEndedLabel(ENDED, after(0), "en"), "Just ended");
    assert.equal(
      homeEndedLabel(ENDED, after(0.5), "en"),
      "Ended 30 minutes ago",
    );
    assert.equal(homeEndedLabel(ENDED, after(1), "en"), "Ended 1 hour ago");
    assert.equal(homeEndedLabel(ENDED, after(23), "en"), "Ended 23 hours ago");
    assert.equal(homeEndedLabel(ENDED, after(2), "ar"), "انتهت قبل ساعتين");
  });

  it("says when Home moves on, then counts the last hour", () => {
    assert.equal(
      homeScorePromptLine(ENDED, after(1), "en"),
      "On Home until tomorrow, 10:00 PM. After that it waits in Reminders.",
    );
    assert.equal(
      homeScorePromptLine(ENDED, after(12), "en"),
      "On Home until 10:00 PM today. After that it waits in Reminders.",
    );
    assert.equal(
      homeScorePromptLine(ENDED, after(23), "en"),
      "On Home for 1 more hour. After that it waits in Reminders.",
    );
    assert.equal(
      homeScorePromptLine(ENDED, after(23.5), "en"),
      "On Home for 30 more minutes. After that it waits in Reminders.",
    );
  });
});

describe("Score reminders", () => {
  it("reads as the Game, who played and how long it has waited", () => {
    const [row] = scoreReminderRows([reminder()], after(30), "en");
    assert.deepEqual(row, {
      key: "match-1",
      gameId: "game-1",
      matchId: "match-1",
      sport: "padel",
      when: "Sat 26 Dec, 8:30 PM at World Padel Academy",
      who: "You and Khalid J v Ahmed B and Dana A",
      age: "1d",
    });
  });

  it("shortens a football side to its first name and a count", () => {
    const [row] = scoreReminderRows(
      [
        reminder({
          partners: ["Khalid Jassim", "Omar Said"],
          opponents: ["Ahmed Bader", "Dana Ali", "Yousif Noor"],
          venueName: null,
        }),
      ],
      after(3),
      "en",
    );
    assert.equal(row?.who, "You and 2 more v Ahmed B and 2 more");
    assert.equal(row?.when, "Sat 26 Dec, 8:30 PM");
    assert.equal(row?.age, "3h");
  });

  it("shows the newest two under the full count and links to the rest", () => {
    const reminders = [3, 1, 5, 2, 4].map((daysAgo) =>
      reminder({
        matchId: `match-${daysAgo}`,
        endedAt: after(-24 * daysAgo),
      }),
    );
    const view = notificationsRemindersView(reminders, ENDED, "en");
    assert.equal(view.countLabel, "5 waiting on you");
    assert.deepEqual(
      view.rows.map((row) => row.key),
      ["match-1", "match-2"],
    );
    assert.deepEqual(view.more, {
      label: "See all 5 reminders",
      countLabel: "3 more",
    });
  });

  it("has no footer at two and no section at none", () => {
    const two = [reminder(), reminder({ matchId: "match-2" })];
    assert.equal(notificationsRemindersView(two, after(1), "en").more, null);
    assert.equal(notificationsRemindersView([], after(1), "en").visible, false);
  });
});

describe("notificationDaySections", () => {
  it("groups by the product day and leaves out empty days", () => {
    const now = new Date("2026-12-27T06:00:00.000Z");
    const items = [
      { id: "a", createdAt: "2026-12-27T05:00:00.000Z" },
      { id: "b", createdAt: "2026-12-26T21:30:00.000Z" },
      { id: "c", createdAt: "2026-12-20T09:00:00.000Z" },
    ];
    assert.deepEqual(
      notificationDaySections(items, "en", now).map((section) => [
        section.title,
        section.items.map((item) => item.id),
      ]),
      [
        ["Today", ["a", "b"]],
        ["Earlier", ["c"]],
      ],
    );
  });
});
