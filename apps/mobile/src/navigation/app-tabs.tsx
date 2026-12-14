import { sizes } from "@repo/design-tokens";
import { Tabs, useSegments } from "expo-router";
import type { BottomTabScreenProps } from "expo-router/js-tabs";
import {
  CommonActions,
  type ParamListBase,
} from "expo-router/react-navigation";
import {
  CalendarCheck,
  CircleUser,
  House,
  Swords,
  Users,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMessages } from "../i18n/locale-provider";
import { hairline } from "../primitives/hairline-width";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { FieldIcon } from "./field-icon";
import {
  MARKED_TAB,
  stackMissingRoot,
  tabBarHidden,
  type TabSlot,
  visibleTabs,
} from "./tab-list";
import { TabMark, type TabIcon } from "./tab-mark";

const ICONS: Record<TabSlot, TabIcon> = {
  home: House,
  games: FieldIcon,
  maidan: Swords,
  book: CalendarCheck,
  groups: Users,
  profile: CircleUser,
};

const ROUTES: Record<TabSlot, string> = {
  home: "(home)",
  games: "games",
  maidan: "maidan",
  book: "book",
  groups: "groups",
  profile: "profile",
};

export function AppTabs() {
  const insets = useSafeAreaInsets();
  const colors = useColors();
  const segments = useSegments();
  const m = useMessages();
  const tabs = visibleTabs(m);
  const shown = new Set(tabs.map((tab) => tab.slot));

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        // The marked tab's block stands on its label, so the label stays under
        // the icon on wide screens too, where it would move beside it.
        tabBarLabelPosition: "below-icon",
        tabBarStyle: tabBarHidden(segments)
          ? { display: "none" }
          : {
              backgroundColor: colors.paper,
              borderTopWidth: hairline,
              borderTopColor: colors.rule,
              height: sizes.bottomTabs + insets.bottom,
              paddingBottom: insets.bottom,
              // The marked tab's block stands over the bar's top edge.
              overflow: "visible",
            },
      }}
    >
      {(Object.keys(ROUTES) as TabSlot[]).map((slot) => {
        const entry = tabs.find((tab) => tab.slot === slot);
        const Icon = ICONS[slot];
        return (
          <Tabs.Screen
            key={slot}
            name={ROUTES[slot]}
            listeners={({
              navigation,
              route,
            }: BottomTabScreenProps<ParamListBase>) => ({
              tabPress: (event) => {
                if (!navigation.isFocused()) {
                  return;
                }
                const stack = navigation
                  .getState()
                  .routes.find((tab) => tab.key === route.key)?.state;
                if (!stackMissingRoot(stack)) {
                  return;
                }
                event.preventDefault();
                navigation.dispatch({
                  ...CommonActions.reset({
                    index: 0,
                    routes: [{ name: "index" }],
                  }),
                  target: stack.key,
                });
              },
            })}
            options={{
              title: entry?.title,
              href: shown.has(slot) ? undefined : null,
              tabBarLabel: ({ focused }) => (
                <Text
                  size="eyebrow"
                  weight={focused ? "semibold" : "medium"}
                  tone={focused ? "default" : "muted"}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {entry?.title}
                </Text>
              ),
              tabBarIcon: ({ color, focused }) =>
                slot === MARKED_TAB ? (
                  <TabMark icon={Icon} />
                ) : (
                  <Icon
                    size={sizes.iconTab}
                    color={color}
                    strokeWidth={focused ? 2.5 : 2}
                  />
                ),
            }}
          />
        );
      })}
    </Tabs>
  );
}
