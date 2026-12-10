import type { CoinAttrs } from "./marks";
import { seriesBadgeColours } from "./series";
import type { ColorRole } from "./tokens";

/**
 * Maidan section pictures (ADR-0126). Like a Mark coin, a picture is data, not
 * chrome: each section of the Maidan has one, in two colours that never leave
 * it, and they are the Mark coins' colours. Transcribed from
 * `.scratch/design/maidan/Maidan.html` in a 320 by 140 viewBox, drawn over a
 * ground of the section's `disc`.
 */

export const maidanPictureViewBox = { width: 320, height: 140 } as const;

export const maidanSectionColours = {
  team: seriesBadgeColours.blue,
  play: seriesBadgeColours.red,
  competitions: seriesBadgeColours.gold,
  requests: seriesBadgeColours.purple,
  season: seriesBadgeColours.teal,
} as const;

export type MaidanSectionKey = keyof typeof maidanSectionColours;

export type MaidanPictureSport = "football" | "padel";

export type MaidanPictureTone = "disc" | "shade" | "light";

/**
 * The role a picture's `light` tone reads: white in light, and in dark the
 * lightest grey, since nothing in dark is white (ADR-0064).
 */
export const maidanPictureLightRole = "onControl" satisfies ColorRole;

export type MaidanPictureElement<Tone extends string = MaidanPictureTone> = {
  shape: "circle" | "rect" | "path";
  attrs: CoinAttrs;
  tone: Tone;
  /** A stroked element paints no fill. */
  paint: "fill" | "stroke";
  opacity?: number;
};

type SectionPicture = readonly MaidanPictureElement[];

/** A team. */
const teamFootballPicture: SectionPicture = [
  {
    shape: "circle",
    attrs: { cx: 70, cy: 44, r: 13 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M45 150V71Q45 60 57.5 60H82.5Q95 60 95 71V150Z" },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 130, cy: 44, r: 13 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M105 150V71Q105 60 117.5 60H142.5Q155 60 155 71V150Z" },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 190, cy: 44, r: 13 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M165 150V71Q165 60 177.5 60H202.5Q215 60 215 71V150Z" },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 250, cy: 44, r: 13 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M225 150V71Q225 60 237.5 60H262.5Q275 60 275 71V150Z" },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 100, cy: 78, r: 15 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M71 150V107Q71 96 85.5 96H114.5Q129 96 129 107V150Z" },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 160, cy: 78, r: 15 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M131 150V107Q131 96 145.5 96H174.5Q189 96 189 107V150Z" },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 220, cy: 78, r: 15 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M191 150V107Q191 96 205.5 96H234.5Q249 96 249 107V150Z" },
    tone: "light",
    paint: "fill",
  },
];

/** A pair. */
const teamPadelPicture: SectionPicture = [
  {
    shape: "circle",
    attrs: { cx: 128, cy: 52, r: 19 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M90 150V87Q90 75 109 75H147Q166 75 166 87V150Z" },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 196, cy: 62, r: 21 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M155 150V99Q155 87 175.5 87H216.5Q237 87 237 99V150Z" },
    tone: "light",
    paint: "fill",
  },
];

/** Two teams on a pitch. */
const playFootballPicture: SectionPicture = [
  {
    shape: "path",
    attrs: { d: "M160 0V140M0 38H40V102H0M320 38H280V102H320", strokeWidth: 2 },
    tone: "shade",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 160, cy: 70, r: 24, strokeWidth: 2 },
    tone: "shade",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 22, cy: 70, r: 9 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 28, r: 9 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 70, r: 9 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 112, r: 9 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 112, cy: 45, r: 9 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 112, cy: 95, r: 9 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 144, cy: 70, r: 9 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 298, cy: 70, r: 9 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 28, r: 9 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 70, r: 9 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 112, r: 9 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 208, cy: 45, r: 9 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 208, cy: 95, r: 9 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 176, cy: 70, r: 9 },
    tone: "shade",
    paint: "fill",
  },
];

/** Two pairs on a padel court. */
const playPadelPicture: SectionPicture = [
  {
    shape: "rect",
    attrs: { x: 34, y: 14, width: 252, height: 112, rx: 4, strokeWidth: 2 },
    tone: "shade",
    paint: "stroke",
  },
  {
    shape: "path",
    attrs: { d: "M84 14V126M236 14V126M84 70H236", strokeWidth: 2 },
    tone: "shade",
    paint: "stroke",
  },
  {
    shape: "path",
    attrs: { d: "M160 8V132", strokeWidth: 3.5 },
    tone: "light",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 110, cy: 44, r: 12 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 126, cy: 96, r: 12 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 210, cy: 44, r: 12 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 194, cy: 96, r: 12 },
    tone: "shade",
    paint: "fill",
  },
];

/** A bracket leading to a cup. */
const competitionsPicture: SectionPicture = [
  {
    shape: "path",
    attrs: {
      d: "M10 22H42V50H10M10 90H42V118H10M42 36H76V104H42M76 70H114",
      strokeWidth: 3,
    },
    tone: "shade",
    paint: "stroke",
  },
  {
    shape: "path",
    attrs: {
      d: "M310 22H278V50H310M310 90H278V118H310M278 36H244V104H278M244 70H206",
      strokeWidth: 3,
    },
    tone: "shade",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 160, cy: 70, r: 42 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M142 48H178V60A18 18 0 0 1 142 60Z" },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: {
      d: "M142 52H134V57A9 9 0 0 0 143 66M178 52H186V57A9 9 0 0 1 177 66",
      strokeWidth: 3,
    },
    tone: "shade",
    paint: "stroke",
  },
  {
    shape: "rect",
    attrs: { x: 157, y: 76, width: 6, height: 10 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "rect",
    attrs: { x: 146, y: 86, width: 28, height: 7, rx: 2 },
    tone: "shade",
    paint: "fill",
  },
];

/** A date and a place. */
const requestsPicture: SectionPicture = [
  {
    shape: "rect",
    attrs: { x: 98, y: 22, width: 124, height: 96, rx: 14 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: { d: "M98 36A14 14 0 0 1 112 22H208A14 14 0 0 1 222 36V50H98Z" },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 128, cy: 36, r: 4 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 192, cy: 36, r: 4 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "rect",
    attrs: { x: 112, y: 62, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 132, y: 62, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 152, y: 62, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 172, y: 62, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 192, y: 62, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 112, y: 79, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 132, y: 79, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 152, y: 79, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 172, y: 79, width: 14, height: 11, rx: 3 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "rect",
    attrs: { x: 192, y: 79, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 112, y: 96, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 132, y: 96, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 152, y: 96, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 172, y: 96, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "rect",
    attrs: { x: 192, y: 96, width: 14, height: 11, rx: 3 },
    tone: "disc",
    paint: "fill",
    opacity: 0.35,
  },
  {
    shape: "path",
    attrs: {
      d: "M246 62a20 20 0 0 1 20 20c0 14-20 34-20 34s-20-20-20-34a20 20 0 0 1 20-20Z",
    },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "path",
    attrs: {
      d: "M246 62a20 20 0 0 1 20 20c0 14-20 34-20 34s-20-20-20-34a20 20 0 0 1 20-20Z",
      strokeWidth: 4,
    },
    tone: "disc",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 246, cy: 82, r: 7 },
    tone: "light",
    paint: "fill",
  },
];

/** A season table with your team third. */
const seasonPicture: SectionPicture = [
  {
    shape: "rect",
    attrs: { x: 78, y: 22, width: 196, height: 13, rx: 6.5 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 58, cy: 28.5, r: 6.5 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "rect",
    attrs: { x: 78, y: 43, width: 168, height: 13, rx: 6.5 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 58, cy: 49.5, r: 6.5 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "rect",
    attrs: { x: 78, y: 64, width: 146, height: 13, rx: 6.5 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 58, cy: 70.5, r: 6.5 },
    tone: "shade",
    paint: "fill",
  },
  {
    shape: "rect",
    attrs: { x: 78, y: 85, width: 118, height: 13, rx: 6.5 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 58, cy: 91.5, r: 6.5 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "rect",
    attrs: { x: 78, y: 106, width: 92, height: 13, rx: 6.5 },
    tone: "light",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 58, cy: 112.5, r: 6.5 },
    tone: "light",
    paint: "fill",
  },
];

export const maidanSectionPictures = {
  team: { football: teamFootballPicture, padel: teamPadelPicture },
  play: { football: playFootballPicture, padel: playPadelPicture },
  competitions: { football: competitionsPicture, padel: competitionsPicture },
  requests: { football: requestsPicture, padel: requestsPicture },
  season: { football: seasonPicture, padel: seasonPicture },
} as const satisfies Record<
  MaidanSectionKey,
  Record<MaidanPictureSport, SectionPicture>
>;

/**
 * Game mode pictures. Unlike a section's, these are chrome: black and white,
 * drawn in the scheme's own roles. `hatch` is a seat nobody has taken yet.
 */
export type MaidanModeTone = "line" | "ink" | "wash" | "hatch";

export const maidanModeToneRoles = {
  line: "dimrule",
  ink: "ink",
  wash: "wash",
} as const satisfies Record<Exclude<MaidanModeTone, "hatch">, ColorRole>;

type ModePicture = readonly MaidanPictureElement<MaidanModeTone>[];

/** Two teams facing each other on a pitch. */
const versusPicture: ModePicture = [
  {
    shape: "path",
    attrs: {
      d: "M160 0V140M0 38H40V102H0M320 38H280V102H320",
      strokeWidth: 1.5,
    },
    tone: "line",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 160, cy: 70, r: 24, strokeWidth: 1.5 },
    tone: "line",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 22, cy: 70, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 28, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 70, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 112, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 112, cy: 45, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 112, cy: 95, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 144, cy: 70, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 298, cy: 70, r: 8 },
    tone: "wash",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 298, cy: 70, r: 8, strokeWidth: 2.4 },
    tone: "ink",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 28, r: 8 },
    tone: "wash",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 28, r: 8, strokeWidth: 2.4 },
    tone: "ink",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 70, r: 8 },
    tone: "wash",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 70, r: 8, strokeWidth: 2.4 },
    tone: "ink",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 112, r: 8 },
    tone: "wash",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 112, r: 8, strokeWidth: 2.4 },
    tone: "ink",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 208, cy: 45, r: 8 },
    tone: "wash",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 208, cy: 45, r: 8, strokeWidth: 2.4 },
    tone: "ink",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 208, cy: 95, r: 8 },
    tone: "wash",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 208, cy: 95, r: 8, strokeWidth: 2.4 },
    tone: "ink",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 176, cy: 70, r: 8 },
    tone: "wash",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 176, cy: 70, r: 8, strokeWidth: 2.4 },
    tone: "ink",
    paint: "stroke",
  },
];

/** Single players filling the seats of one game. */
const rushPicture: ModePicture = [
  {
    shape: "path",
    attrs: {
      d: "M160 0V140M0 38H40V102H0M320 38H280V102H320",
      strokeWidth: 1.5,
    },
    tone: "line",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 160, cy: 70, r: 24, strokeWidth: 1.5 },
    tone: "line",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 22, cy: 70, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 28, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 70, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 112, r: 8.5 },
    tone: "hatch",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 67, cy: 112, r: 8.5, strokeWidth: 1.5 },
    tone: "line",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 112, cy: 45, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 112, cy: 95, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 144, cy: 70, r: 8.5 },
    tone: "hatch",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 144, cy: 70, r: 8.5, strokeWidth: 1.5 },
    tone: "line",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 298, cy: 70, r: 8.5 },
    tone: "hatch",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 298, cy: 70, r: 8.5, strokeWidth: 1.5 },
    tone: "line",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 28, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 70, r: 14, strokeWidth: 1.5 },
    tone: "ink",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 70, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 253, cy: 112, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 208, cy: 45, r: 9 },
    tone: "ink",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 208, cy: 95, r: 8.5 },
    tone: "hatch",
    paint: "fill",
  },
  {
    shape: "circle",
    attrs: { cx: 208, cy: 95, r: 8.5, strokeWidth: 1.5 },
    tone: "line",
    paint: "stroke",
  },
  {
    shape: "circle",
    attrs: { cx: 176, cy: 70, r: 9 },
    tone: "ink",
    paint: "fill",
  },
];

export const maidanModePictures = {
  versus: versusPicture,
  rush: rushPicture,
} as const satisfies Record<string, ModePicture>;

/**
 * The square a mode picture is cut to in a list row: the middle of the pitch,
 * with the ground showing above and below it.
 */
export const maidanModeThumbViewBox = {
  x: 55,
  y: -35,
  width: 210,
  height: 210,
} as const;

export type MaidanModeKey = keyof typeof maidanModePictures;
