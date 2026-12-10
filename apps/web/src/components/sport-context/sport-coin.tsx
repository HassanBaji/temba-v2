import {
  sportCoinColours,
  sportCoinGeometry,
  sportCoinSizes,
  sportCoinViewBox,
  type SportCoinSize,
} from "@repo/design-tokens/sport-coin";
import type { Sport } from "@repo/domain/sport";

/** The flat coin that says which sport the App is in (ADR-0124). */
export function SportCoin({
  sport,
  label,
  size = "header",
}: {
  sport: Sport;
  label: string;
  size?: SportCoinSize;
}) {
  const colours = sportCoinColours[sport];
  const side = sportCoinSizes[size];
  const { shade, disc, arc } = sportCoinGeometry;
  return (
    <svg
      role="img"
      aria-label={label}
      width={side}
      height={side}
      viewBox={`0 0 ${sportCoinViewBox} ${sportCoinViewBox}`}
      className="block shrink-0"
    >
      <circle cx={shade.cx} cy={shade.cy} r={shade.r} fill={colours.shade} />
      <circle cx={disc.cx} cy={disc.cy} r={disc.r} fill={colours.disc} />
      <path
        d={arc.d}
        fill="none"
        strokeWidth={arc.strokeWidth}
        strokeLinecap="round"
        className="stroke-background"
      />
    </svg>
  );
}
