"use client";

import { useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import { type AssignableDisplayLevelBand } from "@repo/domain/level-bands";
import { PADEL_DECLARABLE_BANDS } from "@repo/domain/level-ceiling";
import { cn } from "~/lib/utils";

export const UNKNOWN_LEVEL_CHOICE = "unknown" as const;

export type LevelChoiceValue =
  | AssignableDisplayLevelBand
  | typeof UNKNOWN_LEVEL_CHOICE;

/**
 * The rungs a padel declaration may pick: D to the Level ceiling's band
 * (ADR-0118). PRO is absent by construction: it is the reserved elite
 * display rung and is not in `ASSIGNABLE_DISPLAY_LEVEL_BANDS`.
 */
function levelChoices(
  unknownLabel: string,
): { value: LevelChoiceValue; label: string }[] {
  return [
    ...PADEL_DECLARABLE_BANDS.map((band) => ({
      value: band,
      label: band,
    })),
    { value: UNKNOWN_LEVEL_CHOICE, label: unknownLabel },
  ];
}

/**
 * The Level band choice grid, shared by the You Declare Level dialog and step
 * two of the Onboarding questionnaire so both ask the one question the same
 * way. Selection only — the caller owns the mutation.
 */
export function LevelChoiceGrid({
  id,
  value,
  onSelect,
  disabled = false,
  labelledBy,
  describedBy,
  invalid = false,
}: {
  id: string;
  value: LevelChoiceValue | "";
  onSelect: (value: LevelChoiceValue) => void;
  disabled?: boolean;
  labelledBy: string;
  describedBy?: string;
  invalid?: boolean;
}) {
  const m = useMessages();
  return (
    <RovingRadioGroup
      id={id}
      aria-labelledby={labelledBy}
      aria-invalid={invalid ? true : undefined}
      aria-describedby={describedBy}
      className="grid grid-cols-3 gap-2"
    >
      {levelChoices(m.webUi.levelChoice.unknown).map((option) => {
        const selected = value === option.value;
        return (
          <Button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            variant={selected ? "default" : "outline"}
            dir={option.value === UNKNOWN_LEVEL_CHOICE ? undefined : "ltr"}
            className={cn(
              "min-h-11",
              option.value === UNKNOWN_LEVEL_CHOICE && "col-span-3",
            )}
            disabled={disabled}
            onClick={() => {
              onSelect(option.value);
            }}
          >
            {option.label}
          </Button>
        );
      })}
    </RovingRadioGroup>
  );
}
