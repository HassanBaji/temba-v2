import { describe, expect, it } from "vitest";

import { youSportControl } from "./you-sport-model";

describe("youSportControl", () => {
  it("makes a segment of two sports, football first, opening on the App's sport", () => {
    expect(
      youSportControl({
        setUp: ["padel", "football"],
        active: "padel",
        chosen: null,
      }),
    ).toEqual({
      sports: ["football", "padel"],
      addable: [],
      sport: "padel",
      segmented: true,
    });
  });

  it("shows the picked part without moving the App", () => {
    expect(
      youSportControl({
        setUp: ["padel", "football"],
        active: "padel",
        chosen: "football",
      }).sport,
    ).toBe("football");
  });

  it("has no segment with one sport, and offers the other to add", () => {
    expect(
      youSportControl({ setUp: ["padel"], active: "football", chosen: null }),
    ).toEqual({
      sports: ["padel"],
      addable: ["football"],
      sport: "padel",
      segmented: false,
    });
  });

  it("drops a pick that is not set up", () => {
    expect(
      youSportControl({
        setUp: ["football"],
        active: "football",
        chosen: "padel",
      }).sport,
    ).toBe("football");
  });

  it("has no sport before one is set up", () => {
    expect(
      youSportControl({ setUp: [], active: "football", chosen: null }),
    ).toEqual({
      sports: [],
      addable: ["football", "padel"],
      sport: null,
      segmented: false,
    });
  });
});
