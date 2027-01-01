import { displayLabelFromStoredBand } from "@repo/domain/level-bands";
import { bandFromLevel, formatLevel, levelFromMu } from "@repo/domain/level";
import { ovrFromMu, formatOvr } from "@repo/domain/football-ovr";
import type { Sport } from "@repo/domain/sport";

/** A Temba Level the way its sport shows it: OVR on football, Level and band on padel. */
export function ratingText(sport: Sport, mu: number) {
  return sport === "football"
    ? formatOvr(ovrFromMu(mu))
    : `${formatLevel(levelFromMu(mu))} ${displayLabelFromStoredBand(bandFromLevel(levelFromMu(mu)))}`;
}

/** The number a chart plots, on the sport's own scale. */
export function ratingNumber(sport: Sport, mu: number) {
  return sport === "football" ? ovrFromMu(mu) : levelFromMu(mu);
}
