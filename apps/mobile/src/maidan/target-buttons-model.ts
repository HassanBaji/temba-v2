import type { ViewStyle } from "react-native";

const GAP = 8;

const LEADING: ViewStyle = { flex: 1, minWidth: 0 };

/**
 * How the buttons under a section page's lead share their row (design 3a,
 * 3b). A lone button takes it. Of two, the first takes what the second
 * leaves; `even` holds the second to half the row at least, so the two are
 * halves unless its label needs more. No label is ever cut short for the split.
 */
export function targetButtonFrame(
  index: number,
  count: number,
  even: boolean,
): ViewStyle {
  if (count === 1) {
    return LEADING;
  }
  if (index === 0) {
    return { ...LEADING, paddingEnd: GAP / 2 };
  }
  // The gap is padding, not `gap`, so that "50%" is exactly half the row.
  return {
    flexShrink: 0,
    paddingStart: GAP / 2,
    ...(even ? { minWidth: "50%" } : {}),
  };
}
