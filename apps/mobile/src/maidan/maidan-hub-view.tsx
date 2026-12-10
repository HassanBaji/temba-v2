import { radii, sizes, spacing, typeScale } from "@repo/design-tokens";
import type {
  MaidanHubAction,
  MaidanHubSection,
  MaidanHubView as MaidanHubViewModel,
  MaidanNeedsYou,
  MaidanTarget,
} from "@repo/domain/maidan";
import type { Sport } from "@repo/domain/sport";
import { ChevronRight, Plus } from "lucide-react-native";
import { Fragment } from "react";
import { Pressable, View } from "react-native";

import { Notice } from "../groups/notice";
import type { Slot } from "../home/home-model";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { tabMark } from "../navigation/tab-mark-geometry";
import { Button } from "../primitives/button";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { Sheet } from "../primitives/sheet";
import { Skeleton } from "../primitives/skeleton";
import { Text } from "../primitives/text";
import { SportEyebrow } from "../sport-context/sport-eyebrow";
import { useColors } from "../theme/theme-provider";
import { sectionRows } from "./maidan-hub-model";
import { MaidanPicture } from "./maidan-picture";
import { SectionHead } from "./section-page";
import { SectionSquare } from "./section-square";

const TITLE_TOP = 2;
const TITLE_GAP = 10;
const BODY_TOP = 20;
const BODY_GAP = 24;
const NEEDS_YOU = { paddingVertical: 13, paddingHorizontal: 14, gap: 12 };
const ANSWER = { height: 36, paddingHorizontal: 14 };
const GRID_GAP = 10;
const PICTURE_HEIGHT = 104;
const CARD_TEXT = { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 13 };
const LINE_ONE_TOP = 3;
const LINE_TWO_TOP = 1;
const CARD_HEIGHT =
  hairline * 3 +
  PICTURE_HEIGHT +
  CARD_TEXT.paddingTop +
  typeScale.lead.lineHeight +
  LINE_ONE_TOP +
  typeScale.meta.lineHeight +
  LINE_TWO_TOP +
  typeScale.eyebrow.lineHeight +
  CARD_TEXT.paddingBottom;
const FOOTER_TOP = 10;
// The marked Maidan tab stands this far over the bar's top edge; the button
// clears it by 8.
const FOOTER_BOTTOM = tabMark.rise + 8;
const ACTION_ROW = { paddingVertical: 13, paddingHorizontal: 16, gap: 12 };

export type MaidanHubViewProps = {
  hub: Slot<MaidanHubViewModel>;
  /** The Sport context: the hub is this sport's. */
  sport: Sport;
  onOpen: (target: MaidanTarget) => void;
  onRetry: () => void;
};

/** Maidan, with its name in Arabic beside it for a reader of English. */
function HubHeader() {
  const m = useMessages();
  const locale = useLocale();
  return (
    <View>
      <SportEyebrow />
      <View
        style={{
          flexDirection: "row",
          alignItems: "baseline",
          gap: TITLE_GAP,
          marginTop: TITLE_TOP,
        }}
      >
        <Text
          size="h1"
          width="expanded"
          weight="bold"
          accessibilityRole="header"
        >
          {m.maidan.title}
        </Text>
        {locale === "ar" ? null : (
          <Text size="title" tone="muted" accessibilityLanguage="ar">
            {m.maidan.titleArabic}
          </Text>
        )}
      </View>
    </View>
  );
}

/**
 * The one thing waiting on the viewer. The whole row opens it; "Answer" is
 * drawn as the design's outline button and read as the row's hint.
 */
function NeedsYouRow({
  needsYou,
  onOpen,
}: {
  needsYou: MaidanNeedsYou;
  onOpen: (target: MaidanTarget) => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={needsYou.accessibilityLabel}
      accessibilityHint={needsYou.actionLabel}
      onPress={() => onOpen(needsYou.target)}
      style={({ pressed }) => ({
        ...NEEDS_YOU,
        flexDirection: "row",
        alignItems: "center",
        borderRadius: radii.card,
        borderWidth: hairline,
        borderColor: colors.rule,
        backgroundColor: pressed ? colors.wash : colors.paper,
      })}
    >
      <SectionSquare section="requests" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text weight="semibold">{needsYou.title}</Text>
        <Text size="eyebrow" tone="muted">
          {needsYou.line}
        </Text>
      </View>
      <View
        style={{
          ...ANSWER,
          justifyContent: "center",
          borderRadius: radii.md,
          borderWidth: hairline,
          borderColor: colors.rule,
          backgroundColor: colors.paper,
        }}
      >
        <Text size="meta" weight="semibold">
          {needsYou.actionLabel}
        </Text>
      </View>
    </Pressable>
  );
}

/** A section: its picture over its name and its two lines. One button. */
function SectionCard({
  section,
  sport,
  onOpen,
}: {
  section: MaidanHubSection;
  sport: Sport;
  onOpen: (target: MaidanTarget) => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={section.accessibilityLabel}
      onPress={() => onOpen(section.target)}
      style={({ pressed }) => ({
        flex: 1,
        minWidth: 0,
        borderRadius: radii.card,
        borderWidth: hairline,
        borderColor: colors.rule,
        backgroundColor: colors.paper,
        overflow: "hidden",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View
        style={{
          borderBottomWidth: hairline,
          borderBottomColor: colors.rule,
        }}
      >
        <MaidanPicture
          section={section.key}
          sport={sport}
          height={PICTURE_HEIGHT}
        />
      </View>
      <View style={CARD_TEXT}>
        <Text size="lead" weight="semibold" numberOfLines={1}>
          {section.title}
        </Text>
        <Text size="meta" numberOfLines={2} style={{ marginTop: LINE_ONE_TOP }}>
          {section.lines[0]}
        </Text>
        <Text size="eyebrow" tone="muted" style={{ marginTop: LINE_TWO_TOP }}>
          {section.lines[1]}
        </Text>
      </View>
    </Pressable>
  );
}

function Sections({
  sections,
  sport,
  onOpen,
}: {
  sections: readonly MaidanHubSection[];
  sport: Sport;
  onOpen: (target: MaidanTarget) => void;
}) {
  const m = useMessages();
  return (
    <View>
      <SectionHead
        title={m.maidan.hub.sectionsTitle}
        count={m.maidan.hub.sectionsHint}
      />
      <View style={{ gap: GRID_GAP }}>
        {sectionRows(sections).map((row, index) => (
          <View key={index} style={{ flexDirection: "row", gap: GRID_GAP }}>
            {row.map((section) => (
              <SectionCard
                key={section.key}
                section={section}
                sport={sport}
                onOpen={onOpen}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function HubSkeleton() {
  const m = useMessages();
  return (
    <View
      accessible
      accessibilityLabel={m.maidan.hub.loading}
      accessibilityState={{ busy: true }}
      style={{ flexDirection: "row", gap: GRID_GAP }}
    >
      {[0, 1].map((key) => (
        <View key={key} style={{ flex: 1 }}>
          <Skeleton height={CARD_HEIGHT} radius={radii.card} />
        </View>
      ))}
    </View>
  );
}

/**
 * The Maidan hub (design 1a, 2b): the one row that needs the viewer, then the
 * sections as cards. Its actions wait behind `HubActionsFooter`, which the
 * screen pins under the scroll view.
 */
export function MaidanHubView({
  hub,
  sport,
  onOpen,
  onRetry,
}: MaidanHubViewProps) {
  const m = useMessages();
  return (
    <View>
      <HubHeader />
      <View style={{ marginTop: BODY_TOP, gap: BODY_GAP }}>
        {hub.status === "loading" ? (
          <HubSkeleton />
        ) : hub.status === "error" ? (
          <Notice
            alert
            title={m.maidan.hub.errorTitle}
            description={hub.message}
            onRetry={onRetry}
          />
        ) : (
          <>
            {hub.value.needsYou ? (
              <NeedsYouRow needsYou={hub.value.needsYou} onOpen={onOpen} />
            ) : null}
            <Sections
              sections={hub.value.sections}
              sport={sport}
              onOpen={onOpen}
            />
          </>
        )}
      </View>
    </View>
  );
}

/** The Actions button, always in reach above the tab bar. */
export function HubActionsFooter({ onPress }: { onPress: () => void }) {
  const m = useMessages();
  const colors = useColors();
  return (
    <View
      style={{
        paddingTop: FOOTER_TOP,
        paddingHorizontal: spacing.surface,
        paddingBottom: FOOTER_BOTTOM,
        borderTopWidth: hairline,
        borderTopColor: colors.rule,
        backgroundColor: colors.paper,
      }}
    >
      <Button
        label={m.maidan.hub.actionsTitle}
        size="lg"
        icon={<Plus size={sizes.iconRow} color={colors.onControl} />}
        onPress={onPress}
      />
    </View>
  );
}

function ActionRow({
  action,
  onPress,
}: {
  action: MaidanHubAction;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={action.accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({
        ...ACTION_ROW,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: pressed ? colors.wash : undefined,
      })}
    >
      <SectionSquare section={action.section} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text weight="semibold">{action.title}</Text>
        <Text size="eyebrow" tone="muted">
          {action.line}
        </Text>
      </View>
      <ChevronRight
        size={sizes.iconRow}
        color={colors.muted}
        style={mirrorInRtl}
      />
    </Pressable>
  );
}

/**
 * "What do you want to do?": the actions that fit the viewer, one row each.
 * The list is framed, not filled: it stands on the sheet's own ground.
 */
export function HubActionsSheet({
  visible,
  actions,
  onClose,
  onPick,
}: {
  visible: boolean;
  actions: readonly MaidanHubAction[];
  onClose: () => void;
  onPick: (action: MaidanHubAction) => void;
}) {
  const m = useMessages();
  const colors = useColors();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={m.maidan.hub.sheetTitle}
      closeButton
    >
      <View
        style={{
          borderRadius: radii.card,
          borderWidth: hairline,
          borderColor: colors.rule,
          overflow: "hidden",
        }}
      >
        {actions.map((action, index) => (
          <Fragment key={action.key}>
            {index > 0 ? <Hairline /> : null}
            <ActionRow action={action} onPress={() => onPick(action)} />
          </Fragment>
        ))}
      </View>
    </Sheet>
  );
}
