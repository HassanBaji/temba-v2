import { spacing } from "@repo/design-tokens";
import {
  CREATE_FLOW_DURATIONS,
  finishSlotForDuration,
  matchingDurationPreset,
  previewStartSlots,
} from "@repo/domain/create-game-flow";
import {
  formatTimeSlotLabel,
  parseRequiredGameWindow,
  upcomingGameWindowFinishSlots,
  upcomingGameWindowTimeSlots,
} from "@repo/domain/game-window";
import {
  socialDurationLabel,
  windowMinutesBetween,
} from "@repo/domain/social-estimate";
import { useState } from "react";
import { View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { Hairline } from "../primitives/hairline";
import { ChipGrid, FieldError } from "./chips";
import { DayField } from "./day-field";
import type { StepProps } from "./step-props";
import { HelperNote, StepSection } from "./step-section";

const TIME_COLUMNS = 3;

export function DayAndStart({ state, now, errors, dispatch }: StepProps) {
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  const copy = m.mobileCreateGame.when;
  const pickDay = m.createGame.validation.pickDay;
  const [startExpanded, setStartExpanded] = useState(false);
  const slots = upcomingGameWindowTimeSlots(draft.day, now);
  const visibleStarts = previewStartSlots(
    slots,
    draft.startTime,
    startExpanded,
  );
  const startError =
    errors.windowStart && errors.windowStart !== pickDay
      ? errors.windowStart
      : undefined;
  const dayError = errors.windowStart === pickDay ? pickDay : undefined;

  return (
    <>
      <DayField
        now={now}
        day={draft.day}
        error={dayError}
        onSelect={(day) => dispatch({ kind: "setDay", day, now })}
      />
      <StepSection title={copy.startTime}>
        <ChipGrid
          label={copy.startTime}
          columns={TIME_COLUMNS}
          chips={visibleStarts.map((slot) => ({
            value: slot,
            label: formatTimeSlotLabel(slot, locale),
          }))}
          isSelected={(slot) => slot === draft.startTime}
          onSelect={(slot) => dispatch({ kind: "setStart", slot })}
          escape={
            slots.length > visibleStarts.length
              ? {
                  label: m.common.more,
                  accessibilityLabel: copy.moreStartTimes,
                  onPress: () => setStartExpanded(true),
                }
              : undefined
          }
        />
        <FieldError message={startError} />
      </StepSection>
    </>
  );
}

function Duration({ state, now, errors, dispatch }: StepProps) {
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  const copy = m.mobileCreateGame.when;
  const [customOpen, setCustomOpen] = useState(false);
  const preset = matchingDurationPreset(draft.startTime, draft.finishTime);
  const showCustom =
    customOpen || (Boolean(draft.finishTime) && preset == null);
  const slots = upcomingGameWindowFinishSlots(draft.day, draft.startTime, now);
  const durations = CREATE_FLOW_DURATIONS.map((minutes) => ({
    value: minutes,
    label: m.dates.minutes(minutes),
    disabled:
      !draft.startTime ||
      finishSlotForDuration(draft.startTime, minutes) == null,
  }));

  return (
    <StepSection
      title={copy.duration}
      note={
        draft.finishTime
          ? copy.endsAt(formatTimeSlotLabel(draft.finishTime, locale))
          : undefined
      }
    >
      <ChipGrid
        label={copy.duration}
        columns={CREATE_FLOW_DURATIONS.length + 1}
        chips={durations}
        isSelected={(minutes) => !showCustom && minutes === preset}
        onSelect={(minutes) => {
          setCustomOpen(false);
          dispatch({ kind: "setDuration", minutes });
        }}
        escape={{
          label: copy.otherDuration,
          selected: showCustom,
          accessibilityLabel: copy.setFinishTime,
          onPress: () => setCustomOpen(true),
        }}
      />
      {showCustom ? (
        <ChipGrid
          label={copy.finishTime}
          columns={TIME_COLUMNS}
          chips={slots.map((slot) => ({
            value: slot,
            label: formatTimeSlotLabel(slot, locale),
          }))}
          isSelected={(slot) => slot === draft.finishTime}
          onSelect={(slot) => dispatch({ kind: "setFinish", slot })}
        />
      ) : null}
      <FieldError message={errors.windowEnd} />
    </StepSection>
  );
}

export function GameWhenStep(props: StepProps) {
  const copy = useMessages().mobileCreateGame.when;
  return (
    <View style={{ gap: spacing.section }}>
      <DayAndStart {...props} />
      <Duration {...props} />
      <View style={{ gap: 14 }}>
        <Hairline />
        <HelperNote>{copy.helper}</HelperNote>
      </View>
    </View>
  );
}

/** A Social's finish, picked with its day and start: the window the Courts are held for. */
export function SocialFinish({ state, now, errors, dispatch }: StepProps) {
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  const copy = m.mobileCreateGame.when;
  const [expanded, setExpanded] = useState(false);
  const slots = upcomingGameWindowFinishSlots(draft.day, draft.startTime, now);
  const visible = previewStartSlots(slots, draft.finishTime, expanded);
  const window = parseRequiredGameWindow(
    draft.day,
    draft.startTime,
    draft.finishTime,
  );
  const minutes = window
    ? windowMinutesBetween(window.windowStart, window.windowEnd)
    : 0;

  return (
    <StepSection
      title={copy.finish}
      note={minutes > 0 ? socialDurationLabel(minutes, locale) : undefined}
    >
      <ChipGrid
        label={copy.finishTime}
        columns={TIME_COLUMNS}
        chips={visible.map((slot) => ({
          value: slot,
          label: formatTimeSlotLabel(slot, locale),
        }))}
        isSelected={(slot) => slot === draft.finishTime}
        onSelect={(slot) => dispatch({ kind: "setFinish", slot })}
        escape={
          slots.length > visible.length
            ? {
                label: m.common.more,
                accessibilityLabel: copy.moreFinishTimes,
                onPress: () => setExpanded(true),
              }
            : undefined
        }
      />
      <FieldError message={errors.windowEnd} />
      <HelperNote>{m.socialCreate.where.finishHint}</HelperNote>
    </StepSection>
  );
}
