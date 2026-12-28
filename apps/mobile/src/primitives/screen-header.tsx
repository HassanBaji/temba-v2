import { radii, sizes } from "@repo/design-tokens";
import { useRouter, type Href } from "expo-router";
import { ChevronLeft, X } from "lucide-react-native";
import type { ComponentType } from "react";
import { Pressable, View, type ColorValue } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { useColors } from "../theme/theme-provider";
import { backTarget } from "./back-target";
import { hairline } from "./hairline-width";
import { useSurfaceTone } from "./surface-context";
import { Text } from "./text";

const NAV_BUTTON = 40;
const NAV_HIT_SLOP = (sizes.touchTarget - NAV_BUTTON) / 2;
const TITLE_GAP = 20;
const ACTION_GAP = 8;
const EYEBROW_GAP = 2;
const BAR_LEADING_GAP = 8;

type HeaderNav =
  | { nav?: undefined; fallback?: undefined; onNav?: undefined }
  | { nav: "back" | "close"; fallback: Href; onNav?: () => void };

export type ScreenHeaderProps = HeaderNav & {
  /** A short name centred in the nav row, above a `title` that names the subject. */
  barTitle?: string;
  /** A mark ahead of the `barTitle`, like the sport coin on a Game. */
  barLeading?: React.ReactNode;
  /** A quiet line above the `title` of a tab's own screen, like its sport. */
  eyebrow?: React.ReactNode;
  title?: string;
  /** A quiet word at the end of the title's own line, like a count. */
  titleEnd?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
};

export function ScreenHeader({
  barTitle,
  barLeading,
  eyebrow,
  title,
  titleEnd,
  nav,
  fallback,
  onNav,
  actions,
  children,
}: ScreenHeaderProps) {
  const heading = title ? (
    <Text
      size="h1"
      weight="bold"
      accessibilityRole="header"
      numberOfLines={2}
      style={{ flexShrink: 1 }}
    >
      {title}
    </Text>
  ) : null;
  const actionRow = actions ? (
    <View
      style={{ flexDirection: "row", alignItems: "center", gap: ACTION_GAP }}
    >
      {actions}
    </View>
  ) : null;

  if (!nav) {
    return (
      <View style={{ gap: TITLE_GAP }}>
        <View
          style={{
            minHeight: sizes.touchTarget,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          {eyebrow ? (
            <View style={{ flexShrink: 1, gap: EYEBROW_GAP }}>
              {eyebrow}
              {heading}
            </View>
          ) : (
            heading
          )}
          {actionRow}
        </View>
        {children}
      </View>
    );
  }

  return (
    <View style={{ gap: TITLE_GAP }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <NavButton nav={nav} fallback={fallback} onNav={onNav} />
        {barTitle ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: NAV_BUTTON + ACTION_GAP,
              right: NAV_BUTTON + ACTION_GAP,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: BAR_LEADING_GAP,
            }}
          >
            {barLeading}
            <Text weight="semibold" numberOfLines={1} style={{ flexShrink: 1 }}>
              {barTitle}
            </Text>
          </View>
        ) : null}
        {actionRow}
      </View>
      {titleEnd ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          {heading}
          {titleEnd}
        </View>
      ) : (
        heading
      )}
      {children}
    </View>
  );
}

function BackChevron(props: { size: number; color: ColorValue }) {
  return <ChevronLeft {...props} style={mirrorInRtl} />;
}

/** Leaves the screen the way its back button would. */
export function useLeaveScreen(fallback: Href) {
  const router = useRouter();
  return () => {
    const target = backTarget(router.canGoBack(), fallback);
    if (target.kind === "back") {
      router.back();
    } else {
      router.replace(target.href);
    }
  };
}

function NavButton({
  nav,
  fallback,
  onNav,
}: {
  nav: "back" | "close";
  fallback: Href;
  onNav?: () => void;
}) {
  const m = useMessages();
  const leave = useLeaveScreen(fallback);

  return (
    <HeaderIconButton
      framed
      icon={nav === "back" ? BackChevron : X}
      accessibilityLabel={nav === "back" ? m.common.back : m.common.close}
      onPress={onNav ?? leave}
    />
  );
}

/** A plain word in the header's action row, like "Done". */
export function HeaderTextButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const colors = useColors();
  const onInk = useSurfaceTone() === "ink";

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: sizes.touchTarget,
        minWidth: NAV_BUTTON,
        paddingHorizontal: 4,
        alignItems: "flex-end",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text
        weight="semibold"
        style={{ color: onInk ? colors.onFocus : colors.ink }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function HeaderIconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  framed = false,
}: {
  icon: ComponentType<{ size: number; color: ColorValue }>;
  accessibilityLabel: string;
  onPress: () => void;
  framed?: boolean;
}) {
  const colors = useColors();
  const onInk = useSurfaceTone() === "ink";

  if (framed) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        hitSlop={NAV_HIT_SLOP}
        onPress={onPress}
        style={({ pressed }) => ({
          width: NAV_BUTTON,
          height: NAV_BUTTON,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radii.md,
          borderWidth: hairline,
          borderColor: onInk ? colors.raised : colors.rule,
          backgroundColor: onInk ? colors.raised : colors.paper,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon
          size={sizes.iconAction}
          color={onInk ? colors.onFocus : colors.ink}
        />
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({
        width: sizes.touchTarget,
        height: sizes.touchTarget,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon size={sizes.iconAction} color={colors.ink} />
    </Pressable>
  );
}
