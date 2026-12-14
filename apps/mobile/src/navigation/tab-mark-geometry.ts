import { radii } from "@repo/design-tokens";

import { hairline } from "../primitives/hairline-width";

const BLOCK = 46;
const RING = 3;

// React Navigation's stacked tab item: this much padding, an icon slot this
// high, then the label. The mark stands on the slot's bottom edge, so the label
// keeps the baseline of the other tabs and these two decide the rise.
const ITEM_PADDING = 5;
const ICON_SLOT_HEIGHT = 28;

const outer = BLOCK + RING * 2;

/**
 * The marked tab's block (ADR-0126): an `ink` square inside a ring of the bar's
 * own colour, which cuts it out of the bar's hairline.
 */
export const tabMark = {
  block: BLOCK,
  blockRadius: radii.surface - RING,
  ring: RING,
  outer,
  outerRadius: radii.surface,
  /** How far it stands over the bar's top edge, ring included. */
  rise: outer - (hairline + ITEM_PADDING + ICON_SLOT_HEIGHT),
} as const;
