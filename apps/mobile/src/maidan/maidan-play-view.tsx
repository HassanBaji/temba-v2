import { radii, sizes } from "@repo/design-tokens";
import type { MaidanTarget } from "@repo/domain/maidan";
import type {
  MaidanModeCard,
  MaidanPlayAction,
} from "@repo/domain/maidan-play";
import { ChevronRight } from "lucide-react-native";
import { Fragment } from "react";
import { Pressable, View } from "react-native";

import { Notice } from "../groups/notice";
import type { Slot } from "../home/home-model";
import { useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { Skeleton } from "../primitives/skeleton";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { ModePicture } from "./mode-picture";
import { SectionHead, SectionPage } from "./section-page";
import { TargetButtons } from "./target-buttons";

const BLOCK_GAP = 24;
const BUTTON_HEIGHT = 46;
const MODE_ROW = { paddingVertical: 12, paddingHorizontal: 16, gap: 14 };
const THUMB = 68;
const THUMB_RADIUS = 11;
const TAGLINE_TOP = 1;
const LINE_TOP = 5;
const FOOTNOTE_TOP = 8;
const MODE_ROW_HEIGHT = THUMB + 2 * MODE_ROW.paddingVertical;

export type MaidanPlay = {
  actions: readonly MaidanPlayAction[];
  modes: readonly MaidanModeCard[];
};

export type MaidanPlayViewProps = {
  /** What the section's picture shows, for a screen reader. */
  pictureLabel: string;
  play: Slot<MaidanPlay>;
  refreshing: boolean;
  onRefresh: () => void;
  onBack: () => void;
  onRetry: () => void;
  onOpen: (target: MaidanTarget) => void;
};

/** A Game mode: its picture, what it is and what is open in it. The row opens the mode's page. */
function ModeRow({
  card,
  onOpen,
}: {
  card: MaidanModeCard;
  onOpen: (target: MaidanTarget) => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={card.accessibilityLabel}
      onPress={() => onOpen(card.target)}
      style={({ pressed }) => ({
        ...MODE_ROW,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: pressed ? colors.wash : colors.paper,
      })}
    >
      <View
        style={{
          width: THUMB,
          height: THUMB,
          borderRadius: THUMB_RADIUS,
          borderWidth: hairline,
          borderColor: colors.rule,
          overflow: "hidden",
        }}
      >
        <ModePicture mode={card.mode} height={THUMB} thumb />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text size="lead" weight="semibold" numberOfLines={1}>
          {card.title}
        </Text>
        <Text size="eyebrow" tone="muted" style={{ marginTop: TAGLINE_TOP }}>
          {card.tagline}
        </Text>
        <Text size="eyebrow" tone="muted" style={{ marginTop: LINE_TOP }}>
          {card.line}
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

function Modes({
  modes,
  onOpen,
}: {
  modes: readonly MaidanModeCard[];
  onOpen: (target: MaidanTarget) => void;
}) {
  const m = useMessages();
  return (
    <View>
      <SectionHead title={m.maidan.play.modesTitle} count={modes.length} />
      <Surface padded={false} radius="card" style={{ overflow: "hidden" }}>
        {modes.map((card, index) => (
          <Fragment key={card.mode}>
            {index > 0 ? <Hairline /> : null}
            <ModeRow card={card} onOpen={onOpen} />
          </Fragment>
        ))}
      </Surface>
      <Text size="eyebrow" tone="muted" style={{ marginTop: FOOTNOTE_TOP }}>
        {m.maidan.play.footnote}
      </Text>
    </View>
  );
}

function PlaySkeleton() {
  const m = useMessages();
  return (
    <View
      accessible
      accessibilityLabel={m.maidan.hub.loading}
      accessibilityState={{ busy: true }}
      style={{ gap: BLOCK_GAP }}
    >
      <Skeleton height={BUTTON_HEIGHT} radius={radii.lg} />
      <Skeleton height={2 * MODE_ROW_HEIGHT} radius={radii.card} />
    </View>
  );
}

/**
 * Maidan › Play (design 3b, 7d): the ways in as buttons, then a row per Game
 * mode.
 */
export function MaidanPlayView({
  pictureLabel,
  play,
  refreshing,
  onRefresh,
  onBack,
  onRetry,
  onOpen,
}: MaidanPlayViewProps) {
  const m = useMessages();
  return (
    <SectionPage
      section="play"
      title={m.maidan.play.title}
      lead={m.maidan.play.lead}
      pictureLabel={pictureLabel}
      onBack={onBack}
      refreshing={refreshing}
      onRefresh={onRefresh}
    >
      {play.status === "loading" ? (
        <PlaySkeleton />
      ) : play.status === "error" ? (
        <Notice
          alert
          title={m.maidan.hub.errorTitle}
          description={play.message}
          onRetry={onRetry}
        />
      ) : (
        <>
          <TargetButtons buttons={play.value.actions} even onOpen={onOpen} />
          <Modes modes={play.value.modes} onOpen={onOpen} />
        </>
      )}
    </SectionPage>
  );
}
