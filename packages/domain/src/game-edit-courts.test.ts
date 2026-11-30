import { describe, expect, it } from "vitest";

import { gameEditCourtCount, type GameEditSocial } from "./game-edit-courts";

const social: GameEditSocial = {
  tournamentShape: "groups_only",
  courtCount: 6,
  courtCountStored: true,
  americano: false,
};
const saved = { venueId: "venue-a", teamCount: 12, playersAllowed: 24 };

describe("gameEditCourtCount", () => {
  it("is the Social's own Court count while its size and Venue stand", () => {
    expect(
      gameEditCourtCount({ social, saved, draft: saved, venueCourtCount: 4 }),
    ).toBe(6);
  });

  it("follows a drafted size: two Game teams a Court, capped by the Venue", () => {
    expect(
      gameEditCourtCount({
        social,
        saved,
        draft: { ...saved, teamCount: 8 },
        venueCourtCount: 8,
      }),
    ).toBe(4);
    expect(
      gameEditCourtCount({
        social,
        saved,
        draft: { ...saved, teamCount: 20 },
        venueCourtCount: 8,
      }),
    ).toBe(8);
  });

  it("follows a drafted Venue, and one with no Court on record caps nothing", () => {
    expect(
      gameEditCourtCount({
        social,
        saved,
        draft: { ...saved, venueId: "venue-b" },
        venueCourtCount: 3,
      }),
    ).toBe(3);
    expect(
      gameEditCourtCount({
        social,
        saved,
        draft: { ...saved, venueId: "venue-b" },
        venueCourtCount: 0,
      }),
    ).toBe(6);
  });

  it("sizes an Americano by its players, four a Court", () => {
    const americano = {
      ...social,
      tournamentShape: "americano",
      americano: true,
    };
    expect(
      gameEditCourtCount({
        social: americano,
        saved,
        draft: { ...saved, playersAllowed: 16 },
        venueCourtCount: 8,
      }),
    ).toBe(4);
    expect(
      gameEditCourtCount({
        social: americano,
        saved,
        draft: { ...saved, teamCount: 2 },
        venueCourtCount: 8,
      }),
    ).toBe(6);
  });

  it("never caps King of the court at the Venue's Courts", () => {
    expect(
      gameEditCourtCount({
        social: { ...social, tournamentShape: "king_of_the_court" },
        saved,
        draft: { ...saved, teamCount: 10 },
        venueCourtCount: 2,
      }),
    ).toBe(5);
  });

  it("follows an Americano that grows, whatever its saved Game team count says", () => {
    const americano = { ...social, courtCount: 2, americano: true };
    const eight = { venueId: "venue-a", teamCount: 4, playersAllowed: 8 };
    expect(
      gameEditCourtCount({
        social: americano,
        saved: eight,
        draft: { ...eight, playersAllowed: 24 },
        venueCourtCount: 8,
      }),
    ).toBe(6);
  });

  it("lets a Social from before the Court count record any of its Venue's Courts", () => {
    const older = { ...social, courtCount: 2, courtCountStored: false };
    expect(
      gameEditCourtCount({
        social: older,
        saved,
        draft: saved,
        venueCourtCount: 8,
      }),
    ).toBe(8);
    expect(
      gameEditCourtCount({
        social: older,
        saved,
        draft: saved,
        venueCourtCount: 0,
      }),
    ).toBe(2);
  });
});
