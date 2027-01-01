import { describe, expect, it } from "vitest";

import { readSets } from "./game-actions";
import { readRating } from "./player-actions";

describe("readRating", () => {
  it("reads a football OVR as a whole number in range", () => {
    expect(readRating("football", " 78 ")).toBe(78);
    for (const text of ["", "39", "100", "78.5", "7"]) {
      expect(readRating("football", text)).toBeNull();
    }
  });

  it("reads a padel Level to one decimal, in range", () => {
    expect(readRating("padel", "4.6")).toBe(4.6);
    expect(readRating("padel", "0")).toBe(0);
    for (const text of ["", "7.1", "4.65", "-1", "B-"]) {
      expect(readRating("padel", text)).toBeNull();
    }
  });
});

describe("readSets", () => {
  it("reads whole scores and refuses an empty or too large one", () => {
    expect(readSets([["6", "3"]], 7)).toEqual([[6, 3]]);
    expect(readSets([["6", ""]], 7)).toBeNull();
    expect(readSets([["8", "6"]], 7)).toBeNull();
    expect(
      readSets(
        [
          ["6", "3"],
          ["4", "x"],
        ],
        7,
      ),
    ).toBeNull();
  });
});
