import type { MaidanTarget } from "@repo/domain/maidan";
import { View } from "react-native";

import { RequestButton } from "../challenge-requests/request-button";
import { targetButtonFrame } from "./target-buttons-model";

export type TargetButton = {
  key: string;
  label: string;
  target: MaidanTarget;
  solid: boolean;
};

/**
 * The one or two buttons under a section page's lead (design 3a, 3b): solid
 * for the first thing to do, outline for the other. `even` sets the two as
 * halves of the row.
 */
export function TargetButtons({
  buttons,
  even = false,
  onOpen,
}: {
  buttons: readonly TargetButton[];
  even?: boolean;
  onOpen: (target: MaidanTarget) => void;
}) {
  return (
    <View style={{ flexDirection: "row" }}>
      {buttons.map((button, index) => (
        <View
          key={button.key}
          style={targetButtonFrame(index, buttons.length, even)}
        >
          <RequestButton
            size="page"
            variant={button.solid ? "solid" : "outline"}
            label={button.label}
            onPress={() => onOpen(button.target)}
          />
        </View>
      ))}
    </View>
  );
}
