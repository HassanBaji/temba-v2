import { describe, expect, it } from "vitest";

import { bandFromLevel, formatLevel, levelFromMu } from "./level";
import { displayLabelFromStoredBand } from "./level-bands";
import {
  bandOfCeilingMu,
  ceilingLevelOfBand,
  heldAtBand,
  holdAtCeiling,
  levelCeilingProgress,
  padelCeilingBand,
  padelCeilingMu,
  PADEL_DECLARABLE_BANDS,
  padelDeclarationAllowed,
  PADEL_LEVEL_CEILING_BAND,
  ratingCeiling,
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

describe("ratingCeiling", () => {
  it("sends the default ceiling for a padel Rating with none stored", () => {
    expect(
      ratingCeiling({ sport: "padel", mu: 2300, ceilingBand: null }),
    ).toEqual({ ceilingBand: "B3", atCeiling: false });
    expect(
      ratingCeiling({ sport: "padel", mu: 2400, ceilingBand: null }),
    ).toEqual({ ceilingBand: "B3", atCeiling: true });
  });

  it("sends a placed Rating's own ceiling", () => {
    expect(
      ratingCeiling({ sport: "padel", mu: 2400, ceilingBand: "B2" }),
    ).toEqual({ ceilingBand: "B2", atCeiling: false });
  });

  it("sends no ceiling on football", () => {
    expect(
      ratingCeiling({ sport: "football", mu: 2600, ceilingBand: null }),
    ).toEqual({ ceilingBand: null, atCeiling: false });
  });
});

describe("levelCeilingProgress", () => {
  const bMinus = { levelBand: "B3" as const, ceilingBand: "B3" as const };

  it("fills from 4.20 to the ceiling at 4.80", () => {
    expect(
      levelCeilingProgress({ ...bMinus, levelValue: 4.2, atCeiling: false }),
    ).toEqual({
      band: "B-",
      top: 4.8,
      percent: 0,
      atCeiling: false,
      next: "B",
    });
    expect(
      levelCeilingProgress({ ...bMinus, levelValue: 4.5, atCeiling: false })
        ?.percent,
    ).toBe(50);
    expect(
      levelCeilingProgress({ ...bMinus, levelValue: 4.8, atCeiling: true })
        ?.percent,
    ).toBe(100);
  });

  it("is null under the ceiling band, in the top band and without a ceiling", () => {
    expect(
      levelCeilingProgress({
        levelBand: "C1",
        ceilingBand: "B3",
        levelValue: 3.8,
      }),
    ).toBeNull();
    expect(
      levelCeilingProgress({
        levelBand: "B3",
        ceilingBand: "B2",
        levelValue: 4.5,
      }),
    ).toBeNull();
    expect(
      levelCeilingProgress({
        levelBand: "A",
        ceilingBand: "A",
        levelValue: 6.6,
      }),
    ).toBeNull();
    expect(
      levelCeilingProgress({
        levelBand: "B3",
        ceilingBand: null,
        levelValue: 4.5,
      }),
    ).toBeNull();
  });

  it("names B+ for a player placed in B and showing B", () => {
    expect(
      levelCeilingProgress({
        levelBand: "B2",
        ceilingBand: "B2",
        levelValue: 5.2,
        atCeiling: false,
      }),
    ).toEqual({
      band: "B",
      top: 5.5,
      percent: 50,
      atCeiling: false,
      next: "B+",
    });
  });

  it("is at the ceiling once the rounded Level reaches it, whatever μ says", () => {
    expect(
      levelCeilingProgress({ ...bMinus, levelValue: 4.799, atCeiling: false }),
    ).toMatchObject({ percent: 100, atCeiling: true });
  });

  it("reads a band above the ceiling as full, with no ceiling Level to reach", () => {
    expect(
      levelCeilingProgress({
        levelBand: "B2",
        ceilingBand: "B3",
        levelValue: 5.2,
        atCeiling: true,
      }),
    ).toEqual({
      band: "B",
      top: null,
      percent: 100,
      atCeiling: true,
      next: "B+",
    });
  });
});

describe("padelDeclarationAllowed", () => {
  it("allows every band up to B- and I don't know", () => {
    for (const choice of [
      "D3",
      "D2",
      "D1",
      "C3",
      "C2",
      "C1",
      "B3",
      "unknown",
    ] as const) {
      expect(padelDeclarationAllowed(choice)).toBe(true);
    }
  });

  it("refuses B, B+ and A", () => {
    for (const choice of ["B2", "B1", "A"] as const) {
      expect(padelDeclarationAllowed(choice)).toBe(false);
    }
  });

  it("offers the display bands D to B-", () => {
    expect(PADEL_DECLARABLE_BANDS).toEqual(["D", "D+", "C-", "C", "C+", "B-"]);
  });
});
