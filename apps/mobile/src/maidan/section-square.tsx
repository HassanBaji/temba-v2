import {
  maidanSectionColours,
  type MaidanSectionKey,
} from "@repo/design-tokens/maidan";
import { View } from "react-native";

import { sectionSquareRadius } from "./maidan-picture-model";

const DEFAULT_SIZE = 10;

export type SectionSquareProps = {
  section: MaidanSectionKey;
  size?: number;
};

/**
 * The small square that stands for a Maidan section beside one of its actions
 * (ADR-0126). Decorative: the action's title names it.
 */
export function SectionSquare({
  section,
  size = DEFAULT_SIZE,
}: SectionSquareProps) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: sectionSquareRadius(size),
        backgroundColor: maidanSectionColours[section].disc,
      }}
    />
  );
}
