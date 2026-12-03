import { describe, expect, it } from "vitest";

import {
  audienceReviewRows,
  createAudienceHeading,
  createDraftAudience,
  createGroupMeta,
  draftRatedRange,
  gameAudience,
  gameAudienceFacts,
  newPlayersLabel,
  publicGameDoorCopy,
  publicGameJoinToast,
  publicGameSettingsRows,
  publicGameVenueMeta,
  publicGameVenueNote,
  publicListing,
  publicRequestLine,
  ratedRangeLabel,
  type PublicGameDoor,
} from "./game-audience";

describe("gameAudience", () => {
  it("reads a Game with no Group as public", () => {
    expect(gameAudience({ groupId: null, isPublic: true })).toBe("public");
  });

  it("reads a Group's Game by whether it is shown in Public", () => {
    expect(gameAudience({ groupId: "g", isPublic: false })).toBe("members");
    expect(gameAudience({ groupId: "g", isPublic: true })).toBe(
      "group_and_public",
    );
  });
});

describe("createDraftAudience", () => {
  it("is a Group's Game until Public game is chosen", () => {
    expect(createDraftAudience({ groupId: "", isPublic: false })).toBe(
      "members",
    );
    expect(createDraftAudience({ groupId: "", isPublic: true })).toBe("public");
  });

  it("follows the Public switch once a Group is picked", () => {
    expect(createDraftAudience({ groupId: "g", isPublic: true })).toBe(
      "group_and_public",
    );
    expect(createDraftAudience({ groupId: "g" })).toBe("members");
  });
});

describe("gameAudienceFacts", () => {
  const values = (facts: { value: string }[]) =>
    facts.map((fact) => fact.value);

  it("keeps a Group's Game with its members and its Standing", () => {
    expect(values(gameAudienceFacts("members", "en"))).toEqual([
      "Members of the group",
      "The group only",
      "That group’s standing",
    ]);
  });

  it("opens a Group's Game shown in Public to anyone who joins", () => {
    expect(values(gameAudienceFacts("group_and_public", "en"))).toEqual([
      "Members, and anyone who joins",
      "The group and Public",
      "That group’s standing",
    ]);
  });

  it("says a Public Game counts at verified venues until one is picked", () => {
    expect(values(gameAudienceFacts("public", "en"))).toEqual([
      "Anyone inside the range you set",
      "Public",
      "Public rating, at verified venues",
    ]);
  });

  it("settles what a Public Game counts toward once its Venue is known", () => {
    expect(
      gameAudienceFacts("public", "en", { partnerVenue: true })[2]?.value,
    ).toBe("Public rating");
    expect(
      gameAudienceFacts("public", "en", { partnerVenue: false })[2]?.value,
    ).toBe("Nothing, it is a friendly");
  });

  it("labels the three lines in Arabic too", () => {
    expect(gameAudienceFacts("members", "ar")).toHaveLength(3);
  });
});

describe("createAudienceHeading", () => {
  it("names a Public Game", () => {
    expect(createAudienceHeading({ audience: "public" }, "en")).toEqual({
      title: "Public game",
      subtitle: "No group. Anyone on Temba can find it in Public.",
    });
  });

  it("says whether a Group's Game is also shown in Public", () => {
    expect(createAudienceHeading({ audience: "members" }, "en").subtitle).toBe(
      "For the members of one of your groups.",
    );
    expect(
      createAudienceHeading({ audience: "group_and_public" }, "en").subtitle,
    ).toBe("For your group, and shown in Public too.");
  });

  it("names the Group a Game was started from, and its Venue on a Club Group", () => {
    expect(
      createAudienceHeading(
        { audience: "members", fromGroup: { name: "Friday Football" } },
        "en",
      ),
    ).toEqual({ title: "Group game", subtitle: "In Friday Football." });
    expect(
      createAudienceHeading(
        {
          audience: "group_and_public",
          fromGroup: { name: "WPA Socials", venueName: "World Padel Academy" },
        },
        "en",
      ).subtitle,
    ).toBe("In WPA Socials, at World Padel Academy.");
  });
});

describe("createGroupMeta", () => {
  it("counts the members", () => {
    expect(createGroupMeta({ memberCount: 22 }, "en")).toBe("22 members");
    expect(createGroupMeta({ memberCount: 1 }, "en")).toBe("1 member");
  });

  it("marks a Club Group as the venue's own", () => {
    expect(
      createGroupMeta({ memberCount: 148, venueName: "World Padel" }, "en"),
    ).toBe("148 members, the venue’s own group");
  });
});

describe("a Public Game's Venues", () => {
  it("says whether a Game played there counts", () => {
    expect(publicGameVenueMeta({ city: "Galali", isPartner: true }, "en")).toBe(
      "Verified venue, Galali. Counts toward public rating",
    );
    expect(publicGameVenueMeta({ city: "Arad", isPartner: false }, "en")).toBe(
      "Arad. A friendly here",
    );
  });

  it("explains the difference, or that no venue is verified for the sport", () => {
    expect(
      publicGameVenueNote(
        [{ isPartner: false }, { isPartner: true }],
        "padel",
        "en",
      ),
    ).toContain("At a verified venue the result is confirmed");
    expect(publicGameVenueNote([{ isPartner: false }], "padel", "en")).toBe(
      "Any venue works. There is no verified venue for padel yet, so a public padel game is a friendly for now.",
    );
  });
});

describe("ratedRangeLabel", () => {
  it("reads a football range in OVR, with no prefix", () => {
    expect(
      ratedRangeLabel(
        { levelMinTenths: 35, levelMaxTenths: 55, sport: "football" },
        "en",
      ),
    ).toMatch(/^Rated \d+ to \d+$/);
  });

  it("reads a padel range in Level bands", () => {
    expect(
      ratedRangeLabel(
        { levelMinTenths: 20, levelMaxTenths: 40, sport: "padel" },
        "en",
      ),
    ).toMatch(/^Rated /);
  });

  it("says Any rating with no range", () => {
    expect(
      ratedRangeLabel({ levelMinTenths: null, levelMaxTenths: null }, "en"),
    ).toBe("Any rating");
  });
});

describe("publicListing", () => {
  const base = {
    isPublic: true,
    groupId: null,
    groupName: null,
    rated: true,
    levelMinTenths: 35,
    levelMaxTenths: 55,
    sport: "football",
  };

  it("is nothing on a Game that is not shown in Public", () => {
    expect(publicListing({ ...base, isPublic: false }, "en")).toBeNull();
  });

  it("names the Group and how a new player gets in", () => {
    expect(
      publicListing(
        {
          ...base,
          groupId: "g",
          groupName: "Friday Football",
          newPlayersAsk: true,
        },
        "en",
      ),
    ).toEqual({
      origin: { kind: "group", label: "Friday Football" },
      entry: "Join the group to play",
      note: "Organizer approves",
    });
    expect(
      publicListing(
        {
          ...base,
          groupId: "g",
          groupName: "Friday Football",
          newPlayersAsk: false,
        },
        "en",
      )?.note,
    ).toBe("Join straight away");
  });

  it("reads a Public Game by its range and whether it counts", () => {
    const counted = publicListing(base, "en");
    expect(counted?.origin).toEqual({ kind: "public", label: "Public game" });
    expect(counted?.entry).toMatch(/^Rated /);
    expect(counted?.note).toBe("Counts toward public rating");
    expect(publicListing({ ...base, rated: false }, "en")?.note).toBe(
      "Friendly",
    );
  });
});

describe("publicGameDoorCopy", () => {
  const door: PublicGameDoor = {
    group: {
      id: "g",
      name: "Friday Football",
      imageUrl: null,
      memberCount: 22,
    },
    asks: true,
    approverName: "Hassan A",
    status: "open",
    request: null,
  };
  const open = { registrationStatus: "open" };

  it("offers both actions and says who approves", () => {
    expect(publicGameDoorCopy(door, open, "en")).toMatchObject({
      joinAndPlay: "Join the group and play",
      joinOnly: "Just join the group",
      footnote: "Hassan A approves new players. Your seat is held until then.",
      requested: null,
    });
  });

  it("says a new player is in at once where the Game does not ask", () => {
    expect(
      publicGameDoorCopy({ ...door, asks: false }, open, "en").footnote,
    ).toBe("You join the group and take a seat at once.");
    expect(
      publicGameDoorCopy(
        { ...door, asks: false },
        { registrationStatus: "full" },
        "en",
      ).footnote,
    ).toBe("The game is full. You join the group and go on the waitlist.");
  });

  it("keeps only the Group once registration is closed", () => {
    expect(
      publicGameDoorCopy(door, { registrationStatus: "closed" }, "en"),
    ).toMatchObject({
      joinAndPlay: null,
      joinOnly: "Just join the group",
      footnote: null,
    });
  });

  it("shows the request and its one action while it waits", () => {
    const copy = publicGameDoorCopy(
      { ...door, status: "requested", request: { id: "r", holdsSeat: true } },
      open,
      "en",
    );
    expect(copy.joinAndPlay).toBeNull();
    expect(copy.joinOnly).toBeNull();
    expect(copy.requested).toEqual({
      title: "Request sent. A seat is held for you.",
      line: "Hassan A has been asked. You will get a notification either way.",
      withdraw: "Withdraw the request",
    });
    expect(
      publicGameDoorCopy(
        {
          ...door,
          status: "requested",
          request: { id: "r", holdsSeat: false },
        },
        open,
        "en",
      ).requested?.title,
    ).toBe("Request sent.");
  });

  it("offers a blocked viewer nothing", () => {
    expect(
      publicGameDoorCopy({ ...door, status: "blocked" }, open, "en"),
    ).toMatchObject({
      joinAndPlay: null,
      joinOnly: null,
      footnote: "You can’t join this group.",
    });
  });
});

describe("publicGameJoinToast", () => {
  it("says what happened to the seat", () => {
    expect(
      publicGameJoinToast(
        { outcome: "joined", groupId: "g", seat: "registered" },
        true,
        "en",
      ),
    ).toBe("You joined the group and took a seat.");
    expect(
      publicGameJoinToast(
        { outcome: "joined", groupId: "g", seat: "waitlisted" },
        true,
        "en",
      ),
    ).toContain("waitlist");
    expect(
      publicGameJoinToast(
        { outcome: "joined", groupId: "g", seat: null },
        true,
        "en",
      ),
    ).toBe("You joined the group. Take a seat when you’re ready.");
    expect(
      publicGameJoinToast(
        { outcome: "joined", groupId: "g", seat: null },
        false,
        "en",
      ),
    ).toBe("You joined the group.");
  });

  it("confirms a request", () => {
    expect(
      publicGameJoinToast(
        { outcome: "requested", groupId: "g", requestId: "r", holdsSeat: true },
        true,
        "en",
      ),
    ).toBe("Request sent.");
  });
});

describe("publicRequestLine", () => {
  it("says what was asked for and the player's Level", () => {
    expect(publicRequestLine({ holdsSeat: true, levelLabel: "71" }, "en")).toBe(
      "Wants to join the group and play this game. Rated 71",
    );
    expect(
      publicRequestLine({ holdsSeat: false, levelLabel: null }, "en"),
    ).toBe("Wants to join the group only. No rating yet");
  });
});

describe("newPlayersLabel", () => {
  it("names the two choices", () => {
    expect(newPlayersLabel(true, "en")).toBe("Ask me first");
    expect(newPlayersLabel(false, "en")).toBe("Join straight away");
  });
});

describe("draftRatedRange", () => {
  it("is nothing until both ends are picked", () => {
    expect(draftRatedRange({ levelMin: "C", levelMax: "none" }, "en")).toBe(
      null,
    );
    expect(draftRatedRange({ levelMin: "none", levelMax: "B" }, "en")).toBe(
      null,
    );
  });

  it("reads bands on padel and OVR on football", () => {
    expect(draftRatedRange({ levelMin: "C", levelMax: "B" }, "en")).toBe(
      "C to B",
    );
    expect(draftRatedRange({ levelMin: "C", levelMax: "C" }, "en")).toBe("C");
    expect(
      draftRatedRange({ levelMin: "C", levelMax: "B" }, "en", "football"),
    ).toMatch(/^\d+ to \d+$/);
  });
});

describe("audienceReviewRows", () => {
  it("says a Public Game is open to anyone inside its range", () => {
    expect(
      audienceReviewRows(
        { audience: "public", ratedRange: "65 to 80", partnerVenue: true },
        "en",
      ),
    ).toEqual({
      openTo: { label: "Open to", value: "Anyone on Temba, rated 65 to 80" },
      shownIn: { label: "Shown in", value: "Public" },
      countsToward: { label: "Counts toward", value: "Public rating" },
    });
    expect(
      audienceReviewRows({ audience: "public", partnerVenue: false }, "en")
        .countsToward.value,
    ).toBe("Nothing, it is a friendly");
  });

  it("keeps a Group's Game with its members, and anyone who joins once shown in Public", () => {
    expect(audienceReviewRows({ audience: "members" }, "en").openTo.value).toBe(
      "Members of the group",
    );
    const shown = audienceReviewRows({ audience: "group_and_public" }, "en");
    expect(shown.openTo.value).toBe("Members, and anyone who joins");
    expect(shown.shownIn.value).toBe("The group and Public");
  });
});

describe("publicGameSettingsRows", () => {
  it("is empty on a Game that is not a Group's Game shown in Public", () => {
    expect(
      publicGameSettingsRows({ groupId: "g", isPublic: false }, 0, "en"),
    ).toEqual([]);
    expect(
      publicGameSettingsRows({ groupId: null, isPublic: true }, 0, "en"),
    ).toEqual([]);
  });

  it("says where the Game is shown, how new players get in and the seats held", () => {
    expect(
      publicGameSettingsRows(
        { groupId: "g", isPublic: true, newPlayersAsk: true },
        1,
        "en",
      ),
    ).toEqual([
      { label: "Shown in", value: "The group and Public" },
      { label: "New players", value: "Ask me first" },
      { label: "Seats held", value: "1" },
    ]);
  });

  it("holds no seats where new players join straight away", () => {
    expect(
      publicGameSettingsRows(
        { groupId: "g", isPublic: true, newPlayersAsk: false },
        0,
        "en",
      ),
    ).toEqual([
      { label: "Shown in", value: "The group and Public" },
      { label: "New players", value: "Join straight away" },
    ]);
  });
});
