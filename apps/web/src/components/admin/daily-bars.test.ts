import { describe, expect, it } from "vitest";

import { niceCeiling } from "./daily-bars";

describe("niceCeiling", () => {
  it("rounds the top of the axis up to a clean number", () => {
    expect([0, 3, 5, 11, 21, 70, 100, 450].map(niceCeiling)).toEqual([
      4, 4, 5, 20, 50, 100, 100, 500,
    ]);
  });
});
