import { hatch } from "@repo/design-tokens";
import {
  maidanModePictures,
  maidanModeToneRoles,
  type MaidanModeKey,
} from "@repo/design-tokens/maidan";
import { Fragment, useId } from "react";

import {
  MODE_THUMB_VIEW_BOX,
  PictureFrame,
  PictureShape,
  roleVariable,
} from "./picture-frame";

/**
 * The pattern is in the picture's units and shrinks with it. The stripe is
 * half as wide again as the token, as on the Level gauge, so a small card
 * still shows it.
 */
const HATCH_STRIPE = hatch.stroke * 1.5;

/**
 * A Game mode's picture (ADR-0126). Black and white: every tone is a Color
 * role, so it follows the scheme, and a seat nobody has taken is hatched.
 */
export function ModePicture({
  mode,
  thumb = false,
  className,
  label,
}: {
  mode: MaidanModeKey;
  /** The square cut of a list row: give it a square box. */
  thumb?: boolean;
  className?: string;
  /** Leave out beside a title that names the mode: the picture is then decorative. */
  label?: string;
}) {
  const hatchId = `mode-hatch-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const elements = maidanModePictures[mode];

  return (
    <PictureFrame
      slot="mode-picture"
      ground={roleVariable[maidanModeToneRoles.wash]}
      viewBox={thumb ? MODE_THUMB_VIEW_BOX : undefined}
      label={label}
      className={className}
    >
      {elements.some((element) => element.tone === "hatch") ? (
        <defs>
          <pattern
            id={hatchId}
            patternUnits="userSpaceOnUse"
            width={hatch.period}
            height={hatch.period}
            patternTransform={`rotate(${hatch.angle})`}
          >
            <rect
              width={HATCH_STRIPE}
              height={hatch.period}
              fill="var(--hatch-stroke-paper)"
            />
          </pattern>
        </defs>
      ) : null}
      {elements.map((element, index) =>
        element.tone === "hatch" ? (
          // An empty seat is paper under its hatch, as `Hatch` is on a card.
          <Fragment key={index}>
            <PictureShape element={element} colour={roleVariable.paper} />
            <PictureShape element={element} colour={`url(#${hatchId})`} />
          </Fragment>
        ) : (
          <PictureShape
            key={index}
            element={element}
            colour={roleVariable[maidanModeToneRoles[element.tone]]}
          />
        ),
      )}
    </PictureFrame>
  );
}
