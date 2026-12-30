import { palettes, type ColorScheme, type Palette } from "@repo/design-tokens";
import {
  maidanModeThumbViewBox,
  maidanModeToneRoles,
  maidanPictureLightRole,
  maidanPictureViewBox,
  maidanSectionColours,
  type MaidanModeTone,
  type MaidanPictureElement,
  type MaidanPictureTone,
  type MaidanSectionKey,
} from "@repo/design-tokens/maidan";

export const PICTURE_VIEW_BOX = `0 0 ${maidanPictureViewBox.width} ${maidanPictureViewBox.height}`;

/** The square a mode picture is cut to in a list row. */
export const MODE_THUMB_VIEW_BOX = `${maidanModeThumbViewBox.x} ${maidanModeThumbViewBox.y} ${maidanModeThumbViewBox.width} ${maidanModeThumbViewBox.height}`;

/** A section picture keeps its two colours in both schemes; only `light` moves. */
export function sectionToneColours(
  section: MaidanSectionKey,
  colors: Palette,
): Record<MaidanPictureTone, string> {
  const { disc, shade } = maidanSectionColours[section];
  return { disc, shade, light: colors[maidanPictureLightRole] };
}

export type ModeTones = {
  ground: string;
  hatchStroke: string;
  colours: Record<MaidanModeTone, string>;
};

/**
 * A mode picture is a lifted surface in miniature: a `wash` ground carrying the
 * lifted rule and the lifted hatch. The mobile App's own palette still holds
 * the inverted focus roles (ADR-0085), where `dimrule` is a rule on black, so
 * these are read from Palette v2. `hatch` paints through the picture's pattern.
 */
export function modeTones(scheme: ColorScheme, hatchPaint: string): ModeTones {
  const v2 = palettes[scheme];
  return {
    ground: v2.wash,
    hatchStroke: v2.hatchStrokeOnInk,
    colours: {
      line: v2[maidanModeToneRoles.line],
      ink: v2[maidanModeToneRoles.ink],
      wash: v2[maidanModeToneRoles.wash],
      hatch: hatchPaint,
    },
  };
}

/** The SVG props of one element: a stroked element paints no fill. */
export function pictureShapeProps(
  element: MaidanPictureElement<string>,
  colour: string,
) {
  return {
    ...element.attrs,
    ...(element.paint === "stroke"
      ? { fill: "none", stroke: colour }
      : { fill: colour }),
    ...(element.opacity === undefined ? {} : { opacity: element.opacity }),
  };
}

/** A picture is decorative unless it is given a label (ADR-0126). */
export function pictureAccessibilityProps(label: string | undefined) {
  return label === undefined
    ? ({
        accessibilityElementsHidden: true,
        importantForAccessibility: "no-hide-descendants",
        "aria-hidden": true,
      } as const)
    : ({
        accessible: true,
        accessibilityRole: "image",
        accessibilityLabel: label,
      } as const);
}

const SQUARE_CORNER = 0.3;

/** The corner of a section's square: 3 on the design's 10. */
export function sectionSquareRadius(size: number) {
  return size * SQUARE_CORNER;
}
