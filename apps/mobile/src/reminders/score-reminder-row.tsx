import type { ScoreReminderRow } from "@repo/domain/score-reminders";
import { useRouter } from "expo-router";
import { PencilLine } from "lucide-react-native";
import { Fragment } from "react";
import { View } from "react-native";

import { homePath } from "../home/home-target";
import { useMessages } from "../i18n/locale-provider";
import {
  NotificationAge,
  NotificationIconTile,
  NotificationSportMark,
} from "../notifications/notification-tile";
import { Button } from "../primitives/button";
import { Hairline } from "../primitives/hairline";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { useMarkNotPlayed } from "./use-score-reminders";

const ACTION_ICON = 15;

/** One Match with no score: which one it was, then Not played or Add the score. */
function ScoreReminderRowItem({ row }: { row: ScoreReminderRow }) {
  const m = useMessages();
  const colors = useColors();
  const router = useRouter();
  const markNotPlayed = useMarkNotPlayed();
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 14,
        paddingHorizontal: 16,
        paddingTop: 14,
        paddingBottom: 16,
      }}
    >
      <View style={{ alignSelf: "flex-start" }}>
        <NotificationIconTile icon={PencilLine} />
        <NotificationSportMark sport={row.sport} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View
          accessible
          accessibilityLabel={[
            m.reminders.addScore,
            row.when,
            row.who,
            row.age,
          ].join(", ")}
          style={{ flexDirection: "row", gap: 12 }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text weight="semibold">{m.reminders.addScore}</Text>
            <Text size="eyebrow" tone="muted">
              {row.when}
            </Text>
            <Text size="eyebrow" tone="muted">
              {row.who}
            </Text>
          </View>
          <NotificationAge age={row.age} dot />
        </View>
        <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
          <Button
            label={m.reminders.notPlayed}
            accessibilityLabel={m.reminders.notPlayedSpoken(row.when)}
            variant="outline"
            disabled={markNotPlayed.isPending}
            onPress={() =>
              markNotPlayed.mutate({ gameId: row.gameId, matchId: row.matchId })
            }
          />
          <View style={{ flex: 1 }}>
            <Button
              label={m.reminders.addScore}
              accessibilityLabel={m.reminders.addScoreSpoken(row.when)}
              variant="ink"
              icon={<PencilLine size={ACTION_ICON} color={colors.paper} />}
              onPress={() =>
                router.push(
                  homePath({
                    kind: "game",
                    gameId: row.gameId,
                    intent: "results",
                  }),
                )
              }
            />
          </View>
        </View>
      </View>
    </View>
  );
}

/** Reminders in one hairline-bordered surface, divided by hairlines. */
export function ScoreReminderList({
  rows,
  footer,
}: {
  rows: readonly ScoreReminderRow[];
  footer?: React.ReactNode;
}) {
  return (
    <Surface padded={false} radius="card" style={{ overflow: "hidden" }}>
      {rows.map((row, index) => (
        <Fragment key={row.key}>
          {index > 0 ? <Hairline /> : null}
          <ScoreReminderRowItem row={row} />
        </Fragment>
      ))}
      {footer ? (
        <>
          <Hairline />
          {footer}
        </>
      ) : null}
    </Surface>
  );
}
