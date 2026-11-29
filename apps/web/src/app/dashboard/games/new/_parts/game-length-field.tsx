"use client";

import { Minus, Plus } from "lucide-react";

import { SectionHeading } from "~/app/dashboard/games/new/_parts/section-heading";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ChoiceChip } from "~/components/temba/choice-chip";
import { FieldDescription, FieldError } from "~/components/ui/field";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import {
  CREATE_FLOW_MATCH_MINUTE_CHIPS,
  MATCH_MINUTES_NOT_SET,
  nudgeCreateMatchMinutes,
  parseCreateMatchMinutes,
} from "@repo/domain/create-game-flow";
import { cn } from "~/lib/utils";

const NUDGE_BUTTON = cn(
  "border-rule text-ink hover:bg-wash flex size-14 min-h-11 min-w-11 shrink-0 items-center justify-center border-s",
  "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px] focus-visible:ring-inset",
  "disabled:text-muted-foreground disabled:opacity-40 disabled:hover:bg-transparent",
);

/**
 * A Social's optional Game length (ADR-0116): the usual lengths as chips,
 * or any length typed or stepped in the field under them.
 */
export function GameLengthField({
  value,
  error,
  onChange,
}: {
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const copy = m.socialCreate.gameLength;
  const parsed = parseCreateMatchMinutes(value, locale);
  const minutes = parsed.ok ? parsed.minutes : undefined;
  const shorter = nudgeCreateMatchMinutes(value, -1);
  const longer = nudgeCreateMatchMinutes(value, 1);

  return (
    <section className="flex flex-col gap-3">
      <SectionHeading
        id="tournament-match-minutes-label"
        title={copy.title}
        meta={copy.optional}
      />
      <RovingRadioGroup
        aria-labelledby="tournament-match-minutes-label"
        className="grid grid-cols-4 gap-1.5"
      >
        <ChoiceChip
          role="radio"
          selected={minutes === null}
          className="px-1"
          onClick={() => {
            onChange(MATCH_MINUTES_NOT_SET);
          }}
        >
          {copy.notSet}
        </ChoiceChip>
        {CREATE_FLOW_MATCH_MINUTE_CHIPS.map((chip) => (
          <ChoiceChip
            key={chip}
            role="radio"
            selected={minutes === chip}
            className="px-1"
            onClick={() => {
              onChange(String(chip));
            }}
          >
            {copy.minutes(chip)}
          </ChoiceChip>
        ))}
      </RovingRadioGroup>
      <div
        className={cn(
          "border-rule flex h-14 items-center overflow-hidden rounded-lg border",
          "focus-within:border-ink",
          error && "border-destructive",
        )}
      >
        <input
          id="tournament-match-minutes"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={value}
          placeholder={copy.notSet}
          aria-labelledby="tournament-match-minutes-label tournament-match-minutes-unit"
          aria-invalid={error ? true : undefined}
          aria-describedby={
            error
              ? "tournament-match-minutes-error"
              : "tournament-match-minutes-copy"
          }
          onChange={(event) => {
            onChange(event.target.value);
          }}
          className="placeholder:text-muted-foreground text-lead h-full min-w-0 flex-1 bg-transparent px-[18px] tabular-nums outline-none"
        />
        <span
          id="tournament-match-minutes-unit"
          className="text-muted-foreground text-meta pe-3.5"
        >
          {copy.unit}
        </span>
        <button
          type="button"
          aria-label={copy.shorter}
          disabled={shorter === value}
          onClick={() => {
            onChange(shorter);
          }}
          className={NUDGE_BUTTON}
        >
          <Minus aria-hidden="true" className="size-[17px]" strokeWidth={2} />
        </button>
        <button
          type="button"
          aria-label={copy.longer}
          disabled={longer === value}
          onClick={() => {
            onChange(longer);
          }}
          className={NUDGE_BUTTON}
        >
          <Plus aria-hidden="true" className="size-[17px]" strokeWidth={2} />
        </button>
      </div>
      <FieldDescription id="tournament-match-minutes-copy">
        {copy.hint}
      </FieldDescription>
      <FieldError id="tournament-match-minutes-error">{error}</FieldError>
    </section>
  );
}
