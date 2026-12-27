import { bahrainDayFromToday } from "./bahrain-date.test-support";
import { describe, expect, it } from "vitest";

import { formatGameTimeWindow } from "./format-game-start";
import {
  formatFootballInviteShareMessage,
  formatGameInviteShareMessage,
  gameInviteClipboardText,
  waitingForApprovalNames,
} from "./game-invite-share-message";
import { formatLevelRangeLabel } from "./level-range";

const shortUrl = "https://app.example/g/A3F8K2PQ";

describe("formatGameInviteShareMessage", () => {
  it("writes the canonical English emoji roster with each Position, Open seats and the short join URL", () => {
    const windowStart = new Date("2026-11-16T16:00:00.000Z");
    const windowEnd = new Date("2026-11-16T17:00:00.000Z");
    const message = formatGameInviteShareMessage({
      venueName: "Padel Club",
      courtName: "Court 2",
      windowStart,
      windowEnd,
      sides: [
        {
          sideIndex: 1,
          left: { name: "Ada" },
          right: null,
        },
        {
          sideIndex: 2,
          left: { name: "Lin" },
          right: { name: "Sam" },
        },
      ],
      shortUrl,
      locale: "en",
    });

    expect(message).toBe(
      [
        "📍 Padel Club",
        "🎾 Court 2",
        "📅 Monday, 16 Nov",
        `🕗 ${formatGameTimeWindow(windowStart, windowEnd, windowStart, "en")}`,
        "",
        "👕 Team 1",
        "- Left: Ada",
        "- Right: Open",
        "",
        "👕 Team 2",
        "- Left: Lin",
        "- Right: Sam",
        "",
        "🔗 Join:",
        shortUrl,
      ].join("\n"),
    );
    expect(message).not.toContain("Court Court");
  });

  describe("day line", () => {
    const dayLine = (windowStart: Date, locale: "en" | "ar" = "en") =>
      formatGameInviteShareMessage({
        venueName: "Padel Club",
        courtName: null,
        windowStart,
        windowEnd: windowStart,
        sides: [],
        shortUrl,
        locale,
      }).split("\n")[1];

    it("writes the weekday and date, never Tonight or Tomorrow", () => {
      expect(dayLine(new Date("2026-11-16T16:00:00.000Z"))).toBe(
        "📅 Monday, 16 Nov",
      );
      expect(dayLine(new Date())).toMatch(/^📅 \w+day, \d{1,2} \w{3}$/);
    });

    it("keeps a midnight start on the evening before", () => {
      expect(dayLine(new Date("2026-11-16T21:00:00.000Z"))).toBe(
        "📅 Monday, 16 Nov",
      );
    });

    it("writes the weekday and date in Arabic", () => {
      expect(dayLine(new Date("2026-11-16T16:00:00.000Z"), "ar")).toBe(
        "📅 الاثنين، 16 نوفمبر",
      );
    });
  });

  it("omits the court line when the Match has no Court", () => {
    const windowStart = new Date();
    const message = formatGameInviteShareMessage({
      venueName: "Padel Club",
      courtName: null,
      windowStart,
      windowEnd: windowStart,
      sides: [],
      shortUrl,
      locale: "en",
    });
    expect(message).not.toContain("🎾");
    expect(message.startsWith("📍 Padel Club\n📅 ")).toBe(true);
    expect(message).toContain("- Left: Open");
    expect(message).toContain("- Right: Open");
    expect(message).toContain(shortUrl);
  });

  it("opens with the Game's name", () => {
    const windowStart = new Date();
    const message = formatGameInviteShareMessage({
      gameName: "  Thursday Smash ",
      venueName: "Padel Club",
      courtName: null,
      windowStart,
      windowEnd: windowStart,
      sides: [],
      shortUrl,
      locale: "en",
    });
    expect(message.startsWith("Thursday Smash\n\n📍 Padel Club\n")).toBe(true);
  });

  it("skips a blank Game name", () => {
    const windowStart = new Date();
    const message = formatGameInviteShareMessage({
      gameName: "   ",
      venueName: "Padel Club",
      courtName: null,
      windowStart,
      windowEnd: windowStart,
      sides: [],
      shortUrl,
      locale: "en",
    });
    expect(message.startsWith("📍 Padel Club\n")).toBe(true);
  });
});

describe("Level range and waiting list", () => {
  it("adds the Level range under the time and lists the waiting list before the join link", () => {
    const windowStart = bahrainDayFromToday(0, 19);
    const message = formatGameInviteShareMessage({
      venueName: "Padel Club",
      courtName: null,
      windowStart,
      windowEnd: windowStart,
      sides: [],
      shortUrl,
      levelMinTenths: 21,
      levelMaxTenths: 34,
      waitlist: [{ name: "Noor" }, { name: " " }, { name: "Omar" }],
      locale: "en",
    });
    const lines = message.split("\n");
    expect(lines[3]).toBe(
      `📊 Level: ${formatLevelRangeLabel(21, 34, "en") ?? ""}`,
    );
    expect(message).toContain(
      "- Right: Open\n\n⏳ Waiting list\n1- Noor\n2- Omar\n\n🔗 Join:",
    );
  });

  it("lists who is waiting for approval after the waiting list, on every roster", () => {
    const windowStart = bahrainDayFromToday(0, 19);
    const base = {
      venueName: "Padel Club",
      courtName: null,
      windowStart,
      windowEnd: windowStart,
      sides: [],
      shortUrl,
      waitlist: [{ name: "Noor" }],
      waitingForApproval: waitingForApprovalNames([
        { user: { name: "Sami" }, partner: null },
        { user: { name: "Sara" }, partner: { name: "Maha" } },
        { user: { name: null }, partner: null },
      ]),
    };
    const block =
      "⏳ Waiting list\n1- Noor\n\n🙋 Waiting for approval\n1- Sami\n2- Sara\n3- Maha\n\n🔗 Join:";
    expect(formatGameInviteShareMessage({ ...base, locale: "en" })).toContain(
      block,
    );
    expect(
      formatFootballInviteShareMessage(
        { ...base, locale: "en" },
        { sideSize: 5, playersAllowed: 10, players: [] },
      ),
    ).toContain(block);
    expect(formatGameInviteShareMessage({ ...base, locale: "ar" })).toContain(
      "🙋 بانتظار الموافقة\n1- Sami\n",
    );
  });

  it("leaves out who is waiting for approval when nobody is", () => {
    expect(waitingForApprovalNames(undefined)).toEqual([]);
    const message = formatGameInviteShareMessage({
      venueName: "Padel Club",
      courtName: null,
      windowStart: new Date(),
      windowEnd: new Date(),
      sides: [],
      shortUrl,
      waitingForApproval: [],
      locale: "en",
    });
    expect(message).not.toContain("🙋");
  });

  it("leaves out the Level and waiting list when the Game has neither", () => {
    const message = formatGameInviteShareMessage({
      venueName: "Padel Club",
      courtName: null,
      windowStart: new Date(),
      windowEnd: new Date(),
      sides: [],
      shortUrl,
      waitlist: [],
      locale: "en",
    });
    expect(message).not.toContain("📊");
    expect(message).not.toContain("⏳");
  });

  it("lists the waiting list after the keepers for a football Friendly game", () => {
    const message = formatFootballInviteShareMessage(
      {
        venueName: "Pitch Club",
        courtName: null,
        windowStart: new Date(),
        windowEnd: new Date(),
        sides: [],
        shortUrl,
        levelMinTenths: 28,
        levelMaxTenths: null,
        waitlist: [{ name: "Zed" }],
        locale: "ar",
      },
      { sideSize: null, playersAllowed: null, players: [] },
    );
    expect(message).toContain(
      `📊 المستوى: ${formatLevelRangeLabel(28, null, "ar") ?? ""}`,
    );
    expect(message).toContain(
      "🧤 حراس المرمى\n1-\n2-\n\n⏳ قائمة الانتظار\n1- Zed\n\n🔗 انضم:",
    );
  });
});

describe("gameInviteClipboardText", () => {
  it("copies the roster only for an individual Friendly game", () => {
    const roster = {
      venueName: "Padel Club",
      courtName: null as string | null,
      windowStart: new Date(),
      windowEnd: new Date(),
      sides: [],
      shortUrl,
      locale: "en" as const,
    };
    expect(
      gameInviteClipboardText({
        format: "friendly_game",
        registrationMode: "individual",
        shortUrl,
        roster,
      }),
    ).toContain("👕 Team 1");
    expect(
      gameInviteClipboardText({
        format: "americano",
        registrationMode: "individual",
        shortUrl,
        roster,
      }),
    ).toBe(shortUrl);
    expect(
      gameInviteClipboardText({
        format: "friendly_game",
        registrationMode: "team_only",
        shortUrl,
        roster,
      }),
    ).toBe(shortUrl);
    expect(
      gameInviteClipboardText({
        format: "friendly_tournament",
        registrationMode: "team_only",
        shortUrl,
        roster,
      }),
    ).toBe(shortUrl);
  });

  it("copies every Team of an individual Friendly tournament in the Friendly game layout", () => {
    const windowStart = new Date("2026-11-16T16:00:00.000Z");
    const windowEnd = new Date("2026-11-16T19:00:00.000Z");
    const message = gameInviteClipboardText({
      format: "friendly_tournament",
      registrationMode: "individual",
      shortUrl,
      roster: {
        gameName: "Friday Cup",
        venueName: "Padel Club",
        courtName: "Court 2",
        windowStart,
        windowEnd,
        sides: [
          { sideIndex: 3, left: null, right: null },
          { sideIndex: 1, left: { name: "Ada" }, right: { name: "Lin" } },
          { sideIndex: 2, left: { name: "Sam" }, right: null },
        ],
        shortUrl,
        locale: "en",
      },
    });

    expect(message).toBe(
      [
        "Friday Cup",
        "",
        "📍 Padel Club",
        "📅 Monday, 16 Nov",
        `🕗 ${formatGameTimeWindow(windowStart, windowEnd, windowStart, "en")}`,
        "",
        "👕 Team 1",
        "- Left: Ada",
        "- Right: Lin",
        "",
        "👕 Team 2",
        "- Left: Sam",
        "- Right: Open",
        "",
        "👕 Team 3",
        "- Left: Open",
        "- Right: Open",
        "",
        "🔗 Join:",
        shortUrl,
      ].join("\n"),
    );
  });

  it("copies an Americano as one numbered player list up to its seats, with no Teams or Court", () => {
    const windowStart = new Date("2026-11-16T05:00:00.000Z");
    const windowEnd = new Date("2026-11-16T08:00:00.000Z");
    const message = gameInviteClipboardText({
      format: "friendly_tournament",
      tournamentShape: "americano",
      registrationMode: "individual",
      shortUrl,
      roster: {
        gameName: "Saturday Americano",
        venueName: "Padel Club",
        courtName: "Court 2",
        windowStart,
        windowEnd,
        sides: [],
        shortUrl,
        americano: {
          playersAllowed: 8,
          players: [{ name: "Ada" }, { name: " " }, { name: "Lin" }],
        },
        waitlist: [{ name: "Noor" }],
        locale: "en",
      },
    });

    expect(message).toBe(
      [
        "Saturday Americano",
        "",
        "📍 Padel Club",
        "📅 Monday, 16 Nov",
        `🕗 ${formatGameTimeWindow(windowStart, windowEnd, windowStart, "en")}`,
        "",
        "👕 Players",
        "1- Ada",
        "2- Lin",
        "3-",
        "4-",
        "5-",
        "6-",
        "7-",
        "8-",
        "",
        "⏳ Waiting list",
        "1- Noor",
        "",
        "🔗 Join:",
        shortUrl,
      ].join("\n"),
    );
  });

  it("copies just the named link for an Americano without its player list", () => {
    expect(
      gameInviteClipboardText({
        format: "friendly_tournament",
        tournamentShape: "americano",
        registrationMode: "individual",
        shortUrl,
        roster: {
          gameName: "Saturday Americano",
          venueName: "Padel Club",
          courtName: null,
          windowStart: new Date(),
          windowEnd: new Date(),
          sides: [{ sideIndex: 1, left: null, right: null }],
          shortUrl,
          locale: "en",
        },
      }),
    ).toBe(`Saturday Americano\n${shortUrl}`);
  });

  it("copies the football details with players and keepers listed apart for a football Friendly game", () => {
    const windowStart = new Date("2026-11-16T17:00:00.000Z");
    const windowEnd = new Date("2026-11-16T18:00:00.000Z");
    const message = gameInviteClipboardText({
      format: "friendly_game",
      sport: "football",
      registrationMode: "individual",
      shortUrl,
      roster: {
        venueName: "Pitch Club",
        courtName: "Pitch 1",
        windowStart,
        windowEnd,
        sides: [],
        shortUrl,
        football: {
          sideSize: 2,
          playersAllowed: 6,
          players: [
            { name: "Ada", role: "outfield" },
            { name: "Kai", role: "keeper" },
            { name: "Lin", role: "outfield" },
          ],
        },
        locale: "en",
      },
    });

    expect(message).toBe(
      [
        "📍 Pitch Club",
        "⚽ Pitch 1",
        "📅 Monday, 16 Nov",
        `🕗 ${formatGameTimeWindow(windowStart, windowEnd, windowStart, "en")}`,
        "👥 2-a-side",
        "",
        "👕 Players",
        "1- Ada",
        "2- Lin",
        "3-",
        "4-",
        "",
        "🧤 Keepers",
        "1- Kai",
        "2-",
        "",
        "🔗 Join:",
        shortUrl,
      ].join("\n"),
    );
  });

  it("lists every football player when there is no cap", () => {
    const message = formatFootballInviteShareMessage(
      {
        venueName: "Pitch Club",
        courtName: null,
        windowStart: new Date(),
        windowEnd: new Date(),
        sides: [],
        shortUrl,
        locale: "en",
      },
      { sideSize: null, playersAllowed: null, players: [{ name: "Ada" }] },
    );
    expect(message).not.toContain("⚽");
    expect(message).not.toContain("👥");
    expect(message).toContain(
      "👕 Players\n1- Ada\n\n🧤 Keepers\n1-\n2-\n\n🔗 Join:",
    );
  });

  it("copies just the link for a football Friendly game without its player list", () => {
    expect(
      gameInviteClipboardText({
        format: "friendly_game",
        sport: "football",
        registrationMode: "individual",
        shortUrl,
        roster: {
          venueName: "Pitch Club",
          courtName: null,
          windowStart: new Date(),
          windowEnd: new Date(),
          sides: [],
          shortUrl,
          locale: "en",
        },
      }),
    ).toBe(shortUrl);
  });

  it("puts the Game name above the link when only the link is copied", () => {
    expect(
      gameInviteClipboardText({
        format: "friendly_game",
        sport: "football",
        registrationMode: "individual",
        shortUrl,
        roster: {
          gameName: "Friday Five",
          venueName: "Pitch Club",
          courtName: null,
          windowStart: new Date(),
          windowEnd: new Date(),
          sides: [],
          shortUrl,
          locale: "en",
        },
      }),
    ).toBe(`Friday Five\n${shortUrl}`);
  });
});

describe("Arabic share message", () => {
  it("writes the roster lines in Arabic", () => {
    const windowStart = bahrainDayFromToday(0, 19);
    const message = formatGameInviteShareMessage({
      venueName: "Padel Club",
      courtName: null,
      windowStart,
      windowEnd: windowStart,
      sides: [{ sideIndex: 1, left: { name: "Ada" }, right: null }],
      shortUrl,
      locale: "ar",
    });
    expect(message).toContain("👕 الفريق 1\n- يسار: Ada\n- يمين: شاغر");
    expect(message).toContain("🔗 انضم:");
  });
});
