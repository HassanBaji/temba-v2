"use client";

import Link from "next/link";
import * as React from "react";

import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import { MAIDAN_REQUESTS_HREF } from "~/lib/maidan-paths";
import {
  CHALLENGE_NOTE_MAX,
  challengeFormatHelp,
  challengeLevelHint,
  challengeLevelTap,
  challengeNoteCount,
  challengeRosterHint,
} from "@repo/domain/challenge-form";
import {
  requestDayOptions,
  requestFormatOptions,
  requestFormTeam,
  requestFormWithTeam,
  requestLevelChips,
  requestTeamChoices,
  requestTimeOptions,
  requestVenueChoices,
  type RequestFormOptions,
  type RequestFormProblems,
  type RequestFormState,
} from "@repo/domain/challenge-request-form";

import {
  RequestFormChip,
  RequestFormFooter,
  RequestFormGrid,
  RequestFormHeader,
  RequestFormSection,
  RequestFormTeamCard,
} from "./request-form-parts";
import { RequestDayChips, RequestTimeSelect } from "./request-start-fields";

export function RequestFormFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[560px] flex-col">
      {children}
    </div>
  );
}

/**
 * The request form's fields: the Team when there is a choice, the Format on
 * football, one Venue, one day and one start, the Level wanted and a line.
 * `problems` are what the last send attempt found; a new failed attempt
 * brings the first of them into view.
 */
export function RequestFormFields({
  options,
  state,
  problems,
  failedAttempts = 0,
  now,
  onChange,
  onReview,
}: {
  options: RequestFormOptions;
  state: RequestFormState;
  problems: RequestFormProblems;
  failedAttempts?: number;
  now: Date;
  onChange: (next: RequestFormState) => void;
  onReview: () => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const copy = m.challengeRequest.form;
  const formRef = React.useRef<HTMLFormElement>(null);
  const noteId = React.useId();
  const noteCountId = React.useId();
  const { sport } = state;
  const team = requestFormTeam(state, options);
  const teams = requestTeamChoices(state, options, locale);
  const formats = requestFormatOptions(state, options, locale);
  const venues = requestVenueChoices(state, options);
  const days = requestDayOptions(state, options, now, locale);
  const times = requestTimeOptions(state, options, now, locale);
  const levelRange = { levelMin: state.levelMin, levelMax: state.levelMax };
  const update = (patch: Partial<RequestFormState>) =>
    onChange({ ...state, ...patch });

  React.useEffect(() => {
    if (failedAttempts > 0) {
      formRef.current
        ?.querySelector('[role="alert"]')
        ?.scrollIntoView({ block: "center" });
    }
  }, [failedAttempts]);

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onReview();
      }}
    >
      <RequestFormHeader title={copy.title} />
      <p className="text-meta text-muted-foreground mt-2">{copy.lead[sport]}</p>
      <div className="flex flex-col gap-[26px] pt-[22px]">
        {teams.length > 1 || teams.some((choice) => choice.disabled) ? (
          <RequestFormSection title={copy.team[sport]} error={problems.team}>
            <RovingRadioGroup
              aria-label={copy.team[sport]}
              className="grid grid-cols-2 gap-2"
            >
              {teams.map((choice) => (
                <RequestFormTeamCard
                  key={choice.value}
                  title={choice.title}
                  detail={choice.detail}
                  line={choice.line}
                  accessibilityLabel={choice.accessibilityLabel}
                  selected={choice.selected}
                  disabled={choice.disabled}
                  onSelect={() =>
                    onChange(requestFormWithTeam(state, options, choice.value))
                  }
                />
              ))}
            </RovingRadioGroup>
          </RequestFormSection>
        ) : null}

        {team && formats.length > 0 ? (
          <RequestFormSection
            title={copy.format}
            hint={challengeRosterHint(team.rosterCount, locale)}
            error={problems.format}
          >
            <RequestFormGrid label={copy.format} columns={3}>
              {formats.map((option) => (
                <RequestFormChip
                  key={option.value}
                  label={option.label}
                  aria-label={option.accessibilityLabel}
                  selected={option.selected}
                  disabled={option.disabled}
                  onClick={() => update({ sideSize: option.value })}
                />
              ))}
            </RequestFormGrid>
            <p className="text-eyebrow text-muted-foreground mt-2 leading-normal">
              {challengeFormatHelp(team, state.sideSize, locale)}
            </p>
          </RequestFormSection>
        ) : null}

        <RequestFormSection title={copy.venue} error={problems.venue}>
          <RequestFormGrid label={copy.venue} columns={2}>
            {venues.map((venue) => (
              <RequestFormChip
                key={venue.value}
                label={venue.label}
                detail={venue.detail}
                selected={venue.selected}
                onClick={() => update({ venueId: venue.value })}
              />
            ))}
          </RequestFormGrid>
        </RequestFormSection>

        <RequestFormSection
          title={copy.day}
          error={state.date == null ? problems.when : undefined}
        >
          <RequestDayChips
            label={copy.day}
            days={days}
            onPick={(date) => update({ date })}
          />
        </RequestFormSection>

        <RequestFormSection
          title={copy.time}
          error={state.date == null ? undefined : problems.when}
        >
          <RequestTimeSelect
            aria-label={copy.time}
            aria-invalid={
              state.date != null && problems.when ? true : undefined
            }
            placeholder={copy.time}
            times={times}
            onPick={(time) => update({ time })}
          />
        </RequestFormSection>

        <RequestFormSection
          title={copy.level}
          hint={challengeLevelHint(levelRange, locale, sport)}
          error={problems.level}
        >
          <RequestFormGrid
            label={copy.level}
            columns={sport === "football" ? 3 : 6}
            multiple
          >
            {requestLevelChips(state, options, locale).map((chip) => (
              <RequestFormChip
                key={chip.value}
                multiple
                dir="ltr"
                label={chip.label}
                aria-label={chip.accessibilityLabel}
                selected={chip.selected}
                onClick={() =>
                  update(challengeLevelTap(levelRange, chip.value))
                }
              />
            ))}
          </RequestFormGrid>
        </RequestFormSection>

        <section>
          <label
            htmlFor={noteId}
            className="font-expanded text-title text-ink block leading-tight"
          >
            {copy.note}
          </label>
          <textarea
            id={noteId}
            aria-describedby={noteCountId}
            value={state.note}
            maxLength={CHALLENGE_NOTE_MAX}
            rows={3}
            onChange={(event) => update({ note: event.target.value })}
            className="border-rule bg-paper text-body focus-visible:ring-ring/50 mt-3 block min-h-[84px] w-full resize-none rounded-lg border px-4 py-3.5 leading-normal outline-none focus-visible:ring-[3px]"
          />
          <div className="text-eyebrow text-muted-foreground mt-1.5 flex justify-between gap-3">
            <span>{copy.noteShown}</span>
            <span id={noteCountId}>
              {challengeNoteCount(state.note, locale)}
            </span>
          </div>
          {problems.note ? (
            <p role="alert" className="text-destructive text-meta mt-2">
              {problems.note}
            </p>
          ) : null}
        </section>
      </div>
      <RequestFormFooter>
        <Button type="submit" size="lg" className="flex-1">
          {copy.review}
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="text-muted-foreground w-[104px] font-normal"
          asChild
        >
          <Link href={MAIDAN_REQUESTS_HREF}>{m.common.cancel}</Link>
        </Button>
      </RequestFormFooter>
    </form>
  );
}
