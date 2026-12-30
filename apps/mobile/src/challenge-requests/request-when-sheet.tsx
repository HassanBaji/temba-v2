import { radii, sizes } from "@repo/design-tokens";
import {
  requestDayOptions,
  requestTimeOptions,
  type RequestFormOptions,
  type RequestFormState,
} from "@repo/domain/challenge-request-form";
import { useRef } from "react";
import { Pressable, View, type ScrollView } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { hairline } from "../primitives/hairline-width";
import { Sheet } from "../primitives/sheet";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { RequestFormChip, RequestFormGrid } from "./request-form-parts";

const DAY_COLUMNS = 2;
const TIME_COLUMNS = 4;
const BLOCK_GAP = 8;

export type RequestWhenStep = "day" | "time";

/** The day already picked, on top of the starts: tapping it goes back to the days. */
function PickedDay({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
}) {
  const m = useMessages();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={m.common.edit}
      onPress={onPress}
      style={({ pressed }) => ({
        height: sizes.touchTarget,
        paddingHorizontal: 12,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        borderRadius: radii.md,
        borderWidth: hairline,
        borderColor: colors.ink,
        backgroundColor: pressed ? colors.wash : colors.paper,
      })}
    >
      <Text size="meta" weight="semibold" numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </Text>
      <Text size="meta" tone="muted">
        {m.common.edit}
      </Text>
    </Pressable>
  );
}

/**
 * The one start a request asks for, in two taps: a day Temba can still book,
 * then a start on the half hour. The second step keeps the day on top as the
 * way back to change it. Days sit two to a row so an Arabic "weekday day
 * month" fits its box.
 */
export function RequestWhenSheet({
  step,
  now,
  state,
  options,
  onDay,
  onTime,
  onChangeDay,
  onClose,
}: {
  /** Null while the sheet is closed. */
  step: RequestWhenStep | null;
  now: Date;
  state: Pick<RequestFormState, "date" | "time">;
  options: Pick<RequestFormOptions, "minLeadHours" | "maxDaysAhead">;
  onDay: (date: string) => void;
  onTime: (time: number) => void;
  onChangeDay: () => void;
  onClose: () => void;
}) {
  const copy = useMessages().challengeRequest.form;
  const locale = useLocale();
  const scrollRef = useRef<ScrollView>(null);
  const days = requestDayOptions(state, options, now, locale);
  const picked = days.find((day) => day.selected);

  function toTop() {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  return (
    <Sheet
      visible={step != null}
      onClose={onClose}
      title={copy.pickWhen}
      closeButton
      tall
      scrollRef={scrollRef}
    >
      {step === "time" && picked ? (
        <>
          <View style={{ gap: BLOCK_GAP }}>
            <Text size="meta" tone="muted">
              {copy.day}
            </Text>
            <PickedDay
              label={picked.label}
              accessibilityLabel={picked.accessibilityLabel}
              onPress={() => {
                onChangeDay();
                toTop();
              }}
            />
          </View>
          <View style={{ gap: BLOCK_GAP }}>
            <Text size="meta" tone="muted">
              {copy.time}
            </Text>
            <RequestFormGrid label={copy.time} columns={TIME_COLUMNS}>
              {requestTimeOptions(state, options, now, locale).map((option) => (
                <RequestFormChip
                  key={option.value}
                  label={option.label}
                  ltr
                  selected={option.selected}
                  disabled={option.disabled}
                  onPress={() => onTime(option.value)}
                />
              ))}
            </RequestFormGrid>
          </View>
        </>
      ) : (
        <View style={{ gap: BLOCK_GAP }}>
          <Text size="meta" tone="muted">
            {copy.day}
          </Text>
          <RequestFormGrid label={copy.day} columns={DAY_COLUMNS}>
            {days.map((day) => (
              <RequestFormChip
                key={day.value}
                label={day.label}
                accessibilityLabel={day.accessibilityLabel}
                selected={day.selected}
                onPress={() => {
                  onDay(day.value);
                  toTop();
                }}
              />
            ))}
          </RequestFormGrid>
        </View>
      )}
    </Sheet>
  );
}
