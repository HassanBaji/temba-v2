import { describe, expect, it } from "vitest";
import {
  maidanModePictures,
  maidanModeThumbViewBox,
  maidanModeToneRoles,
  maidanPictureLightRole,
  maidanPictureViewBox,
  maidanSectionColours,
  maidanSectionPictures,
  type MaidanPictureElement,
  type MaidanSectionKey,
} from "./maidan.ts";
import { markCoins } from "./marks.ts";
import { colors, darkColors } from "./tokens.ts";

const sections = Object.keys(maidanSectionColours) as MaidanSectionKey[];
const SPORTS = ["football", "padel"] as const;

function drawsSomething(element: MaidanPictureElement<string>) {
  const { cx, cy, r, x, y, width, height, d } = element.attrs;
  if (element.shape === "circle") {
    return [cx, cy, r].every((value) => typeof value === "number");
  }
  if (element.shape === "rect") {
    return [x, y, width, height].every((value) => typeof value === "number");
  }
  return typeof d === "string" && d.length > 0;
}

describe("maidanSectionColours", () => {
  it("names the five sections in the hub's order", () => {
    expect(sections).toEqual([
      "team",
      "play",
      "competitions",
      "requests",
      "season",
    ]);
  });

  it("takes each section's two colours from a Mark coin", () => {
    const coins = Object.values(markCoins).map(
      (coin) => `${coin.disc} ${coin.shade}`,
    );
    for (const section of sections) {
      const { disc, shade } = maidanSectionColours[section];
      expect(coins).toContain(`${disc} ${shade}`);
    }
  });
});

describe("maidanSectionPictures", () => {
  it("has a picture of each section in both sports", () => {
    for (const section of sections) {
      for (const sport of SPORTS) {
        expect(maidanSectionPictures[section][sport].length).toBeGreaterThan(0);
      }
    }
  });

  it("draws the team and Play differently in padel", () => {
    expect(maidanSectionPictures.team.padel).not.toBe(
      maidanSectionPictures.team.football,
    );
    expect(maidanSectionPictures.play.padel).not.toBe(
      maidanSectionPictures.play.football,
    );
    expect(maidanSectionPictures.requests.padel).toBe(
      maidanSectionPictures.requests.football,
    );
  });

  it("paints every element in one of the three tones, with its geometry", () => {
    for (const section of sections) {
      for (const sport of SPORTS) {
        for (const element of maidanSectionPictures[section][sport]) {
          expect(["disc", "shade", "light"]).toContain(element.tone);
          expect(drawsSomething(element)).toBe(true);
          if (element.paint === "stroke") {
            expect(element.attrs.strokeWidth).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("stays inside the viewBox's width", () => {
    for (const section of sections) {
      for (const element of maidanSectionPictures[section].football) {
        const { cx, r, x, width } = element.attrs;
        if (cx != null && r != null) {
          expect(cx - r).toBeGreaterThanOrEqual(0);
          expect(cx + r).toBeLessThanOrEqual(maidanPictureViewBox.width);
        }
        if (x != null && width != null) {
          expect(x + width).toBeLessThanOrEqual(maidanPictureViewBox.width);
        }
      }
    }
  });

  it("reads the light tone as white in light and never white in dark", () => {
    expect(colors[maidanPictureLightRole]).toBe("#ffffff");
    expect(darkColors[maidanPictureLightRole]).not.toBe("#ffffff");
  });
});

describe("maidanModePictures", () => {
  it("has Versus and Rush", () => {
    expect(Object.keys(maidanModePictures)).toEqual(["versus", "rush"]);
  });

  it("draws only in the scheme's own roles and the hatch", () => {
    const tones = [...Object.keys(maidanModeToneRoles), "hatch"];
    for (const picture of Object.values(maidanModePictures)) {
      for (const element of picture) {
        expect(tones).toContain(element.tone);
        expect(drawsSomething(element)).toBe(true);
      }
    }
  });

  it("leaves seats open only in Rush", () => {
    const open = (key: keyof typeof maidanModePictures) =>
      maidanModePictures[key].filter((element) => element.tone === "hatch")
        .length;
    expect(open("versus")).toBe(0);
    expect(open("rush")).toBeGreaterThan(0);
  });

  it("cuts a list row's square around the middle of the picture", () => {
    const { x, y, width, height } = maidanModeThumbViewBox;
    expect(width).toBe(height);
    expect(x + width / 2).toBe(maidanPictureViewBox.width / 2);
    expect(y + height / 2).toBe(maidanPictureViewBox.height / 2);
    expect(height).toBeGreaterThan(maidanPictureViewBox.height);
  });
});
