/**
 * The sport coin (ADR-0124): a flat coin that says which sport the App is in,
 * in the Home header and on a Game's top bar. Like a Mark coin it is data, not
 * chrome: its two colours never leave it, and they are the green and the gold
 * of the Mark coins. The arc is drawn in the surface's own colour, so it reads
 * as a cut in both schemes. A 100 by 100 viewBox.
 */

export const sportCoinViewBox = 100;

export const sportCoinGeometry = {
  shade: { cx: 50, cy: 50, r: 46 },
  disc: { cx: 50, cy: 50, r: 40 },
  arc: { d: "M12,50 C23,22 77,22 88,50", strokeWidth: 7 },
} as const;

export const sportCoinColours = {
  football: { disc: "#34d17a", shade: "#178f4d" },
  padel: { disc: "#ffc233", shade: "#c98f0a" },
} as const;

export type SportCoinSport = keyof typeof sportCoinColours;

export const sportCoinSizes = { header: 44, bar: 22 } as const;

export type SportCoinSize = keyof typeof sportCoinSizes;
