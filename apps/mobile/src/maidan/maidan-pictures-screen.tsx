import {
  maidanModePictures,
  maidanSectionPictures,
  type MaidanModeKey,
  type MaidanPictureSport,
  type MaidanSectionKey,
} from "@repo/design-tokens/maidan";
import { sportLabel } from "@repo/domain/sport";
import { View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { Screen } from "../primitives/screen";
import { ScreenHeader } from "../primitives/screen-header";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { MaidanPicture } from "./maidan-picture";
import { ModePicture } from "./mode-picture";
import { SectionSquare } from "./section-square";

const SECTIONS = Object.keys(maidanSectionPictures) as MaidanSectionKey[];
const SPORTS: MaidanPictureSport[] = ["football", "padel"];
const MODES = Object.keys(maidanModePictures) as MaidanModeKey[];

const HUB_PICTURE = 104;
const PAGE_PICTURE = 112;
const MODE_PICTURE = 92;
const GROUP_GAP = 12;
const CAPTION_PADDING = 12;
const NAME_GAP = 8;

function Caption({ name, size }: { name: string | null; size: number }) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        gap: NAME_GAP,
        padding: CAPTION_PADDING,
      }}
    >
      <Text size="meta" weight="semibold" style={{ flexShrink: 1 }}>
        {name}
      </Text>
      <Text size="meta" tone="muted" mono ltr>
        {size}
      </Text>
    </View>
  );
}

function SectionPictures({ section }: { section: MaidanSectionKey }) {
  const locale = useLocale();

  return (
    <View style={{ gap: GROUP_GAP }}>
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: NAME_GAP }}
      >
        <SectionSquare section={section} />
        <Text size="lead" weight="semibold" mono ltr>
          {section}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: GROUP_GAP }}>
        {SPORTS.map((sport) => (
          <Surface
            key={sport}
            padded={false}
            radius="card"
            style={{ flex: 1, overflow: "hidden" }}
          >
            <MaidanPicture
              section={section}
              sport={sport}
              height={HUB_PICTURE}
            />
            <Caption name={sportLabel(sport, locale)} size={HUB_PICTURE} />
          </Surface>
        ))}
      </View>
      {SPORTS.map((sport) => (
        <Surface key={sport} padded={false} style={{ overflow: "hidden" }}>
          <MaidanPicture
            section={section}
            sport={sport}
            height={PAGE_PICTURE}
          />
          <Caption name={sportLabel(sport, locale)} size={PAGE_PICTURE} />
        </Surface>
      ))}
    </View>
  );
}

/**
 * Development only: every section picture in both sports at its hub card and
 * page heights, each section's square, and the two Game mode pictures. Labelled
 * by the keys of the tokens data, since two sections have no name yet.
 */
export function MaidanPicturesScreen() {
  const m = useMessages();

  return (
    <Screen>
      <ScreenHeader nav="back" fallback="/profile" title={m.common.maidan} />
      {SECTIONS.map((section) => (
        <SectionPictures key={section} section={section} />
      ))}
      <View style={{ gap: GROUP_GAP }}>
        {MODES.map((mode) => (
          <Surface
            key={mode}
            padded={false}
            radius="card"
            style={{ overflow: "hidden" }}
          >
            <ModePicture mode={mode} height={MODE_PICTURE} />
            <View style={{ padding: CAPTION_PADDING }}>
              <Text size="meta" weight="semibold" mono ltr>
                {mode}
              </Text>
            </View>
          </Surface>
        ))}
      </View>
    </Screen>
  );
}
