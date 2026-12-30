import { radii, sizes } from "@repo/design-tokens";
import { ArrowLeft, type LucideProps } from "lucide-react-native";
import { Pressable, View } from "react-native";

import { gridRows } from "../create-game/grid-rows";
import { useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { hairline } from "../primitives/hairline-width";
import { InitialsTile } from "../primitives/initials-tile";
import { SurfaceToneContext } from "../primitives/surface-context";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";

const SECTION_HEADING_GAP = 12;
const CHIP_GAP = 6;
const DISABLED_OPACITY = 0.4;

function BackArrow(props: LucideProps) {
  return <ArrowLeft {...props} style={mirrorInRtl} />;
}

/** Back arrow and the step's title on one line. */
export function RequestFormHeader({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  const m = useMessages();
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={m.common.back}
        onPress={onBack}
        style={({ pressed }) => ({
          width: sizes.touchTarget,
          height: sizes.touchTarget,
          marginStart: -12,
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <BackArrow size={sizes.iconAction} color={colors.ink} />
      </Pressable>
      <Text
        size="h2"
        weight="bold"
        accessibilityRole="header"
        numberOfLines={1}
        style={{ flexShrink: 1 }}
      >
        {title}
      </Text>
    </View>
  );
}

/** A form section: expanded heading, a muted note at its end, then the controls. */
export function RequestFormSection({
  title,
  hint,
  error,
  children,
}: {
  title: string;
  hint?: string | null;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: SECTION_HEADING_GAP }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <Text
          size="title"
          weight="bold"
          width="expanded"
          accessibilityRole="header"
        >
          {title}
        </Text>
        {hint ? (
          <Text
            size="eyebrow"
            tone="muted"
            numberOfLines={1}
            style={{ flexShrink: 1 }}
          >
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
      {error ? (
        <Text size="meta" weight="medium" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** The 44px boxes every choice here uses: 13px semibold, ink when picked. */
export function RequestFormChip({
  label,
  selected,
  multiple = false,
  disabled = false,
  ltr = false,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  selected: boolean;
  multiple?: boolean;
  disabled?: boolean;
  ltr?: boolean;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <SurfaceToneContext.Provider value={selected ? "ink" : "paper"}>
      <Pressable
        accessibilityRole={multiple ? "checkbox" : "radio"}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ checked: selected, disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => ({
          height: sizes.touchTarget,
          paddingHorizontal: 8,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radii.md,
          borderWidth: hairline,
          borderColor: selected ? colors.ink : colors.rule,
          backgroundColor: selected
            ? colors.control
            : pressed
              ? colors.wash
              : colors.paper,
          opacity: disabled ? DISABLED_OPACITY : 1,
        })}
      >
        <Text
          size="meta"
          weight="semibold"
          numberOfLines={1}
          ltr={ltr}
          style={{ color: selected ? colors.onControl : colors.ink }}
        >
          {label}
        </Text>
      </Pressable>
    </SurfaceToneContext.Provider>
  );
}

/** Equal columns with the design's 6px gutters. */
export function RequestFormGrid({
  label,
  columns,
  multiple = false,
  children,
}: {
  label: string;
  columns: number;
  multiple?: boolean;
  children: React.ReactElement[];
}) {
  return (
    <View
      accessibilityRole={multiple ? undefined : "radiogroup"}
      accessibilityLabel={label}
      style={{ gap: CHIP_GAP }}
    >
      {gridRows(children, columns).map((row, rowIndex) => (
        <View key={rowIndex} style={{ flexDirection: "row", gap: CHIP_GAP }}>
          {row.map((cell, cellIndex) => (
            <View
              key={cell?.key ?? `empty-${cellIndex}`}
              style={{ flex: 1, minWidth: 0 }}
            >
              {cell}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * A Team to ask as: initials tile, name, sport and Roster, then its open
 * requests; ink when picked. A Team that holds the cap cannot be picked, and
 * its line says why.
 */
export function RequestFormTeamCard({
  title,
  detail,
  line,
  accessibilityLabel,
  selected,
  disabled,
  onPress,
}: {
  title: string;
  detail: string;
  line: string | null;
  accessibilityLabel: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const quiet = selected ? colors.onControlMuted : colors.muted;
  return (
    <SurfaceToneContext.Provider value={selected ? "ink" : "paper"}>
      <Pressable
        accessibilityRole="radio"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked: selected, disabled }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: 64,
          paddingVertical: 12,
          paddingHorizontal: 14,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          borderRadius: radii.lg,
          borderWidth: hairline,
          borderColor: selected ? colors.ink : colors.rule,
          backgroundColor: selected
            ? colors.control
            : pressed
              ? colors.wash
              : colors.paper,
        })}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ opacity: disabled ? DISABLED_OPACITY : 1 }}
        >
          <InitialsTile
            name={title}
            size="md"
            tone={selected ? "inverse" : "control"}
          />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text
            weight="semibold"
            numberOfLines={2}
            style={{
              color: selected ? colors.onControl : colors.ink,
              opacity: disabled ? DISABLED_OPACITY : 1,
            }}
          >
            {title}
          </Text>
          <Text
            size="eyebrow"
            style={{ color: quiet, opacity: disabled ? DISABLED_OPACITY : 1 }}
          >
            {detail}
          </Text>
          {line ? (
            <Text size="eyebrow" style={{ color: quiet }}>
              {line}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </SurfaceToneContext.Provider>
  );
}
