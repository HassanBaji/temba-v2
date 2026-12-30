import { hatch } from "@repo/design-tokens";
import {
  maidanModePictures,
  type MaidanModeKey,
} from "@repo/design-tokens/maidan";
import { useId } from "react";
import { Defs, Pattern, Rect } from "react-native-svg";

import { hatchPatternId } from "../primitives/hatch-pattern-id";
import { useColorSchemeName } from "../theme/theme-provider";
import { PictureBand, PictureShape } from "./maidan-picture";
import { MODE_THUMB_VIEW_BOX, modeTones } from "./maidan-picture-model";

export type ModePictureProps = {
  mode: MaidanModeKey;
  height: number;
  /** The square cut of a list row, in a parent as wide as `height`. */
  thumb?: boolean;
  /** Leave out where a title beside the picture names the mode. */
  accessibilityLabel?: string;
};

/**
 * A Game mode's picture (ADR-0126): black and white, on a `wash` ground. A seat
 * nobody has taken is hatched with the `Hatch` primitive's own pattern.
 */
export function ModePicture({
  mode,
  height,
  thumb = false,
  accessibilityLabel,
}: ModePictureProps) {
  const patternId = hatchPatternId(useId());
  const tones = modeTones(useColorSchemeName(), `url(#${patternId})`);

  return (
    <PictureBand
      ground={tones.ground}
      height={height}
      viewBox={thumb ? MODE_THUMB_VIEW_BOX : undefined}
      accessibilityLabel={accessibilityLabel}
    >
      <Defs>
        <Pattern
          id={patternId}
          patternUnits="userSpaceOnUse"
          width={hatch.period}
          height={hatch.period}
          patternTransform={`rotate(${hatch.angle})`}
        >
          <Rect
            x={0}
            y={0}
            width={hatch.stroke}
            height={hatch.period}
            fill={tones.hatchStroke}
          />
        </Pattern>
      </Defs>
      {maidanModePictures[mode].map((element, index) => (
        <PictureShape
          key={index}
          element={element}
          colour={tones.colours[element.tone]}
        />
      ))}
    </PictureBand>
  );
}
