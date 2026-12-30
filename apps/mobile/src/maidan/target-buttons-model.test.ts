import { describe, expect, it } from "vitest";

import { targetButtonFrame } from "./target-buttons-model";

describe("targetButtonFrame", () => {
  it("gives a lone button the row", () => {
    expect(targetButtonFrame(0, 1, false)).toEqual({ flex: 1, minWidth: 0 });
    expect(targetButtonFrame(0, 1, true)).toEqual({ flex: 1, minWidth: 0 });
  });

  it("gives the first of two what the second leaves", () => {
    expect(targetButtonFrame(0, 2, false)).toEqual({
      flex: 1,
      minWidth: 0,
      paddingEnd: 4,
    });
    expect(targetButtonFrame(1, 2, false)).toEqual({
      flexShrink: 0,
      paddingStart: 4,
    });
  });

  it("holds the second to half the row when the two are even", () => {
    expect(targetButtonFrame(0, 2, true)).toEqual({
      flex: 1,
      minWidth: 0,
      paddingEnd: 4,
    });
    expect(targetButtonFrame(1, 2, true)).toEqual({
      flexShrink: 0,
      paddingStart: 4,
      minWidth: "50%",
    });
  });

  it("never lets the second shrink under its label", () => {
    for (const even of [false, true]) {
      expect(targetButtonFrame(1, 2, even).flexShrink).toBe(0);
    }
  });
});
