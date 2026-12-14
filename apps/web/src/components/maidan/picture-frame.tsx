import type { ColorRole } from "@repo/design-tokens";
import {
  maidanModeThumbViewBox,
  maidanPictureViewBox,
  type MaidanPictureElement,
} from "@repo/design-tokens/maidan";
import type { ReactNode } from "react";

import { CoinShape } from "~/components/marks/mark-coin";
import { cn } from "~/lib/utils";

/**
 * The variable the theme sets, per scheme, for each Color role a Maidan
 * picture reads. Not the `--color-*` aliases: those resolve once at the root,
 * so a picture inside a `.dark` or `.light` scope would keep the page's scheme.
 */
export const roleVariable = {
  ink: "var(--primary)",
  paper: "var(--card)",
  wash: "var(--muted)",
  dimrule: "var(--on-ink-border)",
  onControl: "var(--on-control)",
} as const satisfies Partial<Record<ColorRole, string>>;

const VIEW_BOX = `0 0 ${maidanPictureViewBox.width} ${maidanPictureViewBox.height}`;

/** The square a mode picture is cut to in a list row. */
export const MODE_THUMB_VIEW_BOX = `${maidanModeThumbViewBox.x} ${maidanModeThumbViewBox.y} ${maidanModeThumbViewBox.width} ${maidanModeThumbViewBox.height}`;

/**
 * The frame of a Maidan picture. The drawing covers the box it is given and is
 * cropped around its centre. It is decorative unless `label` names it.
 */
export function PictureFrame({
  slot,
  ground,
  viewBox = VIEW_BOX,
  label,
  className,
  children,
}: {
  slot: string;
  ground: string;
  viewBox?: string;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      data-slot={slot}
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid slice"
      className={cn("block w-full", className)}
      style={{ backgroundColor: ground }}
      {...(label
        ? { role: "img", "aria-label": label }
        : { "aria-hidden": true })}
    >
      {children}
    </svg>
  );
}

export function PictureShape({
  element,
  colour,
}: {
  element: MaidanPictureElement<string>;
  colour: string;
}) {
  const shape = <CoinShape element={element} colour={colour} />;
  return element.opacity === undefined ? (
    shape
  ) : (
    <g opacity={element.opacity}>{shape}</g>
  );
}
