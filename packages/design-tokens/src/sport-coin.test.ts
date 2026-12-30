import { describe, expect, it } from "vitest";

import { markCoins } from "./marks.ts";
import { sportCoinColours } from "./sport-coin.ts";

describe("sportCoinColours", () => {
  it("takes the green and the gold of the Mark coins", () => {
    expect(sportCoinColours.football).toEqual({
      disc: markCoins.goal_machine.disc,
      shade: markCoins.goal_machine.shade,
    });
    expect(sportCoinColours.padel).toEqual({
      disc: markCoins.mvp.disc,
      shade: markCoins.mvp.shade,
    });
  });
});
