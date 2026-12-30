import { invertedFocusPalettes, palettes } from "@repo/design-tokens";
import {
  maidanModePictures,
  maidanModeToneRoles,
  maidanSectionColours,
  maidanSectionPictures,
  type MaidanModeKey,
  type MaidanPictureElement,
  type MaidanSectionKey,
} from "@repo/design-tokens/maidan";
import { describe, expect, it } from "vitest";

import {
  MODE_THUMB_VIEW_BOX,
  modeTones,
  PICTURE_VIEW_BOX,
  pictureAccessibilityProps,
  pictureShapeProps,
  sectionSquareRadius,
  sectionToneColours,
} from "./maidan-picture-model";

const SECTIONS = Object.keys(maidanSectionPictures) as MaidanSectionKey[];
const MODES = Object.keys(maidanModePictures) as MaidanModeKey[];
const SCHEMES = ["light", "dark"] as const;
const HATCH = "url(#hatch-1)";

function paintOf(props: ReturnType<typeof pictureShapeProps>) {
  return "stroke" in props ? props.stroke : props.fill;
}

describe("PICTURE_VIEW_BOX", () => {
  it("is the 320 by 140 box every picture is drawn in", () => {
    expect(PICTURE_VIEW_BOX).toBe("0 0 320 140");
  });
});

describe("MODE_THUMB_VIEW_BOX", () => {
  it("cuts a square around the middle of a mode picture", () => {
    expect(MODE_THUMB_VIEW_BOX).toBe("55 -35 210 210");
  });
});

describe("sectionToneColours", () => {
  it("keeps a section's two colours in both schemes", () => {
    for (const section of SECTIONS) {
      for (const scheme of SCHEMES) {
        const tones = sectionToneColours(
          section,
          invertedFocusPalettes[scheme],
        );
        expect(tones.disc).toBe(maidanSectionColours[section].disc);
        expect(tones.shade).toBe(maidanSectionColours[section].shade);
      }
    }
  });

  it("moves only the light tone with the scheme, and it is never white in dark", () => {
    const light = sectionToneColours("team", invertedFocusPalettes.light);
    const dark = sectionToneColours("team", invertedFocusPalettes.dark);
    expect(light.light).toBe(invertedFocusPalettes.light.onControl);
    expect(dark.light).toBe(invertedFocusPalettes.dark.onControl);
    expect(dark.light).not.toBe(light.light);
  });

  it("paints every element of every section picture in one of its three tones", () => {
    for (const section of SECTIONS) {
      const tones = sectionToneColours(section, invertedFocusPalettes.light);
      for (const sport of ["football", "padel"] as const) {
        for (const element of maidanSectionPictures[section][sport]) {
          expect(Object.values(tones)).toContain(
            paintOf(pictureShapeProps(element, tones[element.tone])),
          );
        }
      }
    }
  });
});

describe("modeTones", () => {
  it("draws on a wash ground in the scheme's own roles", () => {
    for (const scheme of SCHEMES) {
      const tones = modeTones(scheme, HATCH);
      expect(tones.ground).toBe(palettes[scheme].wash);
      expect(tones.colours).toEqual({
        line: palettes[scheme][maidanModeToneRoles.line],
        ink: palettes[scheme].ink,
        wash: palettes[scheme].wash,
        hatch: HATCH,
      });
    }
  });

  it("reads the lifted rule and hatch of Palette v2, not the inverted focus ones", () => {
    const tones = modeTones("light", HATCH);
    expect(tones.colours.line).not.toBe(invertedFocusPalettes.light.dimrule);
    expect(tones.hatchStroke).toBe(palettes.light.hatchStrokeOnInk);
    expect(modeTones("dark", HATCH).hatchStroke).toBe(
      palettes.dark.hatchStrokeOnInk,
    );
  });

  it("paints every element of both mode pictures, open seats through the pattern", () => {
    const { colours } = modeTones("light", HATCH);
    for (const mode of MODES) {
      for (const element of maidanModePictures[mode]) {
        expect(paintOf(pictureShapeProps(element, colours[element.tone]))).toBe(
          element.tone === "hatch"
            ? HATCH
            : palettes.light[maidanModeToneRoles[element.tone]],
        );
      }
    }
  });
});

describe("pictureShapeProps", () => {
  const { shade } = maidanSectionColours.team;
  const circle: MaidanPictureElement<string> = {
    shape: "circle",
    attrs: { cx: 70, cy: 44, r: 13 },
    tone: "shade",
    paint: "fill",
  };

  it("fills a filled element and gives it neither a stroke nor an opacity", () => {
    expect(pictureShapeProps(circle, shade)).toEqual({
      cx: 70,
      cy: 44,
      r: 13,
      fill: shade,
    });
  });

  it("strokes a stroked element with no fill, keeping its stroke width", () => {
    expect(
      pictureShapeProps(
        {
          ...circle,
          attrs: { ...circle.attrs, strokeWidth: 2.4 },
          paint: "stroke",
        },
        shade,
      ),
    ).toEqual({
      cx: 70,
      cy: 44,
      r: 13,
      strokeWidth: 2.4,
      fill: "none",
      stroke: shade,
    });
  });

  it("honours an element's opacity", () => {
    expect(pictureShapeProps({ ...circle, opacity: 0.35 }, shade).opacity).toBe(
      0.35,
    );
  });
});

describe("pictureAccessibilityProps", () => {
  it("hides a picture with no label from assistive technology", () => {
    expect(pictureAccessibilityProps(undefined)).toEqual({
      accessibilityElementsHidden: true,
      importantForAccessibility: "no-hide-descendants",
      "aria-hidden": true,
    });
  });

  it("makes a labelled picture one image", () => {
    expect(pictureAccessibilityProps("Two teams on a pitch")).toEqual({
      accessible: true,
      accessibilityRole: "image",
      accessibilityLabel: "Two teams on a pitch",
    });
  });
});

describe("sectionSquareRadius", () => {
  it("rounds the design's 10 square by 3", () => {
    expect(sectionSquareRadius(10)).toBe(3);
  });
});
