import { describe, expect, it } from "vitest";

import { bandFromLevel, formatLevel, levelFromMu } from "./level";
import { displayLabelFromStoredBand } from "./level-bands";
import {
  bandOfCeilingMu,
  ceilingLevelOfBand,
  heldAtBand,
  holdAtCeiling,
  padelCeilingBand,
  padelCeilingMu,
  PADEL_LEVEL_CEILING_BAND,
} from "./level-ceiling";
import { LEVEL_BAND_MAX_TENTHS } from "./level-range";

describe("Level ceiling", () => {
  it("is the top of B-, Level 4.80 and μ 2400, by default", () => {
    expect(PADEL_LEVEL_CEILING_BAND).toBe("B3");
    expect(padelCeilingBand(null)).toBe("B3");
    expect(padelCeilingBand(undefined)).toBe("B3");
    expect(ceilingLevelOfBand("B3")).toBe(4.8);
    expect(padelCeilingMu(null)).toBe(2400);
  });

  it("is 5.50 for B, 6.20 for B+ and 7.00 for A", () => {
    expect(levelFromMu(padelCeilingMu("B2"))).toBe(5.5);
    expect(levelFromMu(padelCeilingMu("B1"))).toBe(6.2);
    expect(levelFromMu(padelCeilingMu("A"))).toBe(7);
    expect(ceilingLevelOfBand("B2")).toBe(5.5);
    expect(ceilingLevelOfBand("B1")).toBe(6.2);
    expect(ceilingLevelOfBand("A")).toBe(7);
  });

  it("shows B- at 4.80 and passes a Game Level range of up to B-", () => {
    const level = levelFromMu(padelCeilingMu(null));
    expect(displayLabelFromStoredBand(bandFromLevel(level))).toBe("B-");
    const tenths = Math.round(Number(formatLevel(level)) * 10);
    expect(tenths).toBeLessThanOrEqual(LEVEL_BAND_MAX_TENTHS.B3);
  });

  it("reads which band a ceiling μ tops", () => {
    expect(bandOfCeilingMu(2400)).toBe("B3");
    expect(bandOfCeilingMu(padelCeilingMu("B2"))).toBe("B2");
    expect(bandOfCeilingMu(2401)).toBeNull();
  });

  it("holds a rise at the ceiling and never lowers", () => {
    expect(
      holdAtCeiling({ muBefore: 2380, earnedMu: 2410, ceilingMu: 2400 }),
    ).toBe(2400);
    expect(
      holdAtCeiling({ muBefore: 2380, earnedMu: 2390, ceilingMu: 2400 }),
    ).toBe(2390);
    expect(
      holdAtCeiling({ muBefore: 2500, earnedMu: 2520, ceilingMu: 2400 }),
    ).toBe(2500);
    expect(
      holdAtCeiling({ muBefore: 2500, earnedMu: 2450, ceilingMu: 2400 }),
    ).toBe(2450);
  });

  it("names the band a held Match stopped at", () => {
    expect(heldAtBand({ muAfter: 2400, ceilingBand: null })).toBe("B3");
    expect(
      heldAtBand({ muAfter: padelCeilingMu("B2"), ceilingBand: "B2" }),
    ).toBe("B2");
    expect(heldAtBand({ muAfter: 2600, ceilingBand: null })).toBe("B3");
    expect(
      heldAtBand({ muAfter: padelCeilingMu("B2"), ceilingBand: null }),
    ).toBe("B3");
    expect(
      heldAtBand({ muAfter: padelCeilingMu("A"), ceilingBand: "B2" }),
    ).toBe("B2");
  });
});
