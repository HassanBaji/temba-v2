import { numerals, radii, sizes } from "@repo/design-tokens";
import {
  CREATE_FLOW_MATCH_MINUTE_CHIPS,
  MATCH_MINUTES_NOT_SET,
  nudgeCreateMatchMinutes,
  parseCreateMatchMinutes,
} from "@repo/domain/create-game-flow";
import { Minus, Plus } from "lucide-react-native";
import { useRef } from "react";
import { Pressable, TextInput, View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { hairline } from "../primitives/hairline-width";
import { Text } from "../primitives/text";
import { inputType } from "../primitives/text-field";
import { useColors } from "../theme/theme-provider";
import { ChipGrid, FieldError, StepperButton } from "./chips";
import { HelperNote } from "./step-section";

const FIELD_HEIGHT = 56;
const INVALID_BORDER = 2;
const NOT_SET = "not-set";

type LengthChip = typeof NOT_SET | number;

/** "Not set" and the three usual Game lengths, shared by create and the Edit game sheet. */
export function GameLengthChips({
  minutes,
  onSelect,
}: {
  /** Null is "Not set"; undefined is a typed value that is not a length yet. */
  minutes: number | null | undefined;
  onSelect: (minutes: number | null) => void;
}) {
  const copy = useMessages().socialCreate.gameLength;
  const chips: { value: LengthChip; label: string }[] = [
    { value: NOT_SET, label: copy.notSet },
    ...CREATE_FLOW_MATCH_MINUTE_CHIPS.map((value) => ({
      value,
      label: copy.minutes(value),
    })),
  ];
  return (
    <ChipGrid
      label={copy.title}
      columns={chips.length}
      chips={chips}
      isSelected={(value) =>
        value === NOT_SET ? minutes === null : value === minutes
      }
      onSelect={(value) => onSelect(value === NOT_SET ? null : value)}
    />
  );
}

/**
 * A Social's optional Game length on create: the usual lengths as chips, then
 * a field that takes any length, with a minus and a plus in steps of five.
 */
export function GameLengthField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const locale = useLocale();
  const colors = useColors();
  const copy = useMessages().socialCreate.gameLength;
  const input = useRef<TextInput>(null);
  const parsed = parseCreateMatchMinutes(value, locale);
  const shorter = nudgeCreateMatchMinutes(value, -1);
  const longer = nudgeCreateMatchMinutes(value, 1);

  return (
    <>
      <GameLengthChips
        minutes={parsed.ok ? parsed.minutes : undefined}
        onSelect={(minutes) =>
          onChange(minutes == null ? MATCH_MINUTES_NOT_SET : String(minutes))
        }
      />
      <View style={{ gap: 6 }}>
        <Pressable
          accessible={false}
          onPress={() => input.current?.focus()}
          style={{
            height: FIELD_HEIGHT,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            paddingStart: 16,
            paddingEnd: 8,
            borderRadius: radii.lg,
            borderWidth: error ? INVALID_BORDER : hairline,
            borderColor: error ? colors.ink : colors.inputBorder,
            backgroundColor: colors.paper,
          }}
        >
          <TextInput
            ref={input}
            value={value}
            onChangeText={onChange}
            keyboardType="number-pad"
            placeholder={copy.notSet}
            placeholderTextColor={colors.muted}
            accessibilityLabel={copy.title}
            accessibilityHint={error}
            selectionColor={colors.ink}
            style={{
              flex: 1,
              height: "100%",
              minHeight: sizes.touchTarget,
              color: colors.ink,
              ...inputType(numerals.figure, "expanded"),
            }}
          />
          <Text tone="muted" importantForAccessibility="no">
            {copy.unit}
          </Text>
          <StepperButton
            label={copy.shorter}
            icon={Minus}
            disabled={shorter === value.trim()}
            onPress={() => onChange(shorter)}
          />
          <StepperButton
            label={copy.longer}
            icon={Plus}
            disabled={longer === value.trim()}
            onPress={() => onChange(longer)}
          />
        </Pressable>
        <FieldError message={error} />
      </View>
      <HelperNote>{copy.hint}</HelperNote>
    </>
  );
}
