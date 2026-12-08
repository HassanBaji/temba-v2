import { describe, expect, it } from "vitest";

import {
  venueSportsChoice,
  venueSportsInOrder,
  venueSportsLabel,
  venueSportsOfChoice,
} from "./venue-sports";

describe("Venue sports", () => {
  it("stores each sport once, padel first", () => {
    expect(venueSportsInOrder(["football", "padel", "football"])).toEqual([
      "padel",
      "football",
    ]);
    expect(venueSportsInOrder(["football"])).toEqual(["football"]);
  });

  it("reads the list as one of three choices", () => {
    expect(venueSportsChoice(["padel"])).toBe("padel");
    expect(venueSportsChoice(["football"])).toBe("football");
    expect(venueSportsChoice(["football", "padel"])).toBe("both");
  });

  it("turns a choice back into the list", () => {
    expect(venueSportsOfChoice("padel")).toEqual(["padel"]);
    expect(venueSportsOfChoice("football")).toEqual(["football"]);
    expect(venueSportsOfChoice("both")).toEqual(["padel", "football"]);
  });

  it("labels the choice in both locales", () => {
    expect(venueSportsLabel(["padel"], "en")).toBe("Padel only");
    expect(venueSportsLabel(["football"], "en")).toBe("Football only");
    expect(venueSportsLabel(["padel", "football"], "en")).toBe(
      "Padel and football",
    );
    expect(venueSportsLabel(["football"], "ar")).toBe("كرة القدم فقط");
  });
});
