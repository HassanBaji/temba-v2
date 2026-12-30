import { describe, expect, it } from "vitest";

import { youSportControl } from "./you-sport-model";

describe("youSportControl", () => {
  it("makes a segment of two sports, football first, showing the App's sport", () => {
    expect(
      youSportControl({
        setUp: ["padel", "football"],
        active: "padel",
      }),
    ).toEqual({
      sports: ["football", "padel"],
      addable: [],
      sport: "padel",
      segmented: true,
    });
  });

  it("has no segment with one sport, and offers the other to add", () => {
    expect(youSportControl({ setUp: ["padel"], active: "football" })).toEqual({
      sports: ["padel"],
      addable: ["football"],
      sport: "padel",
      segmented: false,
    });
  });

  it("has no sport before one is set up", () => {
    expect(youSportControl({ setUp: [], active: "football" })).toEqual({
      sports: [],
      addable: ["football", "padel"],
      sport: null,
      segmented: false,
    });
  });
});
