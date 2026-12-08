import {
  sportCoinColours,
  sportCoinGeometry,
  sportCoinSizes,
  sportCoinViewBox,
  type SportCoinSize,
} from "@repo/design-tokens/sport-coin";
import type { Sport } from "@repo/domain/sport";
import Svg, { Circle, Path } from "react-native-svg";

import { useTonePalette } from "../primitives/surface-context";

/**
 * The flat coin that says which sport the App is in (ADR-0124). The sport's
 * name always sits beside it, so a screen reader skips the coin.
 */
export function SportCoin({
  sport,
  size = "header",
}: {
  sport: Sport;
  size?: SportCoinSize;
}) {
  const palette = useTonePalette();
  const colours = sportCoinColours[sport];
  const side = sportCoinSizes[size];
  const { shade, disc, arc } = sportCoinGeometry;
  return (
    <Svg
      width={side}
      height={side}
      viewBox={`0 0 ${sportCoinViewBox} ${sportCoinViewBox}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Circle cx={shade.cx} cy={shade.cy} r={shade.r} fill={colours.shade} />
      <Circle cx={disc.cx} cy={disc.cy} r={disc.r} fill={colours.disc} />
      <Path
        d={arc.d}
        fill="none"
        stroke={palette.background}
        strokeWidth={arc.strokeWidth}
        strokeLinecap="round"
      />
    </Svg>
  );
}
