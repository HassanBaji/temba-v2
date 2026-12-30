import { describe, expect, it } from "vitest";

import { knownPrimary, primaryTeamRead } from "./maidan-team-model";

const GOOZ = {
  id: "t1",
  displayName: "Gooz FC",
  rosterCount: 7,
  otherMemberNames: ["a", "b", "c", "d", "e", "f"],
};
const NOTHING = { data: undefined, error: null };

describe("knownPrimary", () => {
  it("is not known until the hub is read", () => {
    expect(knownPrimary(undefined, ["t1"])).toBeUndefined();
  });

  it("is the hub's primary Team", () => {
    expect(knownPrimary({ primary: GOOZ, fetching: false }, ["t1"])).toBe(GOOZ);
    expect(knownPrimary({ primary: GOOZ, fetching: true }, ["t1", "t2"])).toBe(
      GOOZ,
    );
  });

  it("is no Team for a player without one", () => {
    expect(knownPrimary({ primary: null, fetching: false }, [])).toBeNull();
    expect(knownPrimary({ primary: null, fetching: true }, [])).toBeNull();
  });

  it("trusts the hub while the viewer's Teams are still loading", () => {
    expect(knownPrimary({ primary: GOOZ, fetching: true }, undefined)).toBe(
      GOOZ,
    );
  });

  it("waits for the hub's next read when the viewer is no longer on the Team", () => {
    expect(
      knownPrimary({ primary: GOOZ, fetching: true }, ["t2"]),
    ).toBeUndefined();
    expect(knownPrimary({ primary: GOOZ, fetching: true }, [])).toBeUndefined();
  });

  it("keeps a Team the viewer acts for without being on its Roster", () => {
    const acted = {
      ...GOOZ,
      otherMemberNames: [...GOOZ.otherMemberNames, "g"],
    };
    expect(knownPrimary({ primary: acted, fetching: true }, [])).toBe(acted);
  });

  it("waits for the hub's next read when the viewer now has a Team", () => {
    expect(
      knownPrimary({ primary: null, fetching: true }, ["t1"]),
    ).toBeUndefined();
  });

  it("keeps the hub's word once it has been read again", () => {
    expect(knownPrimary({ primary: GOOZ, fetching: false }, [])).toBe(GOOZ);
    expect(knownPrimary({ primary: null, fetching: false }, ["t1"])).toBeNull();
  });
});

describe("primaryTeamRead", () => {
  it("loads until the primary Team is known", () => {
    expect(primaryTeamRead(undefined, NOTHING, false)).toEqual({
      status: "loading",
    });
  });

  it("is ready with no Team for a player without one", () => {
    expect(primaryTeamRead(null, NOTHING, false)).toEqual({
      status: "ready",
      team: null,
    });
  });

  it("loads the Team's own read, then shows it", () => {
    expect(primaryTeamRead(GOOZ, NOTHING, false)).toEqual({
      status: "loading",
    });
    expect(
      primaryTeamRead(GOOZ, { data: { roster: 14 }, error: null }, false),
    ).toEqual({ status: "ready", team: { roster: 14 } });
  });

  it("keeps what it last showed when a later read fails", () => {
    expect(
      primaryTeamRead(
        GOOZ,
        { data: { roster: 14 }, error: { message: "Offline" } },
        false,
      ),
    ).toEqual({ status: "ready", team: { roster: 14 } });
  });

  it("says why the Team could not be read", () => {
    expect(
      primaryTeamRead(
        GOOZ,
        { data: undefined, error: { message: "Team not found" } },
        false,
      ),
    ).toEqual({ status: "error", message: "Team not found" });
  });

  it("waits out a hub being read again before calling it an error", () => {
    expect(
      primaryTeamRead(
        GOOZ,
        { data: undefined, error: { message: "Team not found" } },
        true,
      ),
    ).toEqual({ status: "loading" });
  });
});
