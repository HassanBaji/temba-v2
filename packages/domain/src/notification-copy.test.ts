import { bahrainDate } from "./bahrain-date.test-support";
import assert from "node:assert/strict";
import { isolate } from "@repo/i18n/bidi";
import { describe, expect, it } from "vitest";

import {
  formatNotificationTime,
  invitesWaitingLabel,
  notificationCopy,
  type NotificationCopyInput,
  notificationAge,
  notificationGroupLabel,
} from "./notification-copy";

const NOW = bahrainDate(2026, 9, 10, 9, 0, 0);

describe("notificationCopy", () => {
  it("renders a Group join for an admin with the actor and Group in bold", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "group_member_joined",
          audience: "admin",
          actor: { name: "Sara" },
          group: { name: "Night Crew" },
        },
        "en",
      ),
      {
        title: [
          { text: "Sara", strong: true },
          { text: " joined ", strong: false },
          { text: "Night Crew", strong: true },
        ],
        subline: null,
      },
    );
  });

  it("falls back to Someone for a deleted actor and Untitled Group for a nameless Group", () => {
    const copy = notificationCopy(
      {
        type: "group_member_joined",
        audience: "admin",
        actor: null,
        group: { name: null },
      },
      "en",
    );
    assert.equal(
      copy?.title.map((part) => part.text).join(""),
      "Someone joined Untitled Group",
    );
  });

  it("returns null for a type or audience it does not know", () => {
    assert.equal(
      notificationCopy(
        {
          type: "something_new",
          audience: "admin",
          actor: null,
          group: null,
        },
        "en",
      ),
      null,
    );
    assert.equal(
      notificationCopy(
        {
          type: "group_member_joined",
          audience: "spectator",
          actor: null,
          group: null,
        },
        "en",
      ),
      null,
    );
  });
});

describe("notificationCopy for a Game join", () => {
  const game = {
    name: "Thursday Padel",
    format: "friendly_game",
    windowStart: bahrainDate(2026, 9, 8, 19, 0, 0),
  };

  function join(item: Partial<NotificationCopyInput>) {
    return notificationCopy(
      {
        type: "game_player_joined",
        audience: "admin",
        actor: { name: "Sara" },
        group: { name: "Night Crew" },
        game,
        ...item,
      },
      "en",
    );
  }

  function titleText(item: Partial<NotificationCopyInput>) {
    return join(item)
      ?.title.map((part) => part.text)
      .join("");
  }

  it("names the User who joined and the Game in bold", () => {
    assert.deepEqual(join({}), {
      title: [
        { text: "Sara", strong: true },
        { text: " joined ", strong: false },
        { text: "Thursday Padel", strong: true },
      ],
      subline: null,
    });
  });

  it("names both Users of a pair", () => {
    assert.deepEqual(join({ partner: { name: "Omar" } })?.title, [
      { text: "Sara", strong: true },
      { text: " and ", strong: false },
      { text: "Omar", strong: true },
      { text: " joined ", strong: false },
      { text: "Thursday Padel", strong: true },
    ]);
  });

  it("names a Team instead of its members", () => {
    assert.equal(
      titleText({ partner: { name: "Omar" }, team: { name: "Smash Bros" } }),
      "Smash Bros joined Thursday Padel",
    );
  });

  it("names both members of an unnamed Team", () => {
    assert.equal(
      titleText({ partner: { name: "Omar" }, team: { name: null } }),
      "Sara and Omar joined Thursday Padel",
    );
  });

  it("says the User came off the Waitlist on a promotion", () => {
    assert.deepEqual(join({ viaWaitlist: true })?.title, [
      { text: "Sara", strong: true },
      { text: " came off the Waitlist into ", strong: false },
      { text: "Thursday Padel", strong: true },
    ]);
  });

  it("falls back to the format and day for a Game with no name", () => {
    assert.equal(
      titleText({ game: { ...game, name: null } }),
      "Sara joined Friendly game · Thu 8 Oct",
    );
    assert.equal(
      titleText({ game: { ...game, name: null, windowStart: null } }),
      "Sara joined Friendly game",
    );
  });

  it("falls back to Someone for a deleted actor", () => {
    assert.equal(titleText({ actor: null }), "Someone joined Thursday Padel");
  });

  it("returns null without a Game or for another audience", () => {
    assert.equal(join({ game: null }), null);
    assert.equal(join({ audience: "player" }), null);
  });
});

describe("notificationCopy for a Game leave", () => {
  const game = {
    name: "Thursday Padel",
    format: "friendly_tournament",
    windowStart: bahrainDate(2026, 9, 8, 19, 0, 0),
  };

  function left(item: Partial<NotificationCopyInput>) {
    return notificationCopy(
      {
        type: "game_player_left",
        audience: "admin",
        actor: { name: "Sara" },
        group: { name: "Night Crew" },
        game,
        ...item,
      },
      "en",
    );
  }

  it("names the User who left and the Game in bold", () => {
    assert.deepEqual(left({}), {
      title: [
        { text: "Sara", strong: true },
        { text: " left ", strong: false },
        { text: "Thursday Padel", strong: true },
      ],
      subline: null,
    });
  });

  it("names the partner who was removed with the leaver", () => {
    assert.deepEqual(left({ partner: { name: "Omar" } })?.title, [
      { text: "Sara", strong: true },
      { text: " left ", strong: false },
      { text: "Thursday Padel", strong: true },
      { text: ". ", strong: false },
      { text: "Omar", strong: true },
      { text: " was removed with them", strong: false },
    ]);
  });

  it("falls back to Someone and to the format and day", () => {
    assert.equal(
      left({ actor: null, game: { ...game, name: null } })
        ?.title.map((part) => part.text)
        .join(""),
      "Someone left Social · Thu 8 Oct",
    );
  });

  it("returns null without a Game or for another audience", () => {
    assert.equal(left({ game: null }), null);
    assert.equal(left({ audience: "player" }), null);
  });
});

describe("notificationCopy for an Organizer's add", () => {
  const game = {
    name: "Thursday Padel",
    format: "friendly_game",
    windowStart: bahrainDate(2026, 9, 8, 19, 0, 0),
  };

  it("tells a player an Organizer seated them", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "game_seated_by_organizer",
          audience: "player",
          actor: { name: "Sara" },
          group: { name: "Night Crew" },
          game,
        },
        "en",
      ),
      {
        title: [
          { text: "Sara", strong: true },
          { text: " added you to ", strong: false },
          { text: "Thursday Padel", strong: true },
        ],
        subline: null,
      },
    );
    assert.equal(
      notificationCopy(
        {
          type: "game_seated_by_organizer",
          audience: "admin",
          actor: { name: "Sara" },
          group: null,
          game,
        },
        "en",
      ),
      null,
    );
  });

  it("tells a Player the Organizer moved them to the Waitlist", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "game_moved_to_waitlist",
          audience: "player",
          actor: { name: "Sara" },
          group: { name: "Night Crew" },
          game,
        },
        "en",
      ),
      {
        title: [
          { text: "Sara", strong: true },
          { text: " lowered the players on ", strong: false },
          { text: "Thursday Padel", strong: true },
          {
            text: ". You're on the Waitlist and get your spot back when one opens",
            strong: false,
          },
        ],
        subline: null,
      },
    );
  });

  it("tells a tournament player the Organizer lowered the teams", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "game_moved_to_waitlist",
          audience: "player",
          actor: { name: "Sara" },
          group: { name: "Night Crew" },
          game: { ...game, format: "friendly_tournament" },
        },
        "en",
      ).title[1],
      { text: " lowered the teams on ", strong: false },
    );
  });

  it("tells a Player the Organizer changed the teams", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "game_team_changed",
          audience: "player",
          actor: { name: "Sara" },
          group: { name: "Night Crew" },
          game,
        },
        "en",
      ),
      {
        title: [
          { text: "Sara", strong: true },
          { text: " changed the teams on ", strong: false },
          { text: "Thursday Padel", strong: true },
          { text: ". See where you play now", strong: false },
        ],
        subline: null,
      },
    );
  });
});

describe("notificationCopy for a claimed history", () => {
  function linked(item: Partial<NotificationCopyInput>) {
    return notificationCopy(
      {
        type: "history_linked",
        audience: "player",
        actor: null,
        group: null,
        gameCount: 3,
        ...item,
      },
      "en",
    );
  }

  it("tells the claimer how many Games were linked", () => {
    assert.deepEqual(linked({}), {
      title: [
        { text: "We linked ", strong: false },
        { text: "3 Games", strong: true },
        { text: " played under your number", strong: false },
      ],
      subline: null,
    });
    assert.equal(
      linked({ gameCount: 1 })
        ?.title.map((part) => part.text)
        .join(""),
      "We linked 1 Game played under your number",
    );
  });

  it("returns null without a Game count or for another audience", () => {
    assert.equal(linked({ gameCount: null }), null);
    assert.equal(linked({ gameCount: 0 }), null);
    assert.equal(linked({ audience: "admin" }), null);
  });
});

describe("notificationCopy for a Finished Game", () => {
  const game = {
    name: "Thursday Padel",
    format: "friendly_tournament",
    windowStart: bahrainDate(2026, 9, 8, 19, 0, 0),
  };

  function finished(item: Partial<NotificationCopyInput>) {
    return notificationCopy(
      {
        type: "game_finished",
        audience: "admin",
        actor: null,
        group: { name: "Night Crew" },
        game,
        ...item,
      },
      "en",
    );
  }

  it("tells an admin that every Match is in", () => {
    assert.deepEqual(finished({}), {
      title: [
        { text: "Thursday Padel", strong: true },
        { text: " has finished", strong: false },
      ],
      subline: "Every Match is in.",
    });
  });

  it("points a player to their results", () => {
    assert.deepEqual(finished({ audience: "player" }), {
      title: [
        { text: "Thursday Padel", strong: true },
        { text: " has finished", strong: false },
      ],
      subline: "See your results.",
    });
  });

  it("asks a player for their marks while the Marks window is open", () => {
    const marksClosesAt = bahrainDate(2026, 10, 6, 19, 0, 0);
    assert.equal(
      finished({ audience: "player", game: { ...game, marksClosesAt } })
        ?.subline,
      "Give your marks before Fri 7:00 PM.",
    );
    assert.equal(
      notificationCopy(
        {
          type: "game_finished",
          audience: "player",
          actor: null,
          group: null,
          game: { ...game, marksClosesAt },
        },
        "ar",
      )?.subline,
      "امنح أوسمتك قبل الجمعة 7:00 م.",
    );
    assert.equal(
      finished({ game: { ...game, marksClosesAt } })?.subline,
      "Every Match is in.",
    );
    assert.equal(
      finished({ audience: "player", game: { ...game, marksClosesAt: null } })
        ?.subline,
      "See your results.",
    );
  });

  it("falls back to the format and day for a Game with no name", () => {
    assert.equal(
      finished({ game: { ...game, name: null, format: "friendly_game" } })
        ?.title.map((part) => part.text)
        .join(""),
      "Friendly game · Thu 8 Oct has finished",
    );
  });

  it("returns null without a Game or for an audience it does not know", () => {
    assert.equal(finished({ game: null }), null);
    assert.equal(finished({ audience: "spectator" }), null);
  });
});

describe("notificationCopy for a received mark", () => {
  const game = {
    name: "Thursday Padel",
    format: "friendly_game",
    windowStart: bahrainDate(2026, 9, 8, 19, 0, 0),
  };

  function received(
    item: Partial<NotificationCopyInput>,
    locale: "en" | "ar" = "en",
  ) {
    return notificationCopy(
      {
        type: "mark_received",
        audience: "player",
        actor: { name: "Ali" },
        group: null,
        game,
        markKind: "dynamo",
        ...item,
      },
      locale,
    );
  }

  it("names the giver, the mark and the Game", () => {
    assert.deepEqual(received({}), {
      title: [
        { text: "Ali", strong: true },
        { text: " gave you ", strong: false },
        { text: "Dynamo", strong: true },
        { text: " on ", strong: false },
        { text: "Thursday Padel", strong: true },
      ],
      subline: null,
    });
  });

  it("reads in Arabic with the set's Arabic name", () => {
    assert.deepEqual(
      received({}, "ar")?.title.map((part) => part.text),
      [
        "منحك ",
        isolate("Ali"),
        " وسام ",
        "الدينامو",
        " في ",
        isolate("Thursday Padel"),
      ],
    );
  });

  it("returns null without a Game, a known kind, or the player audience", () => {
    assert.equal(received({ game: null }), null);
    assert.equal(received({ markKind: null }), null);
    assert.equal(received({ markKind: "mvp" }), null);
    assert.equal(received({ audience: "admin" }), null);
  });
});

describe("notificationCopy for the MVP", () => {
  const game = {
    name: "Thursday Padel",
    format: "friendly_game",
    windowStart: bahrainDate(2026, 9, 8, 19, 0, 0),
  };

  function mvp(
    item: Partial<NotificationCopyInput>,
    locale: "en" | "ar" = "en",
  ) {
    return notificationCopy(
      {
        type: "mvp_decided",
        audience: "player",
        actor: { name: "Yousif" },
        group: null,
        game,
        ...item,
      },
      locale,
    );
  }

  it("names the MVP and the Game to the other players", () => {
    assert.deepEqual(mvp({}), {
      title: [
        { text: "Yousif", strong: true },
        { text: " is the MVP of ", strong: false },
        { text: "Thursday Padel", strong: true },
      ],
      subline: null,
    });
    assert.deepEqual(
      mvp({}, "ar")?.title.map((part) => part.text),
      [isolate("Yousif"), " نجم مباراة ", isolate("Thursday Padel")],
    );
  });

  it("tells the MVP it is them", () => {
    assert.equal(
      mvp({ actorIsRecipient: true })
        ?.title.map((part) => part.text)
        .join(""),
      "You’re the MVP of Thursday Padel",
    );
    assert.equal(
      mvp({ actorIsRecipient: true }, "ar")
        ?.title.map((part) => part.text)
        .join(""),
      `أنت نجم مباراة ${isolate("Thursday Padel")}`,
    );
  });

  it("asks the Organizers to break a tied vote", () => {
    for (const locale of ["en", "ar"] as const) {
      const copy = notificationCopy(
        {
          type: "mvp_tie_break",
          audience: "admin",
          actor: null,
          group: null,
          game,
        },
        locale,
      );
      assert.notEqual(copy, null);
    }
    assert.equal(
      notificationCopy(
        {
          type: "mvp_tie_break",
          audience: "admin",
          actor: null,
          group: null,
          game,
        },
        "en",
      )
        ?.title.map((part) => part.text)
        .join(""),
      "Tied vote on Thursday Padel. Pick the MVP.",
    );
  });

  it("asks the Organizer to rate the players once ratings open", () => {
    const open = (audience: "admin" | "player", locale: "en" | "ar" = "en") =>
      notificationCopy(
        {
          type: "performance_ratings_open",
          audience,
          actor: null,
          group: null,
          game,
        },
        locale,
      );
    assert.equal(
      open("admin")
        ?.title.map((part) => part.text)
        .join(""),
      "Rate the players of Thursday Padel",
    );
    assert.equal(
      open("admin")?.subline,
      "Score everyone 1 to 10 within 24 hours. Points move when you submit.",
    );
    assert.notEqual(open("admin", "ar"), null);
    assert.equal(
      open("player")
        ?.title.map((part) => part.text)
        .join(""),
      "Rate the players of Thursday Padel",
    );
    assert.equal(
      open("player")?.subline,
      "Score your teammates and, if you want, opponents, within 24 hours. Nobody sees who gave what.",
    );
    assert.notEqual(
      open("player", "ar")?.subline,
      open("admin", "ar")?.subline,
    );
  });

  it("tells an Operator who disputed which result, with the note", () => {
    const raised = notificationCopy(
      {
        type: "match_dispute_raised",
        audience: "admin",
        actor: { name: "Diego" },
        group: null,
        game,
        dispute: { status: "open", note: "It finished 4–3" },
      },
      "en",
    );
    assert.equal(
      raised?.title.map((part) => part.text).join(""),
      "Diego disputed the result of Thursday Padel",
    );
    assert.equal(raised?.subline, "It finished 4–3");
  });

  it("tells the player and the Organizers how an Operator decided", () => {
    const decided = (
      status: string,
      actorIsRecipient: boolean,
      locale: "en" | "ar" = "en",
    ) =>
      notificationCopy(
        {
          type: "match_dispute_decided",
          audience: actorIsRecipient ? "player" : "admin",
          actor: { name: "Diego" },
          actorIsRecipient,
          group: null,
          game,
          dispute: { status, note: "It finished 4–3" },
        },
        locale,
      );
    const text = (copy: ReturnType<typeof decided>) =>
      copy?.title.map((part) => part.text).join("");
    assert.equal(
      text(decided("upheld", true)),
      "Temba upheld your dispute on Thursday Padel",
    );
    assert.equal(
      decided("upheld", true)?.subline,
      "The score is open again. Enter the right one.",
    );
    assert.equal(
      text(decided("dismissed", false)),
      "Temba dismissed Diego’s dispute on Thursday Padel",
    );
    assert.equal(decided("dismissed", false)?.subline, "The result stands.");
    assert.notEqual(decided("upheld", false, "ar"), null);
    assert.equal(decided("open", true), null);
  });

  it("tells the player an Organizer reopened the score their dispute was on", () => {
    const superseded = (locale: "en" | "ar") =>
      notificationCopy(
        {
          type: "match_dispute_decided",
          audience: "player",
          actor: { name: "Omar" },
          actorIsRecipient: false,
          group: null,
          game,
          dispute: { status: "superseded", note: "It finished 4–3" },
        },
        locale,
      );
    assert.equal(
      superseded("en")
        ?.title.map((part) => part.text)
        .join(""),
      "Omar reopened the score of Thursday Padel",
    );
    assert.equal(
      superseded("en")?.subline,
      "Your dispute is closed. If the new result is wrong too, you can dispute it.",
    );
    assert.notEqual(superseded("ar"), null);
  });

  it("tells a player their points move once ratings close, never their rating", () => {
    const closed = (locale: "en" | "ar" = "en") =>
      notificationCopy(
        {
          type: "performance_ratings_closed",
          audience: "player",
          actor: null,
          group: null,
          game,
          tier: {
            bandAfter: "kanaad",
            pointsBefore: 1201,
            pointsAfter: 1219,
            delta: 18,
            reason: null,
            note: null,
          },
        },
        locale,
      );
    assert.equal(
      closed()
        ?.title.map((part) => part.text)
        .join(""),
      "Ratings are in for Thursday Padel",
    );
    assert.equal(closed()?.subline, "Tier points +18, now 1,219.");
    assert.notEqual(closed("ar"), null);
    assert.equal(
      notificationCopy(
        {
          type: "performance_ratings_closed",
          audience: "player",
          actor: null,
          group: null,
          game,
          tier: null,
        },
        "en",
      ),
      null,
    );
  });

  it("tells a player their OVR move once ratings close on a Match that counts, never their rating", () => {
    const closed = (locale: "en" | "ar" = "en") =>
      notificationCopy(
        {
          type: "performance_ratings_closed",
          audience: "player",
          actor: null,
          group: null,
          game,
          tier: null,
          ovrMove: { before: 74.2, after: 75 },
        },
        locale,
      );
    assert.equal(
      closed()
        ?.title.map((part) => part.text)
        .join(""),
      "Ratings are in for Thursday Padel",
    );
    assert.equal(closed()?.subline, "OVR +0.8, now 75.");
    assert.match(closed("ar")?.subline ?? "", /OVR/);
  });

  it("tells a padel player their Level check, and nothing without one", () => {
    const closed = (
      levelCheckMove: {
        agreed: boolean;
        band: string;
        levelBefore: string;
        levelAfter: string;
      } | null,
      locale: "en" | "ar" = "en",
    ) =>
      notificationCopy(
        {
          type: "performance_ratings_closed",
          audience: "player",
          actor: null,
          group: null,
          game,
          tier: null,
          ovrMove: null,
          levelCheckMove,
        },
        locale,
      );
    const placed = {
      agreed: false,
      band: "C",
      levelBefore: "2.45",
      levelAfter: "2.61",
    };
    assert.equal(
      closed(placed)?.subline,
      "Players placed you at C: level 2.45 to 2.61.",
    );
    assert.equal(
      closed({
        agreed: true,
        band: "C-",
        levelBefore: "2.45",
        levelAfter: "2.45",
      })?.subline,
      "Players agreed with your level, 2.45.",
    );
    assert.match(closed(placed, "ar")?.subline ?? "", /وضعك/);
    assert.equal(closed(null), null);
  });

  it("returns null without a Game or for the wrong audience", () => {
    assert.equal(mvp({ game: null }), null);
    assert.equal(mvp({ audience: "admin" }), null);
    assert.equal(
      notificationCopy(
        {
          type: "mvp_tie_break",
          audience: "player",
          actor: null,
          group: null,
          game,
        },
        "en",
      ),
      null,
    );
  });
});

describe("notificationCopy for a Level set", () => {
  function levelSet(item: Partial<NotificationCopyInput>) {
    return notificationCopy(
      {
        type: "level_set",
        audience: "player",
        actor: null,
        group: null,
        levelSet: { level: "3.8", levelBand: "C1" },
        ...item,
      },
      "en",
    );
  }

  it("says the Level was adjusted based on performance, and that it can be disputed", () => {
    assert.deepEqual(levelSet({}), {
      title: [
        { text: "Your Level was adjusted to ", strong: false },
        { text: "C+ 3.8", strong: true },
        { text: " based on your performance", strong: false },
      ],
      subline: "Think it’s wrong? You can dispute it.",
    });
  });

  it("never names who set it, even when an actor is sent", () => {
    const text = levelSet({ actor: { name: "Sara" }, group: { name: "Crew" } })
      ?.title.map((part) => part.text)
      .join("");
    assert.equal(
      text,
      "Your Level was adjusted to C+ 3.8 based on your performance",
    );
  });

  it("reads a football Level as OVR, with no band", () => {
    assert.deepEqual(
      levelSet({
        levelSet: { level: "72", levelBand: "C1", sport: "football" },
      })?.title[1],
      { text: "OVR 72", strong: true },
    );
    const arabic = notificationCopy(
      {
        type: "level_set",
        audience: "player",
        actor: null,
        group: null,
        levelSet: { level: "72", levelBand: "C1", sport: "football" },
      },
      "ar",
    );
    assert.equal(arabic?.title[1]?.text, `OVR ${isolate("72")}`);
  });

  it("never says rating, admin, operator or notified", () => {
    const copy = levelSet({});
    const text = [
      ...(copy?.title.map((part) => part.text) ?? []),
      copy?.subline ?? "",
    ]
      .join(" ")
      .toLowerCase();
    for (const word of ["rating", "admin", "operator", "notified"]) {
      assert.equal(text.includes(word), false, word);
    }
  });

  it("returns null without the set or for an audience it does not know", () => {
    assert.equal(levelSet({ levelSet: null }), null);
    assert.equal(levelSet({ audience: "admin" }), null);
  });
});

describe("notificationCopy for a Level dispute", () => {
  const base = {
    group: null,
    levelSet: { level: "3.8", levelBand: "C1" as const },
  };

  it("tells Operators who disputed which Level, with the player's note", () => {
    assert.deepEqual(
      notificationCopy(
        {
          ...base,
          type: "level_dispute_raised",
          audience: "admin",
          actor: { name: "Omar" },
          levelDispute: { status: "open", note: "I lost every match at C+" },
        },
        "en",
      ),
      {
        title: [
          { text: "Omar", strong: true },
          { text: " disputed their Level adjustment to ", strong: false },
          { text: "C+ 3.8", strong: true },
        ],
        subline: "I lost every match at C+",
      },
    );
  });

  it("tells the player what an Operator decided, without naming them", () => {
    const decided = (status: string) =>
      notificationCopy(
        {
          ...base,
          type: "level_dispute_decided",
          audience: "player",
          actor: null,
          levelDispute: { status, note: "Wrong" },
        },
        "en",
      );
    assert.deepEqual(decided("upheld"), {
      title: [
        {
          text: "Temba upheld your Level dispute. Your Level is now ",
          strong: false,
        },
        { text: "C+ 3.8", strong: true },
      ],
      subline: "The adjustment is taken back.",
    });
    assert.equal(
      decided("dismissed")
        ?.title.map((part) => part.text)
        .join(""),
      "Temba dismissed your Level dispute. Your Level stays at C+ 3.8",
    );
    assert.equal(decided("open"), null);
  });
});

describe("notificationGroupLabel", () => {
  const game = { name: null, format: "americano", windowStart: null };
  const group = { name: "Night Crew" };

  it("names the Group of a Group Game", () => {
    assert.equal(notificationGroupLabel({ group, game }, "en"), "Night Crew");
  });

  it("is absent for a Group join, a groupless Game, or a score line that says where", () => {
    assert.equal(notificationGroupLabel({ group }, "en"), null);
    assert.equal(notificationGroupLabel({ group: null, game }, "en"), null);
    assert.equal(
      notificationGroupLabel(
        {
          group,
          game,
          scoreNote: { venueName: null, waitingOn: [], othersTold: 0 },
        },
        "en",
      ),
      null,
    );
  });
});

describe("notificationAge", () => {
  it("is short for a week, then the date", () => {
    assert.equal(
      notificationAge(bahrainDate(2026, 9, 10, 7, 0, 0), "en", NOW),
      "2h",
    );
    assert.equal(
      notificationAge(bahrainDate(2026, 9, 8, 7, 0, 0), "en", NOW),
      "2d",
    );
    assert.equal(
      notificationAge(bahrainDate(2026, 9, 3, 18, 0, 0), "en", NOW),
      formatNotificationTime(bahrainDate(2026, 9, 3, 18, 0, 0), "en", NOW),
    );
  });
});

describe("formatNotificationTime", () => {
  it("says Just now under a minute", () => {
    assert.equal(
      formatNotificationTime(bahrainDate(2026, 9, 10, 8, 59, 30), "en", NOW),
      "Just now",
    );
  });

  it("counts minutes within the hour", () => {
    assert.equal(
      formatNotificationTime(bahrainDate(2026, 9, 10, 8, 58, 0), "en", NOW),
      "2 min ago",
    );
  });

  it("counts hours earlier the same product day", () => {
    assert.equal(
      formatNotificationTime(bahrainDate(2026, 9, 10, 5, 30, 0), "en", NOW),
      "3 h ago",
    );
  });

  it("says Yesterday for the previous product day, even under 24 hours ago", () => {
    assert.equal(
      formatNotificationTime(bahrainDate(2026, 9, 9, 23, 30, 0), "en", NOW),
      "Yesterday",
    );
  });

  it("counts days within the week, then switches to a date", () => {
    assert.equal(
      formatNotificationTime(bahrainDate(2026, 9, 4, 18, 0, 0), "en", NOW),
      "6 days ago",
    );
    assert.equal(
      formatNotificationTime(bahrainDate(2026, 9, 3, 18, 0, 0), "en", NOW),
      "3 Oct",
    );
  });

  it("adds the year for another year", () => {
    assert.equal(
      formatNotificationTime(bahrainDate(2025, 11, 20, 18, 0, 0), "en", NOW),
      "20 Dec 2025",
    );
  });
});

describe("notificationCopy in Arabic", () => {
  it("puts the verb first and keeps the names in bold", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "group_member_joined",
          audience: "admin",
          actor: { name: "Sara" },
          group: { name: "Night Crew" },
        },
        "ar",
      ),
      {
        title: [
          { text: "انضم ", strong: false },
          { text: isolate("Sara"), strong: true },
          { text: " إلى ", strong: false },
          { text: isolate("Night Crew"), strong: true },
        ],
        subline: null,
      },
    );
    assert.equal(
      formatNotificationTime(bahrainDate(2026, 9, 10, 8, 58, 0), "ar", NOW),
      "قبل دقيقتين",
    );
    assert.equal(invitesWaitingLabel(3, "ar"), "3 دعوات بانتظارك");
  });
});

describe("invitesWaitingLabel", () => {
  it("counts one invite in the singular", () => {
    assert.equal(invitesWaitingLabel(1, "en"), "1 invite waiting");
  });

  it("counts several invites in the plural", () => {
    assert.equal(invitesWaitingLabel(3, "en"), "3 invites waiting");
  });
});

describe("request notifications", () => {
  const game = {
    name: null,
    format: "friendly_game",
    windowStart: bahrainDate(2026, 10, 11, 19, 0, 0),
  };

  it("tells admins who asked, and where to decide", () => {
    const withSeat = notificationCopy(
      {
        type: "group_join_requested",
        audience: "admin",
        actor: { name: "Hassan Haji" },
        group: { name: "Gooz of Arad" },
        game,
      },
      "en",
    );
    assert.equal(
      withSeat?.title.map((part) => part.text).join(""),
      "Hassan Haji asked to join Gooz of Arad and hold a seat on Friendly game · Wed 11 Nov",
    );
    assert.equal(withSeat?.subline, "Approve or decline on the Game.");
    const groupOnly = notificationCopy(
      {
        type: "group_join_requested",
        audience: "admin",
        actor: { name: "Hassan Haji" },
        group: { name: "Gooz of Arad" },
        game: null,
      },
      "en",
    );
    assert.equal(groupOnly?.subline, "Approve or decline on the Group.");
    assert.equal(
      notificationCopy(
        {
          type: "game_level_range_requested",
          audience: "admin",
          actor: { name: "Omar T" },
          group: null,
          game,
        },
        "en",
      )
        ?.title.map((part) => part.text)
        .join(""),
      "Omar T asked to play Friendly game · Wed 11 Nov outside the Level range",
    );
  });

  it("tells both sides of a Game join request", () => {
    const titleOf = (
      type: "game_join_requested" | "game_join_approved" | "game_join_declined",
      audience: "admin" | "player",
    ) =>
      notificationCopy(
        { type, audience, actor: { name: "Omar T" }, group: null, game },
        "en",
      )
        ?.title.map((part) => part.text)
        .join("");
    assert.equal(
      titleOf("game_join_requested", "admin"),
      "Omar T asked to join Friendly game · Wed 11 Nov",
    );
    assert.equal(
      titleOf("game_join_approved", "player"),
      "Omar T approved your request to join Friendly game · Wed 11 Nov",
    );
    assert.equal(
      titleOf("game_join_declined", "player"),
      "Omar T declined your request to join Friendly game · Wed 11 Nov",
    );
    assert.equal(
      notificationCopy(
        {
          type: "game_join_requested",
          audience: "admin",
          actor: { name: "Omar T" },
          group: null,
          game,
        },
        "en",
      )?.subline,
      "Approve or decline on the Game.",
    );
    assert.equal(
      notificationCopy(
        {
          type: "game_join_requested",
          audience: "player",
          actor: { name: "Omar T" },
          group: null,
          game,
        },
        "en",
      )?.subline,
      "Every player has to approve. Answer on the Game.",
    );
  });

  it("tells the player who decided", () => {
    assert.equal(
      notificationCopy(
        {
          type: "group_join_approved",
          audience: "player",
          actor: { name: "Yousif Kadhem" },
          group: { name: "Gooz of Arad" },
          game,
        },
        "en",
      )
        ?.title.map((part) => part.text)
        .join(""),
      "Yousif Kadhem approved you. You're in Friendly game · Wed 11 Nov and a member of Gooz of Arad",
    );
    assert.equal(
      notificationCopy(
        {
          type: "group_join_declined",
          audience: "player",
          actor: { name: "Yousif Kadhem" },
          group: { name: "Gooz of Arad" },
        },
        "ar",
      )
        ?.title.map((part) => part.text)
        .join(""),
      `رفض ${isolate("Yousif Kadhem")} طلبك للانضمام إلى ${isolate("Gooz of Arad")}`,
    );
    const levelApproved = notificationCopy(
      {
        type: "game_level_range_approved",
        audience: "player",
        actor: { name: "Yousif Kadhem" },
        group: null,
        game,
      },
      "en",
    );
    assert.equal(levelApproved?.subline, "You can join the Game now.");
    assert.equal(
      notificationCopy(
        {
          type: "game_level_range_approved",
          audience: "admin",
          actor: { name: "Yousif Kadhem" },
          group: null,
          game,
        },
        "en",
      ),
      null,
    );
  });
});

describe("notificationCopy for a Team invite", () => {
  it("names the inviter and the Team, and says where to accept", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "team_invite_received",
          audience: "player",
          actor: { name: "Hassan" },
          team: { name: "Gooz FC" },
          group: null,
        },
        "en",
      ),
      {
        title: [
          { text: "Hassan", strong: true },
          { text: " invited you to ", strong: false },
          { text: "Gooz FC", strong: true },
        ],
        subline: "Accept or decline it in Maidan.",
      },
    );
  });

  it("reads an unnamed Team as theirs, in English and Arabic", () => {
    const item = {
      type: "team_invite_received",
      audience: "player",
      actor: { name: "Hassan" },
      team: { name: null },
      group: null,
    };
    assert.equal(
      notificationCopy(item, "en")
        ?.title.map((part) => part.text)
        .join(""),
      "Hassan invited you to their Team",
    );
    assert.equal(
      notificationCopy(item, "ar")
        ?.title.map((part) => part.text)
        .join(""),
      `دعاك ${isolate("Hassan")} إلى فريقه`,
    );
  });
});

describe("notificationCopy for an expired Challenge", () => {
  it("names the Team and says to ask Temba for another", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "challenge_expired",
          audience: "player",
          actor: null,
          team: { name: "Gooz FC" },
          group: null,
        },
        "en",
      ),
      {
        title: [
          { text: "The challenge from ", strong: false },
          { text: "Gooz FC", strong: true },
          { text: " expired", strong: false },
        ],
        subline: "No proposal came in. Ask Temba for another in Maidan.",
      },
    );
  });

  it("says no Team accepted when Temba posted it", () => {
    const item = {
      type: "challenge_expired",
      audience: "player",
      actor: null,
      team: { name: "Gooz FC" },
      challenge: { posted: true },
      group: null,
    };
    assert.equal(
      notificationCopy(item, "en")?.subline,
      "No team accepted. Ask for another in Maidan.",
    );
    assert.equal(
      notificationCopy(item, "ar")?.subline,
      "لم يقبله أي فريق. اطلب تحديًا آخر من الميدان.",
    );
    assert.equal(
      notificationCopy({ ...item, challenge: { posted: false } }, "en")
        ?.subline,
      "No proposal came in. Ask Temba for another in Maidan.",
    );
    assert.equal(
      notificationCopy({ ...item, challenge: null }, "en")?.subline,
      "No proposal came in. Ask Temba for another in Maidan.",
    );
  });

  it("reads an unnamed Team as the recipient's, in Arabic too", () => {
    const item = {
      type: "challenge_expired",
      audience: "player",
      actor: null,
      team: { name: null },
      group: null,
    };
    assert.equal(
      notificationCopy(item, "en")
        ?.title.map((part) => part.text)
        .join(""),
      "Your Team's challenge expired",
    );
    assert.equal(
      notificationCopy(item, "ar")
        ?.title.map((part) => part.text)
        .join(""),
      "انتهت مدة تحدي فريقك",
    );
  });
});

describe("notificationCopy for a Proposal", () => {
  function title(type: string, team: string | null, locale: "en" | "ar") {
    return notificationCopy(
      {
        type,
        audience: "player",
        actor: null,
        team: { name: team },
        group: null,
      },
      locale,
    )
      ?.title.map((part) => part.text)
      .join("");
  }

  it("names the other Team on a received, declined and expired Proposal", () => {
    assert.equal(
      title("challenge_proposal_received", "Riffa Rackets", "en"),
      "Riffa Rackets proposed a time for your challenge",
    );
    assert.equal(
      title("challenge_proposal_declined", "Seef Smashers", "en"),
      "Seef Smashers asked for another time",
    );
    assert.equal(
      title("challenge_proposal_expired", "Seef Smashers", "en"),
      "Your proposal to Seef Smashers expired",
    );
    assert.equal(
      notificationCopy(
        {
          type: "challenge_proposal_received",
          audience: "player",
          actor: null,
          team: { name: "Riffa Rackets" },
          group: null,
        },
        "en",
      )?.subline,
      "Confirm it, or ask for another time, within 48 hours.",
    );
  });

  it("reads an unnamed Team plainly, in Arabic too", () => {
    assert.equal(
      title("challenge_proposal_received", null, "en"),
      "A Team proposed a time for your challenge",
    );
    assert.equal(
      title("challenge_proposal_expired", null, "ar"),
      "انتهت مدة عرض فريقك",
    );
    assert.equal(
      title("challenge_proposal_declined", "Seef Smashers", "ar"),
      `${isolate("Seef Smashers")} طلب وقتًا آخر`,
    );
  });
  it("names the other Team on a confirmed, passed-over and squad-due Notification", () => {
    assert.equal(
      title("challenge_proposal_confirmed", "Riffa Rackets", "en"),
      "It's a game: you play Riffa Rackets",
    );
    assert.equal(
      title("challenge_proposal_passed_over", "Seef Smashers", "en"),
      "Seef Smashers confirmed another proposal",
    );
    assert.equal(
      title("challenge_squad_due", "Hidd United", "en"),
      "Name your squad for the game against Hidd United",
    );
    assert.equal(
      title("challenge_squad_due", null, "ar"),
      "سمِّ تشكيلتك للمباراة",
    );
    const confirmed = (sport: string) =>
      notificationCopy(
        {
          type: "challenge_proposal_confirmed",
          audience: "player",
          actor: null,
          team: { name: "Hidd United" },
          group: null,
          game: {
            name: null,
            format: "friendly_game",
            sport,
            windowStart: null,
          },
        },
        "en",
      )?.subline;
    assert.equal(confirmed("football"), "Name your squad from the Roster.");
    assert.equal(confirmed("padel"), "Both pairs are seated. See the Game.");
  });

  it("tells a newly named player which Team they play", () => {
    assert.equal(
      title("challenge_squad_named", "Arad Athletic", "en"),
      "You're in the squad to play Arad Athletic",
    );
    assert.equal(
      title("challenge_squad_named", null, "ar"),
      "أنت في تشكيلة تحدٍّ",
    );
  });

  it("names the posting Team on a Rematch nudge", () => {
    assert.equal(
      title("challenge_rematch_nudge", "Smash Brothers", "en"),
      "Smash Brothers challenged you to a rematch",
    );
    assert.equal(
      title("challenge_rematch_nudge", null, "en"),
      "A Team you've played challenged you to a rematch",
    );
    assert.equal(
      title("challenge_rematch_nudge", null, "ar"),
      "فريق لعبتم ضده يتحداكم في مباراة إعادة",
    );
    assert.equal(
      notificationCopy(
        {
          type: "challenge_rematch_nudge",
          audience: "player",
          actor: null,
          team: { name: "Smash Brothers" },
          group: null,
        },
        "en",
      )?.subline,
      "Accept it to propose a time and a venue.",
    );
  });

  it("says an accept makes the Game on a Rematch Temba posted", () => {
    const item = {
      type: "challenge_rematch_nudge",
      audience: "player",
      actor: null,
      team: { name: "Smash Brothers" },
      challenge: { posted: true },
      group: null,
    };
    assert.equal(
      notificationCopy(item, "en")?.subline,
      "Accept it and it's a game.",
    );
    assert.equal(notificationCopy(item, "ar")?.subline, "اقبله فيصير مباراة.");
  });
});

describe("notificationCopy for a Challenge request", () => {
  function copy(
    type: string,
    audience: "admin" | "player",
    team: string | null,
    locale: "en" | "ar" = "en",
  ) {
    return notificationCopy(
      { type, audience, actor: null, team: { name: team }, group: null },
      locale,
    );
  }
  function titleText(copied: ReturnType<typeof copy>) {
    return copied?.title.map((part) => part.text).join("");
  }

  it("names the Team in bold to the Operators and says what to do next", () => {
    assert.deepEqual(copy("challenge_request_received", "admin", "Gooz FC"), {
      title: [
        { text: "Gooz FC", strong: true },
        { text: " asked for a challenge", strong: false },
      ],
      subline: "Agree, suggest another time, or decline.",
    });
    assert.deepEqual(
      copy("challenge_request_suggestion_accepted", "admin", "Gooz FC"),
      {
        title: [
          { text: "Gooz FC", strong: true },
          { text: " accepted the new time", strong: false },
        ],
        subline: "Book the field, then post it.",
      },
    );
    assert.deepEqual(copy("challenge_request_withdrawn", "admin", "Gooz FC"), {
      title: [
        { text: "Gooz FC", strong: true },
        { text: " withdrew their request", strong: false },
      ],
      subline: "Release the field if you booked one.",
    });
  });

  it("reads an unnamed Team plainly to the Operators", () => {
    assert.equal(
      titleText(copy("challenge_request_received", "admin", null)),
      "A Team asked for a challenge",
    );
    assert.equal(
      titleText(copy("challenge_request_suggestion_accepted", "admin", null)),
      "A Team accepted the new time",
    );
    assert.equal(
      titleText(copy("challenge_request_withdrawn", "admin", null)),
      "A Team withdrew their request",
    );
  });

  it("tells the Team each move Temba made, without naming the Team", () => {
    assert.deepEqual(copy("challenge_request_agreed", "player", "Gooz FC"), {
      title: [{ text: "Temba is booking your challenge", strong: false }],
      subline: "It goes on the board once the field is booked.",
    });
    assert.deepEqual(copy("challenge_request_suggested", "player", "Gooz FC"), {
      title: [{ text: "Temba suggested a new time", strong: false }],
      subline: "Accept it or decline.",
    });
    assert.deepEqual(copy("challenge_request_posted", "player", "Gooz FC"), {
      title: [{ text: "Your challenge is posted", strong: false }],
      subline: "Teams can accept it now.",
    });
    assert.deepEqual(copy("challenge_request_declined", "player", "Gooz FC"), {
      title: [{ text: "Temba could not book your challenge", strong: false }],
      subline: "Ask for another time.",
    });
    assert.deepEqual(copy("challenge_request_expired", "player", null), {
      title: [{ text: "Your request ran out of time", strong: false }],
      subline: "Ask for another time.",
    });
  });

  it("reads in Arabic, with the Team's name isolated", () => {
    assert.deepEqual(
      copy("challenge_request_received", "admin", "Gooz FC", "ar"),
      {
        title: [
          { text: isolate("Gooz FC"), strong: true },
          { text: " طلب تحديًا", strong: false },
        ],
        subline: "وافق، أو اقترح وقتًا آخر، أو ارفض.",
      },
    );
    assert.equal(
      titleText(copy("challenge_request_withdrawn", "admin", null, "ar")),
      "سحب فريق طلبه",
    );
    assert.deepEqual(
      copy("challenge_request_suggested", "player", null, "ar"),
      {
        title: [{ text: "اقترح تمبا وقتًا جديدًا", strong: false }],
        subline: "اقبله أو ارفضه.",
      },
    );
    assert.equal(
      titleText(copy("challenge_request_expired", "player", null, "ar")),
      "انتهت مهلة طلبك",
    );
    assert.equal(
      copy("challenge_request_declined", "player", null, "ar")?.subline,
      "اطلب وقتًا آخر.",
    );
  });
});

describe("notificationCopy for a Tier adjustment", () => {
  const tier = {
    bandAfter: "hamour",
    pointsBefore: 1248,
    pointsAfter: 1310,
    reason: "correcting_a_mistake" as const,
    note: null,
  };

  it("names the Organizer and the Group, with the reason and the move", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "tier_points_adjusted",
          audience: "player",
          actor: { name: "Hussain A" },
          group: { name: "Thursday Football" },
          tier,
        },
        "en",
      ),
      {
        title: [
          { text: "Hussain A", strong: true },
          { text: " adjusted your tier points in ", strong: false },
          { text: "Thursday Football", strong: true },
        ],
        subline: "Fixing a mistake. 1,248 to 1,310.",
      },
    );
  });

  it("quotes the Organizer's note", () => {
    assert.equal(
      notificationCopy(
        {
          type: "tier_points_adjusted",
          audience: "player",
          actor: { name: "Hussain A" },
          group: { name: "Thursday Football" },
          tier: { ...tier, note: "Plays Div 1" },
        },
        "en",
      )?.subline,
      "Fixing a mistake: “Plays Div 1” 1,248 to 1,310.",
    );
  });

  it("tells a player their fish moved", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "tier_band_changed",
          audience: "player",
          actor: { name: "Hussain A" },
          group: { name: "Thursday Football" },
          tier: { ...tier, bandAfter: "kanaad", reason: null },
        },
        "en",
      ),
      {
        title: [
          { text: "You’re now a ", strong: false },
          { text: "Kanaad", strong: true },
          { text: " in ", strong: false },
          { text: "Thursday Football", strong: true },
        ],
        subline:
          "Tiers are places, so when one player moves, someone moves the other way.",
      },
    );
  });

  it("returns null without the Tier event", () => {
    for (const type of ["tier_points_adjusted", "tier_band_changed"]) {
      assert.equal(
        notificationCopy(
          {
            type,
            audience: "player",
            actor: null,
            group: { name: "Thursday Football" },
            tier: null,
          },
          "en",
        ),
        null,
      );
    }
  });

  it("reads in Arabic", () => {
    const copy = notificationCopy(
      {
        type: "tier_band_changed",
        audience: "player",
        actor: null,
        group: { name: "Thursday Football" },
        tier: { ...tier, bandAfter: "shark" },
      },
      "ar",
    );
    assert.equal(copy?.title[1]?.text, "قرش");
  });
});

describe("notificationCopy: a confirmed Level", () => {
  const game = (sport: string | null) => ({
    name: null,
    format: "friendly_game",
    sport,
    windowStart: null,
  });

  it("names the sport whose Level the Match confirmed", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "level_confirmed",
          audience: "player",
          actor: null,
          group: null,
          game: game("football"),
        },
        "en",
      ),
      {
        title: [
          { text: "Your ", strong: false },
          { text: "Football", strong: true },
          { text: " Level is confirmed", strong: false },
        ],
        subline:
          "The track is no longer hatched. It keeps moving on verified matches.",
      },
    );
    assert.equal(
      notificationCopy(
        {
          type: "level_confirmed",
          audience: "player",
          actor: null,
          group: null,
          game: game("padel"),
        },
        "ar",
      )?.title[1]?.text,
      "بادل",
    );
  });

  it("says the padel Level was recalculated, with no numbers, in both Locales", () => {
    const item = {
      type: "level_recalculated",
      audience: "player",
      actor: null,
      group: null,
      game: null,
    };
    assert.deepEqual(notificationCopy(item, "en"), {
      title: [
        {
          text: "Your padel level was recalculated under the new level rules",
          strong: false,
        },
      ],
      subline: "Open Ratings to see where you stand.",
    });
    assert.deepEqual(notificationCopy(item, "ar"), {
      title: [
        {
          text: "أُعيد حساب مستواك في البادل وفق قواعد المستوى الجديدة",
          strong: false,
        },
      ],
      subline: "افتح التصنيفات لترى موقعك.",
    });
  });

  it("says which place moved the Level and where it went", () => {
    assert.deepEqual(
      notificationCopy(
        {
          type: "king_place_awarded",
          audience: "player",
          actor: null,
          group: null,
          game: { ...game("padel"), name: "Sunday Social" },
          placeAward: {
            finalPlace: 2,
            levelBefore: "3.40",
            levelAfter: "3.48",
          },
        },
        "en",
      ),
      {
        title: [
          { text: "Finishing ", strong: false },
          { text: "2nd", strong: true },
          { text: " in ", strong: false },
          { text: "Sunday Social", strong: true },
          { text: " moved your Level", strong: false },
        ],
        subline: "Level 3.40 to 3.48.",
      },
    );
  });

  it("returns null without the Game's sport", () => {
    for (const value of [null, undefined]) {
      assert.equal(
        notificationCopy(
          {
            type: "level_confirmed",
            audience: "player",
            actor: null,
            group: null,
            game: value === null ? game(null) : null,
          },
          "en",
        ),
        null,
      );
    }
  });
});

describe("notificationCopy for payment tracking", () => {
  const game = {
    name: "Friday Football",
    format: "friendly_game",
    windowStart: bahrainDate(2026, 9, 11, 19, 0, 0),
  };

  function text(
    type: string,
    audience: string,
    item: Partial<NotificationCopyInput> = {},
  ) {
    const copy = notificationCopy(
      {
        type,
        audience,
        actor: { name: "Sara" },
        group: null,
        game,
        ...item,
      },
      "en",
    );
    return copy
      ? {
          title: copy.title.map((part) => part.text).join(""),
          subline: copy.subline,
        }
      : null;
  }

  it("reminds a player to pay the Organizer", () => {
    assert.deepEqual(text("game_payment_reminder", "player"), {
      title: "Sara reminded you to pay for Friday Football",
      subline: "Pay the organizer, then tell them on the game.",
    });
  });

  it("tells a player their payment has not arrived", () => {
    assert.deepEqual(text("game_payment_not_received", "player"), {
      title: "Sara hasn’t received your payment for Friday Football",
      subline: null,
    });
  });

  it("tells an admin a player says they paid", () => {
    assert.deepEqual(text("game_payment_claimed", "admin"), {
      title: "Sara says they paid for Friday Football",
      subline: "Confirm it once you have the money.",
    });
  });

  it("returns null for the wrong audience or without the Game", () => {
    assert.equal(text("game_payment_claimed", "player"), null);
    assert.equal(text("game_payment_reminder", "admin"), null);
    assert.equal(
      text("game_payment_not_received", "player", { game: null }),
      null,
    );
  });
});

describe("notificationCopy for a Draft line-up (ADR-0108)", () => {
  const game = {
    name: "Friday Football",
    format: "friendly_game",
    windowStart: bahrainDate(2026, 9, 11, 19, 0, 0),
  };

  function text(
    type: string,
    audience: string,
    locale: "en" | "ar" = "en",
    item: Partial<NotificationCopyInput> = {},
  ) {
    const copy = notificationCopy(
      {
        type,
        audience,
        actor: { name: "Hassan" },
        group: null,
        game,
        ...item,
      },
      locale,
    );
    return copy
      ? {
          title: copy.title.map((part) => part.text).join(""),
          subline: copy.subline,
        }
      : null;
  }

  it("tells a Side captain they were named, and when their side changed", () => {
    expect(text("football_draft_shared", "player")).toEqual({
      title:
        "Hassan saved draft teams for Friday Football. You’re a captain: have a look before they are published",
      subline: null,
    });
    expect(text("football_draft_changed", "player")).toEqual({
      title:
        "Hassan changed your team on the draft for Friday Football. Have another look",
      subline: null,
    });
  });

  it("tells the Game admins of each Captain's answer", () => {
    expect(text("football_draft_approved", "admin")).toEqual({
      title: "Hassan approved their team on the draft for Friday Football",
      subline: null,
    });
    expect(text("football_draft_change_asked", "admin")).toEqual({
      title:
        "Hassan asked for a change to their team on the draft for Friday Football",
      subline: null,
    });
  });

  it("reads all four in Arabic", () => {
    expect(text("football_draft_shared", "player", "ar")?.title).toContain(
      "مسودة الفرق",
    );
    expect(text("football_draft_changed", "player", "ar")?.title).toContain(
      `غيّر ${isolate("Hassan")} فريقك`,
    );
    expect(text("football_draft_approved", "admin", "ar")?.title).toContain(
      `وافق ${isolate("Hassan")}`,
    );
    expect(text("football_draft_change_asked", "admin", "ar")?.title).toContain(
      `طلب ${isolate("Hassan")} تغييرًا`,
    );
  });

  it("returns null for the wrong audience or without the Game", () => {
    expect(text("football_draft_shared", "admin")).toBeNull();
    expect(text("football_draft_approved", "player")).toBeNull();
    expect(
      text("football_draft_change_asked", "admin", "en", { game: null }),
    ).toBeNull();
  });

  it("tells a Side captain the Pick room opened, and reminds them", () => {
    expect(text("football_pick_room_opened", "player")).toEqual({
      title:
        "Hassan opened the pick room for Friday Football. You’re a captain: come in to pick your team",
      subline: null,
    });
    expect(text("football_pick_reminder", "player")).toEqual({
      title: "Hassan is waiting for you in the pick room for Friday Football",
      subline: null,
    });
  });

  it("tells the Game admins the last pick was made", () => {
    expect(text("football_pick_done", "admin")).toEqual({
      title:
        "Hassan made the last pick for Friday Football. The teams are ready as a draft",
      subline: null,
    });
  });

  it("names nobody when the pick finished because its last player left", () => {
    expect(text("football_pick_done", "admin", "en", { actor: null })).toEqual({
      title: "The teams for Friday Football are picked and ready as a draft",
      subline: null,
    });
    expect(
      text("football_pick_done", "admin", "ar", { actor: null })?.title,
    ).toContain("اكتمل اختيار فريقَي");
  });

  it("reads the three pick types in Arabic, and needs the right audience", () => {
    expect(text("football_pick_room_opened", "player", "ar")?.title).toContain(
      `فتح ${isolate("Hassan")} غرفة الاختيار`,
    );
    expect(text("football_pick_reminder", "player", "ar")?.title).toContain(
      "بانتظارك في غرفة الاختيار",
    );
    expect(text("football_pick_done", "admin", "ar")?.title).toContain(
      `أجرى ${isolate("Hassan")} آخر اختيار`,
    );
    expect(text("football_pick_room_opened", "admin")).toBeNull();
    expect(text("football_pick_done", "player")).toBeNull();
  });
});
