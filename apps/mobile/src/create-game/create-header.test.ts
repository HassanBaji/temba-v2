import { messagesFor } from "@repo/i18n/messages";
import { describe, expect, it } from "vitest";

import {
  friendlyGameTimeHeader,
  kickoffHero,
  nextStepTitle,
  socialSizeHeader,
  stepHeader,
} from "./create-header";

const NO_GROUP = { groupName: null, venues: null };
const WITH_GROUP = {
  groupName: "Tuesday Crew",
  venues: { locked: false, count: 3 },
};

describe("stepHeader", () => {
  it("asks what is being set up on step 1 of either branch", () => {
    for (const type of [
      null,
      "friendly_game",
      "friendly_tournament",
    ] as const) {
      expect(stepHeader({ type, step: 1 }, NO_GROUP, "en")).toEqual({
        title: ["What are you", "setting up?"],
        subtitle:
          "Tap one and you are on step 2. Both count toward your Level.",
        context: null,
      });
    }
  });

  it("starts a Game with the Group before one is picked", () => {
    expect(
      stepHeader({ type: "friendly_game", step: 2 }, NO_GROUP, "en"),
    ).toEqual({
      title: ["Game"],
      subtitle: "Start with the Group. Venue rules depend on it.",
      context: null,
    });
  });

  it("names the Group and its Venue count once a Group is picked", () => {
    expect(
      stepHeader({ type: "friendly_game", step: 2 }, WITH_GROUP, "en"),
    ).toEqual({
      title: ["Game"],
      subtitle: null,
      context: { icon: "users", parts: ["Tuesday Crew", "3 Venues"] },
    });
  });

  it("names the sport on a football Group", () => {
    expect(
      stepHeader(
        { type: "friendly_game", step: 2, sport: "football" },
        WITH_GROUP,
        "en",
      )?.context?.parts,
    ).toEqual(["Tuesday Crew", "Football", "3 Venues"]);
  });

  it("uses the singular for one Venue", () => {
    expect(
      stepHeader(
        { type: "friendly_game", step: 2 },
        { groupName: "Tuesday Crew", venues: { locked: false, count: 1 } },
        "en",
      )?.context?.parts,
    ).toEqual(["Tuesday Crew", "1 Venue"]);
  });

  it("names the linked Venue for a locked picker", () => {
    expect(
      stepHeader(
        { type: "friendly_game", step: 2 },
        { groupName: "Karbabad Club", venues: { locked: true, count: 1 } },
        "en",
      )?.context?.parts,
    ).toEqual(["Karbabad Club", "Linked Venue"]);
  });

  it("shows only the Group while its Venues load", () => {
    expect(
      stepHeader(
        { type: "friendly_game", step: 2 },
        { groupName: "Tuesday Crew", venues: null },
        "en",
      )?.context?.parts,
    ).toEqual(["Tuesday Crew"]);
  });

  it("says a Social's step 2 is where and when, with or without a Group", () => {
    const expected = {
      title: ["Social"],
      subtitle: "Where and when. Format and players come next.",
      context: null,
    };
    expect(
      stepHeader({ type: "friendly_tournament", step: 2 }, NO_GROUP, "en"),
    ).toEqual(expected);
    expect(
      stepHeader({ type: "friendly_tournament", step: 2 }, WITH_GROUP, "en"),
    ).toEqual(expected);
  });

  it("leaves steps 3 and 4 to the step summary", () => {
    expect(
      stepHeader({ type: "friendly_game", step: 3 }, WITH_GROUP, "en"),
    ).toBe(null);
    expect(
      stepHeader({ type: "friendly_tournament", step: 4 }, WITH_GROUP, "en"),
    ).toBe(null);
  });
});

describe("nextStepTitle", () => {
  it("ends a football Game on Size and price", () => {
    expect(nextStepTitle("friendly_game", 3, "en", "football")).toBe(
      "Size and price",
    );
    expect(nextStepTitle("friendly_game", 3, "en")).toBe("Level and price");
    expect(nextStepTitle("friendly_game", 4, "en", "football")).toBeNull();
  });

  it("follows the Friendly game steps", () => {
    expect(nextStepTitle("friendly_game", 1, "en")).toBe("Where");
    expect(nextStepTitle("friendly_game", 2, "en")).toBe("When");
    expect(nextStepTitle("friendly_game", 3, "en")).toBe("Level and price");
  });

  it("follows the Friendly tournament steps", () => {
    expect(nextStepTitle("friendly_tournament", 1, "en")).toBe(
      "Where and when",
    );
    expect(nextStepTitle("friendly_tournament", 2, "en")).toBe(
      "Format and players",
    );
    expect(nextStepTitle("friendly_tournament", 3, "en")).toBe(
      "Entry and review",
    );
  });

  it("previews the Friendly game steps before a type is picked", () => {
    expect(nextStepTitle(null, 1, "en")).toBe("Where");
  });

  it("has nothing after the last step", () => {
    expect(nextStepTitle("friendly_game", 4, "en")).toBe(null);
  });

  it("reads Arabic", () => {
    expect(nextStepTitle("friendly_game", 1, "ar")).toBe("المكان");
    expect(
      stepHeader({ type: "friendly_game", step: 2 }, NO_GROUP, "ar")?.title,
    ).toEqual(["مباراة"]);
    expect(stepHeader({ type: null, step: 1 }, NO_GROUP, "ar")).toEqual({
      title: ["ماذا", "تنظّم؟"],
      subtitle: messagesFor("ar").socialCreate.type.hint,
      context: null,
    });
  });
});

describe("kickoffHero", () => {
  it("splits an evening start into value and meridiem", () => {
    expect(kickoffHero("2026-10-06", "20:00", "21:30", "en")).toEqual({
      value: "8:00",
      unit: "PM",
      trailing: "to 9:30 PM",
    });
  });

  it("reads a morning start", () => {
    expect(kickoffHero("2026-10-06", "09:30", "11:00", "en")).toEqual({
      value: "9:30",
      unit: "AM",
      trailing: "to 11:00 AM",
    });
  });

  it("crosses noon", () => {
    expect(kickoffHero("2026-10-06", "11:00", "12:30", "en")).toEqual({
      value: "11:00",
      unit: "AM",
      trailing: "to 12:30 PM",
    });
  });

  it("has no trailing part without a finish", () => {
    expect(kickoffHero("2026-10-06", "20:00", "", "en")).toEqual({
      value: "8:00",
      unit: "PM",
      trailing: null,
    });
  });

  it("drops a finish that is not after the start", () => {
    expect(kickoffHero("2026-10-06", "20:00", "19:00", "en")?.trailing).toBe(
      null,
    );
  });

  it("is a placeholder before a start time or for invalid input", () => {
    expect(kickoffHero("2026-10-06", "", "21:30", "en")).toBe(null);
    expect(kickoffHero("", "20:00", "21:30", "en")).toBe(null);
    expect(kickoffHero("2026-02-30", "20:00", "21:30", "en")).toBe(null);
    expect(kickoffHero("2026-10-06", "soon", "21:30", "en")).toBe(null);
  });
});

describe("friendlyGameTimeHeader", () => {
  const base = {
    day: "2026-10-06",
    startTime: "20:00",
    finishTime: "21:30",
    groupName: "Friday Padel",
    venueName: "Seef Padel Club",
    courtName: "Court 1",
    locale: "en" as const,
  };

  it("shows the kickoff hero with day, Venue and Court", () => {
    expect(friendlyGameTimeHeader(base)).toEqual({
      title: [],
      hero: { value: "8:00", unit: "PM", trailing: "to 9:30 PM" },
      subtitle: null,
      context: {
        parts: ["Tue 6 Oct 2026", "Seef Padel Club, Court 1"],
        stacked: true,
      },
    });
  });

  it("asks for a time before a start is picked", () => {
    const header = friendlyGameTimeHeader({
      ...base,
      startTime: "",
      finishTime: "",
    });
    expect(header.title).toEqual(["Pick a time"]);
    expect(header.hero).toBeUndefined();
  });

  it("falls back to the Group without a Venue and skips an empty Court", () => {
    expect(
      friendlyGameTimeHeader({ ...base, venueName: null, courtName: null })
        .context?.parts,
    ).toEqual(["Tue 6 Oct 2026", "Friday Padel"]);
  });
});

describe("socialSizeHeader", () => {
  const base = {
    tournamentShape: "groups_only" as const,
    teamCount: 12,
    venueCourtCount: 8,
    day: "2026-10-06",
    startTime: "15:30",
    finishTime: "19:00",
    venueName: "Seef Padel Club",
    locale: "en" as const,
  };

  it("leads with the size and its Court count, then the day with start to finish, then the Venue", () => {
    expect(socialSizeHeader(base)).toEqual({
      title: [],
      hero: { value: "12", unit: "", trailing: "teams, 6 courts" },
      subtitle: null,
      context: {
        parts: ["Tue 6 Oct, 3:30 PM to 7:00 PM", "Seef Padel Club"],
        stacked: true,
      },
    });
  });

  it("caps the Court count at the Courts the Venue has on record", () => {
    expect(
      socialSizeHeader({ ...base, teamCount: 18, venueCourtCount: 4 }).hero
        ?.trailing,
    ).toBe("teams, 4 courts");
  });

  it("does not cap a Venue with no Court on record", () => {
    expect(
      socialSizeHeader({ ...base, venueCourtCount: 0 }).hero?.trailing,
    ).toBe("teams, 6 courts");
  });

  it("counts players for an Americano", () => {
    expect(
      socialSizeHeader({ ...base, tournamentShape: "americano" }).hero,
    ).toEqual({ value: "24", unit: "", trailing: "players, 6 courts" });
  });

  it("skips the day line until both times are picked and the Venue when it is missing", () => {
    expect(
      socialSizeHeader({ ...base, finishTime: "", venueName: null }).context,
    ).toBeNull();
  });
});
