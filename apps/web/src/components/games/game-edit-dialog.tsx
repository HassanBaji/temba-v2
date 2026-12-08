"use client";

import { Check, ChevronRight, Lock, Minus, Plus, Trophy } from "lucide-react";
import * as React from "react";

import { GameLevelBandSelect } from "~/components/games/game-level-band-select";
import { GameWindowFields } from "~/components/games/game-window-fields";
import { GenderTagChoices } from "~/components/games/gender-tag";
import { JoinSettingsSwitches } from "~/components/games/join-settings-switches";
import { RoundCountField } from "~/components/games/round-count-field";
import { MvpModeChoices } from "~/components/marks/mvp-mode-choices";
import { SeriesBadge } from "~/components/series/series-badge";
import {
  SeriesField,
  seriesAttachPick,
  type SeriesAttachOption,
} from "~/components/series/series-field";
import { useSeriesAttachOptions } from "~/components/series/use-series-attach-options";
import { ChoiceChip } from "~/components/temba/choice-chip";
import { Hatch } from "~/components/ui/hatch";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import type { GameEditController } from "~/components/games/use-game-edit";
import { useLocale, useMessages } from "~/components/locale-provider";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "~/components/common/responsive-dialog";
import { Button } from "~/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { cn } from "~/lib/utils";
import {
  GAME_CUSTOM_NAME_MAX_LENGTH,
  SOCIAL_NAME_MAX_LENGTH,
} from "@repo/domain/game-custom-name";
import {
  americanoPlayersEditStep,
  asideLabel,
  footballFormatNote,
  footballSideSizeStep,
  gameEditCourtCopy,
  gamePlaceLine,
  joinedCountLabel,
  playersAllowedForSideSize,
  playersCapWaitNote,
  teamsCapWaitNote,
  venueLockedLine,
  windowDurationLabel,
  type GameEditSections,
} from "@repo/domain/game-edit-form";
import {
  SEASON_BADGE,
  gameSeasonChoices,
  seasonLinkActionLabel,
  seasonLinkRowNote,
  seasonLinkedNote,
  seasonPickerSubtitle,
  seasonsOpenForDay,
  type GameSeasonChoice,
} from "@repo/domain/game-season-link";
import { footballPlayersAllowedBounds } from "@repo/domain/game-shape";
import { parseGameDateTime } from "@repo/domain/game-window";
import {
  tournamentTeamCountStep,
  type TournamentResizeShape,
} from "@repo/domain/tournament-resize";
import { kingCourtCount } from "@repo/domain/tournament-king";
import {
  AMERICANO_PLAYER_MAX,
  AMERICANO_PLAYER_MIN,
} from "@repo/domain/tournament-americano";
import { matchMinutesStep } from "@repo/domain/match-minutes";
import {
  CREATE_FLOW_MATCH_MINUTE_CHIPS,
  CREATE_FLOW_MATCH_MINUTES_START,
} from "@repo/domain/create-game-flow";
import {
  gameEditCourtCount,
  type GameEditSocial,
} from "@repo/domain/game-edit-courts";
import {
  namedCourtsNote,
  namedCourtsValue,
  toggleNamedCourt,
  trimNamedCourts,
} from "@repo/domain/social-courts";
import { gameLengthLabel } from "@repo/domain/social-estimate";
import { mvpModeCopy } from "@repo/domain/marks";
import {
  formatSeasonRange,
  type GroupSeasonData,
  type GroupSeasonStatus,
} from "@repo/domain/group-season";

export type GameEditContext = {
  venueName: string | null;
  courtName: string | null;
  groupName: string | null;
  joined: number;
  /** A Friendly tournament's team count and what it may change to. */
  teams: {
    joined: number;
    shape: TournamentResizeShape;
    king: boolean;
    partnerOnly: boolean;
  } | null;
  seasons: readonly GroupSeasonData[];
  canChangeSeason: boolean;
  series?: GameEditSeriesContext;
  rounds: {
    poolSizes: readonly number[];
    /** What the Game length says of the finish when the Rounds run past it. */
    overrunLine: string | null;
    chosen: boolean;
  } | null;
  /** A Social's shape and its Court count as stored (ADR-0117). */
  social?: GameEditSocial | null;
};

export type GameEditSeriesContext = {
  gameId: string;
  groupId: string | null;
  windowStart: Date | null;
  current: SeriesAttachOption | null;
  /** The Game may join a Series of its Group. */
  canChange: boolean;
  /** The score is in, so the Series it has stays. */
  scoreLocked: boolean;
};

/**
 * The Series the Game may be on, numbered for the drafted day. The Series it
 * already has stays a choice even once it has ended, so it can be kept.
 */
function useEditSeriesOptions(
  series: GameEditSeriesContext,
  day: string,
  startTime: string,
) {
  const attach = useSeriesAttachOptions({
    groupId: series.groupId,
    windowStart: parseGameDateTime(day, startTime) ?? series.windowStart,
    gameId: series.gameId,
    enabled: series.canChange,
    keepPrevious: true,
  });
  const { current } = series;
  if (!current || attach.options.some((option) => option.id === current.id)) {
    return attach.options;
  }
  return [current, ...attach.options];
}

function SectionHead({
  title,
  titleId,
  meta,
  metaTone = "muted",
  action,
}: {
  title: string;
  titleId?: string;
  meta?: string | null;
  metaTone?: "muted" | "tag";
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h3 id={titleId} className="font-expanded text-title">
        {title}
      </h3>
      {action ??
        (meta ? (
          <span
            className={cn(
              metaTone === "tag"
                ? "text-ink text-eyebrow font-semibold uppercase tracking-[0.08em]"
                : "text-muted-foreground text-meta",
            )}
          >
            {meta}
          </span>
        ) : null)}
    </div>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-muted-foreground text-meta leading-relaxed">
      {children}
    </p>
  );
}

function CompactStepper({
  id,
  label,
  display,
  canDecrease,
  canIncrease,
  onDecrease,
  onIncrease,
  decreaseLabel,
  increaseLabel,
}: {
  id: string;
  label: string;
  display: string;
  canDecrease: boolean;
  canIncrease: boolean;
  onDecrease: () => void;
  onIncrease: () => void;
  decreaseLabel: string;
  increaseLabel: string;
}) {
  const buttonClass =
    "text-ink hover:bg-wash focus-visible:ring-ring/50 flex size-11 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-[3px] disabled:opacity-30 disabled:hover:bg-transparent";
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      className="border-rule flex h-14 items-center rounded-lg border px-1"
    >
      <button
        type="button"
        aria-label={decreaseLabel}
        disabled={!canDecrease}
        onClick={onDecrease}
        className={buttonClass}
      >
        <Minus aria-hidden="true" className="size-4" strokeWidth={2} />
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-center leading-none">
        <span
          id={`${id}-label`}
          className="text-muted-foreground text-[11px] tracking-[0.02em]"
        >
          {label}
        </span>
        <span
          aria-live="polite"
          aria-atomic="true"
          className="font-expanded text-lead mt-0.5 tabular-nums"
        >
          {display}
        </span>
      </div>
      <button
        type="button"
        aria-label={increaseLabel}
        disabled={!canIncrease}
        onClick={onIncrease}
        className={buttonClass}
      >
        <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
      </button>
    </div>
  );
}

function SeasonBadge({
  label,
  active,
}: {
  label: string | null;
  active: boolean;
}) {
  const m = useMessages();
  if (!label) {
    return null;
  }
  const status = (Object.keys(SEASON_BADGE) as GroupSeasonStatus[]).find(
    (key) => SEASON_BADGE[key] === label,
  );
  return (
    <span
      className={cn(
        "shrink-0 rounded-[4px] px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.06em]",
        active
          ? "bg-control text-on-control"
          : "border-rule text-muted-foreground border",
      )}
    >
      {status ? m.createGame.season.badge[status] : label}
    </span>
  );
}

function SeasonPicker({
  choices,
  picked,
  onPick,
  groupName,
  day,
  onCancel,
  onConfirm,
}: {
  choices: readonly GameSeasonChoice[];
  picked: string | null;
  onPick: (id: string | null) => void;
  groupName: string;
  day: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const locale = useLocale();
  const m = useMessages();
  const chosen = choices.find((choice) => choice.id === picked) ?? choices[0]!;
  return (
    <>
      <ResponsiveDialogHeader className="text-start">
        <div className="flex items-start justify-between gap-3">
          <ResponsiveDialogTitle className="font-expanded text-h2">
            {m.createGame.season.linkRowTitle}
          </ResponsiveDialogTitle>
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {m.common.back}
          </Button>
        </div>
        <ResponsiveDialogDescription>
          {seasonPickerSubtitle(groupName, day, locale)}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain px-4 pb-4 md:px-0 md:pb-0">
        <div
          role="radiogroup"
          aria-label={m.webGame.edit.stepLabel.season}
          className="border-rule divide-rule divide-y overflow-hidden rounded-lg border"
        >
          {choices.map((choice) => {
            const selected = choice.id === picked;
            return (
              <button
                key={choice.id ?? "none"}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={!choice.selectable}
                onClick={() => onPick(choice.id)}
                className={cn(
                  "flex w-full items-center gap-3 px-3.5 py-3 text-start outline-none",
                  "focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:ring-inset",
                  selected ? "bg-wash" : "bg-paper",
                  !choice.selectable && "opacity-45",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-[18px] shrink-0 items-center justify-center rounded-full border",
                    selected ? "border-ink bg-ink" : "border-input-border",
                  )}
                >
                  {selected ? (
                    <span className="bg-paper block size-1.5 rounded-full" />
                  ) : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-body font-semibold">
                      {choice.name}
                    </span>
                    <SeasonBadge
                      label={choice.badge}
                      active={choice.badge === "ACTIVE"}
                    />
                  </span>
                  <span className="text-muted-foreground text-meta block">
                    {choice.note}
                  </span>
                </span>
                <span className="text-muted-foreground text-meta shrink-0">
                  {choice.dates}
                </span>
              </button>
            );
          })}
        </div>
        <div className="border-rule flex items-start gap-2 rounded-lg border px-3.5 py-3">
          <Lock
            aria-hidden="true"
            className="text-muted-foreground mt-0.5 size-3.5 shrink-0"
          />
          <Hint>{m.createGame.season.pickerLockNote}</Hint>
        </div>
      </div>
      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-0 md:pb-0">
        <Button type="button" size="lg" className="w-full" onClick={onConfirm}>
          <Trophy aria-hidden="true" />
          {seasonLinkActionLabel(chosen, locale)}
        </Button>
      </div>
    </>
  );
}

function SeasonSection({
  edit,
  context,
  onOpenPicker,
}: {
  edit: GameEditController;
  context: GameEditContext;
  onOpenPicker: () => void;
}) {
  const locale = useLocale();
  const m = useMessages();
  const { draft, seasonFix, now } = edit;
  const linked =
    context.seasons.find((season) => season.id === draft.seasonId) ?? null;
  const groupName = context.groupName ?? m.webGame.edit.thisGroup;
  const locked = !context.canChangeSeason;

  if (seasonFix) {
    return (
      <section className="space-y-3">
        <SectionHead
          title={m.webGame.edit.stepLabel.season}
          meta={m.createGame.season.needsFixTag}
          metaTone="tag"
        />
        <div className="border-ink overflow-hidden rounded-lg border">
          <div className="hatch relative px-4 pb-3 pt-3.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-expanded text-h2 text-muted-foreground line-through decoration-2">
                {seasonFix.season.name.toUpperCase()}
              </span>
              <span className="text-muted-foreground text-meta">
                {seasonFix.endsLine}
              </span>
            </div>
            <p className="bg-paper text-body mt-2 rounded-md px-2.5 py-2">
              {seasonFix.line}
            </p>
          </div>
          <div className="border-ink grid grid-cols-2 border-t">
            {seasonFix.replacement ? (
              <Button
                type="button"
                className="h-12 rounded-none"
                onClick={() =>
                  edit.update({ seasonId: seasonFix.replacement!.id })
                }
              >
                {seasonFix.moveLabel}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              className={cn(
                "h-12 rounded-none",
                seasonFix.replacement ? "border-ink border-s" : "col-span-2",
              )}
              onClick={() => edit.update({ seasonId: null })}
            >
              {m.createGame.season.unlink}
            </Button>
          </div>
        </div>
        <Hint>{seasonFix.keepLine}</Hint>
      </section>
    );
  }

  if (linked) {
    return (
      <section className="space-y-3">
        <SectionHead
          title={m.webGame.edit.stepLabel.season}
          action={
            locked ? null : (
              <button
                type="button"
                onClick={onOpenPicker}
                className="text-meta text-ink underline underline-offset-4"
              >
                {m.createGame.season.change}
              </button>
            )
          }
        />
        <div className="surface-focus rounded-lg px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-expanded text-h2">
              {linked.name.toUpperCase()}
            </span>
            <span className="text-dim text-meta">
              {formatSeasonRange(linked, locale)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-3">
            <span className="text-dim text-meta">{groupName}</span>
            <span className="text-meta flex items-center gap-1 font-medium">
              <Check aria-hidden="true" className="size-3.5" />
              {m.createGame.season.countsLine}
            </span>
          </div>
        </div>
        <Hint>
          {locked
            ? m.createGame.season.lockedNote
            : seasonLinkedNote(linked, locale)}
        </Hint>
      </section>
    );
  }

  const openCount = draft.day
    ? seasonsOpenForDay(context.seasons, draft.day, now).length
    : 0;
  return (
    <section className="space-y-3">
      <SectionHead
        title={m.webGame.edit.stepLabel.season}
        meta={m.common.optional}
      />
      <button
        type="button"
        onClick={onOpenPicker}
        disabled={locked || !draft.day}
        className="border-input-border hover:bg-wash focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-lg border border-dashed px-3.5 py-3 text-start outline-none focus-visible:ring-[3px] disabled:opacity-50"
      >
        <span className="border-rule flex size-9 shrink-0 items-center justify-center rounded-md border">
          <Trophy aria-hidden="true" className="size-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-body block font-semibold">
            {m.createGame.season.linkRowTitle}
          </span>
          <span className="text-muted-foreground text-meta block">
            {draft.day
              ? seasonLinkRowNote(groupName, openCount, draft.day, locale)
              : m.webGame.edit.pickDayFirst}
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="text-muted-foreground size-4 shrink-0 rtl:-scale-x-100"
        />
      </button>
      <Hint>
        {locked
          ? m.createGame.season.lockedNote
          : m.createGame.season.sectionFriendlyNote}
      </Hint>
    </section>
  );
}

const NO_COURT = "none";

function PlaceSection({
  edit,
  venueName,
  social,
  error,
}: {
  edit: GameEditController;
  venueName: string | null;
  /** A Social picks its Courts in their own section, at the new Venue. */
  social: boolean;
  error: string | undefined;
}) {
  const locale = useLocale();
  const m = useMessages();
  const placeCopy = m.createGame.edit.place;
  const copy = gameEditCourtCopy(edit.draft.sideSize, locale);
  const { draft, update, place } = edit;
  const venue = place.venues.find((choice) => choice.id === draft.venueId);
  return (
    <section className="space-y-3">
      <SectionHead title={placeCopy.title} />
      <Field>
        <FieldLabel htmlFor="edit-venue">{placeCopy.venue}</FieldLabel>
        {place.locked ? (
          <>
            <p id="edit-venue" className="text-body font-medium">
              {venue?.name ?? venueName}
            </p>
            <FieldDescription>{placeCopy.clubVenue}</FieldDescription>
          </>
        ) : (
          <>
            <Select
              value={draft.venueId ?? undefined}
              disabled={place.loading}
              onValueChange={(venueId) =>
                update({
                  venueId,
                  courtId: null,
                  ...(social
                    ? {
                        courtIds:
                          venueId === edit.saved.venueId
                            ? edit.saved.courtIds
                            : [],
                      }
                    : {}),
                })
              }
            >
              <SelectTrigger
                id="edit-venue"
                className="w-full"
                aria-describedby="edit-venue-copy"
              >
                <SelectValue placeholder={venueName ?? placeCopy.venue} />
              </SelectTrigger>
              <SelectContent>
                {place.venues.map((choice) => (
                  <SelectItem key={choice.id} value={choice.id}>
                    {choice.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription id="edit-venue-copy">
              {social ? placeCopy.venueHintSocial : placeCopy.venueHint}
            </FieldDescription>
          </>
        )}
        {social ? (
          <FieldError id="edit-place-error">{error ?? place.error}</FieldError>
        ) : null}
      </Field>
      {social ? null : (
        <Field>
          <FieldLabel htmlFor="edit-court">{copy.title}</FieldLabel>
          <Select
            value={draft.courtId ?? NO_COURT}
            disabled={place.loading}
            onValueChange={(value) =>
              update({ courtId: value === NO_COURT ? null : value })
            }
          >
            <SelectTrigger
              id="edit-court"
              className="w-full"
              aria-invalid={error ? true : undefined}
              aria-describedby="edit-court-copy"
            >
              <SelectValue
                placeholder={place.loading ? copy.loading : copy.none}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_COURT}>{copy.none}</SelectItem>
              {(venue?.courts ?? []).map((court) => (
                <SelectItem key={court.id} value={court.id}>
                  {court.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldDescription id="edit-court-copy">{copy.hint}</FieldDescription>
          <FieldError id="edit-place-error">{error ?? place.error}</FieldError>
        </Field>
      )}
    </section>
  );
}

function AmericanoPlayersSection({
  edit,
  joined,
  error,
}: {
  edit: GameEditController;
  joined: number;
  error: string | undefined;
}) {
  const locale = useLocale();
  const copy = useMessages().createGame.edit.players;
  const { draft, update } = edit;
  const players = draft.playersAllowed ?? AMERICANO_PLAYER_MIN;
  const down = americanoPlayersEditStep(players, -1, joined);
  const up = americanoPlayersEditStep(players, 1, joined);
  return (
    <section className="space-y-3">
      <SectionHead title={copy.title} meta={joinedCountLabel(joined, locale)} />
      <CompactStepper
        id="edit-americano-players"
        label={copy.label}
        display={String(players)}
        canDecrease={down != null}
        canIncrease={up != null}
        onDecrease={() => down != null && update({ playersAllowed: down })}
        onIncrease={() => up != null && update({ playersAllowed: up })}
        decreaseLabel={copy.fewer}
        increaseLabel={copy.more}
      />
      <FieldError id="edit-americano-players-error">{error}</FieldError>
      <Hint>{copy.hint(AMERICANO_PLAYER_MIN, AMERICANO_PLAYER_MAX)}</Hint>
    </section>
  );
}

/** A Social's optional Game length: it may be cleared to "Not set" (ADR-0117). */
function MatchLengthSection({
  edit,
  error,
}: {
  edit: GameEditController;
  error: string | undefined;
}) {
  const locale = useLocale();
  const copy = useMessages().socialCreate.gameLength;
  const { draft, update } = edit;
  const minutes = draft.matchMinutes;
  const shorter =
    minutes == null
      ? CREATE_FLOW_MATCH_MINUTES_START
      : matchMinutesStep(minutes, -1);
  const longer =
    minutes == null
      ? CREATE_FLOW_MATCH_MINUTES_START
      : matchMinutesStep(minutes, 1);
  return (
    <section className="space-y-3">
      <SectionHead
        title={copy.title}
        titleId="edit-match-minutes-title"
        meta={copy.optional}
      />
      <RovingRadioGroup
        aria-labelledby="edit-match-minutes-title"
        className="grid grid-cols-4 gap-1.5"
      >
        <ChoiceChip
          role="radio"
          selected={minutes == null}
          className="px-1"
          onClick={() => update({ matchMinutes: null })}
        >
          {copy.notSet}
        </ChoiceChip>
        {CREATE_FLOW_MATCH_MINUTE_CHIPS.map((chip) => (
          <ChoiceChip
            key={chip}
            role="radio"
            selected={minutes === chip}
            className="px-1"
            onClick={() => update({ matchMinutes: chip })}
          >
            {copy.minutes(chip)}
          </ChoiceChip>
        ))}
      </RovingRadioGroup>
      <CompactStepper
        id="edit-match-minutes"
        label={copy.unit}
        display={gameLengthLabel(minutes, locale)}
        canDecrease={shorter != null}
        canIncrease={longer != null}
        onDecrease={() => shorter != null && update({ matchMinutes: shorter })}
        onIncrease={() => longer != null && update({ matchMinutes: longer })}
        decreaseLabel={copy.shorter}
        increaseLabel={copy.longer}
      />
      <FieldError id="edit-match-minutes-error">{error}</FieldError>
      <Hint>{copy.boardHint}</Hint>
    </section>
  );
}

function TeamsSection({
  edit,
  teams,
  error,
}: {
  edit: GameEditController;
  teams: NonNullable<GameEditContext["teams"]>;
  error: string | undefined;
}) {
  const locale = useLocale();
  const m = useMessages();
  const copy = m.createGame.edit.teams;
  const { draft, update } = edit;
  const teamCount = draft.teamCount ?? teams.joined;
  const down = tournamentTeamCountStep(teams.shape, teamCount, -1);
  const up = tournamentTeamCountStep(teams.shape, teamCount, 1);
  const blockedDown = teams.partnerOnly && down != null && down < teams.joined;
  return (
    <section className="space-y-3">
      <SectionHead
        title={copy.title}
        meta={joinedCountLabel(teams.joined, locale)}
      />
      <CompactStepper
        id="edit-team-count"
        label={copy.label}
        display={String(teamCount)}
        canDecrease={down != null && !blockedDown}
        canIncrease={up != null}
        onDecrease={() => down != null && update({ teamCount: down })}
        onIncrease={() => up != null && update({ teamCount: up })}
        decreaseLabel={copy.fewer}
        increaseLabel={copy.more}
      />
      <FieldError id="edit-team-count-error">{error}</FieldError>
      <div className="space-y-1">
        {teams.king ? (
          <Hint>{copy.kingCourts(kingCourtCount(teamCount))}</Hint>
        ) : null}
        <Hint>{teamsCapWaitNote(teamCount, teams.joined, locale)}</Hint>
        <Hint>{teams.partnerOnly ? copy.partnerOnlyHint : copy.hint}</Hint>
      </div>
    </section>
  );
}

/** Naming a Social's Courts: optional, up to its Court count (ADR-0117). */
function CourtsSection({
  edit,
  social,
  error,
}: {
  edit: GameEditController;
  social: NonNullable<GameEditContext["social"]>;
  error: string | undefined;
}) {
  const locale = useLocale();
  const m = useMessages();
  const copy = m.createGame.edit.courts;
  const { draft, update, courts } = edit;
  const courtCount = gameEditCourtCount({
    social,
    saved: edit.saved,
    draft,
    venueCourtCount: courts.choices.length,
  });
  const picked = new Set(draft.courtIds);
  const full = picked.size >= courtCount;
  const overCount = !courts.loading && draft.courtIds.length > courtCount;
  React.useEffect(() => {
    if (overCount) {
      update({ courtIds: trimNamedCourts(draft.courtIds, courtCount) });
    }
  }, [overCount, draft.courtIds, courtCount, update]);
  function toggle(courtId: string) {
    update({
      courtIds: toggleNamedCourt(draft.courtIds, courtId, courtCount),
    });
  }
  return (
    <section className="space-y-3">
      <SectionHead
        title={m.socialCreate.courts.name}
        titleId="edit-courts-label"
        meta={
          courts.loading
            ? copy.loading
            : namedCourtsValue(picked.size, courtCount, locale)
        }
      />
      {!courts.loading && courts.choices.length === 0 ? (
        <Hint>{copy.none}</Hint>
      ) : (
        <div
          role="group"
          aria-labelledby="edit-courts-label"
          aria-describedby="edit-courts-copy"
          className="flex flex-wrap gap-2"
        >
          {courts.choices.map((court) => {
            const selected = picked.has(court.id);
            return (
              <button
                key={court.id}
                type="button"
                role="checkbox"
                aria-checked={selected}
                disabled={!selected && full}
                onClick={() => toggle(court.id)}
                className={cn(
                  "focus-visible:ring-ring/50 text-body flex h-11 items-center gap-1.5 rounded-lg border px-3.5 outline-none focus-visible:ring-[3px] disabled:opacity-40",
                  selected
                    ? "border-ink bg-control text-on-control"
                    : "border-rule hover:bg-wash",
                )}
              >
                {selected ? (
                  <Check aria-hidden="true" className="size-3.5" />
                ) : null}
                {court.name}
              </button>
            );
          })}
        </div>
      )}
      <FieldError id="edit-courts-error">{error ?? courts.error}</FieldError>
      <div id="edit-courts-copy">
        <Hint>{namedCourtsNote(picked.size, courtCount, locale)}</Hint>
      </div>
    </section>
  );
}

function MvpSection({
  mvp,
  onPick,
  error,
}: {
  mvp: NonNullable<GameEditController["mvp"]>;
  onPick: GameEditController["pickMvpMode"];
  error: string | undefined;
}) {
  const locale = useLocale();
  const copy = useMessages().createGame.mvp;
  const picked = mvpModeCopy(mvp.picked, locale);
  if (!mvp.editable) {
    return (
      <section className="space-y-3">
        <SectionHead title={copy.title} />
        <div className="border-rule rounded-card border px-[18px] py-4">
          <p className="text-lead font-semibold">{picked.label}</p>
          <p className="text-muted-foreground text-meta mt-0.5">
            {picked.description}
          </p>
        </div>
        <Hint>{copy.lockedNote}</Hint>
      </section>
    );
  }
  return (
    <section className="space-y-3">
      <SectionHead
        title={copy.title}
        meta={copy.decidedAfterGame}
        titleId="edit-mvp-label"
      />
      <MvpModeChoices
        id="edit-mvp"
        labelledBy="edit-mvp-label"
        describedBy={error ? "edit-mvp-error" : "edit-mvp-help"}
        mode={mvp.picked}
        onSelect={onPick}
      />
      <FieldError id="edit-mvp-error">{error}</FieldError>
      <div id="edit-mvp-help" aria-live="polite">
        <Hint>{picked.help}</Hint>
      </div>
    </section>
  );
}

function SeriesPicker({
  series,
  day,
  startTime,
  groupName,
  picked,
  onPick,
  onCancel,
  onConfirm,
}: {
  series: GameEditSeriesContext;
  day: string;
  startTime: string;
  groupName: string;
  picked: string | null;
  onPick: (id: string | null) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const m = useMessages();
  const options = useEditSeriesOptions(series, day, startTime);
  return (
    <>
      <ResponsiveDialogHeader className="text-start">
        <div className="flex items-start justify-between gap-3">
          <ResponsiveDialogTitle className="font-expanded text-h2">
            {m.series.attach.title}
          </ResponsiveDialogTitle>
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {m.common.back}
          </Button>
        </div>
        <ResponsiveDialogDescription>
          {m.series.attach.note(groupName)}
        </ResponsiveDialogDescription>
      </ResponsiveDialogHeader>
      <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4 md:px-0 md:pb-0">
        <SeriesField
          id="edit-series-picker"
          label={m.series.attach.title}
          options={options}
          value={seriesAttachPick(options, picked)?.id ?? null}
          onChange={onPick}
          groupName={groupName}
          showNote={false}
        />
      </div>
      <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:px-0 md:pb-0">
        <Button type="button" size="lg" className="w-full" onClick={onConfirm}>
          {m.common.done}
        </Button>
      </div>
    </>
  );
}

function SeriesSection({
  edit,
  series,
  groupName,
  onOpenPicker,
}: {
  edit: GameEditController;
  series: GameEditSeriesContext;
  groupName: string;
  onOpenPicker: () => void;
}) {
  const m = useMessages();
  const copy = m.series.attach;
  const { draft } = edit;
  const options = useEditSeriesOptions(series, draft.day, draft.startTime);
  const picked = seriesAttachPick(options, draft.seriesId);
  const locked = series.scoreLocked;
  return (
    <section className="space-y-3">
      <SectionHead
        title={m.webGame.edit.stepLabel.series}
        meta={m.common.optional}
      />
      <button
        type="button"
        onClick={onOpenPicker}
        disabled={locked}
        aria-describedby="edit-series-copy"
        className="border-rule hover:bg-wash focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-lg border px-3.5 py-3 text-start outline-none focus-visible:ring-[3px] disabled:hover:bg-transparent"
      >
        {picked ? (
          <SeriesBadge
            emblem={picked.emblem}
            colour={picked.colour}
            size="list"
          />
        ) : (
          <Hatch radius="md" className="block size-11 shrink-0" />
        )}
        <span className="min-w-0 flex-1">
          <span className="text-body block break-words font-semibold">
            {picked ? copy.review(picked.name, picked.edition) : copy.none}
          </span>
          {picked ? null : (
            <span className="text-muted-foreground text-meta block">
              {copy.noneHint}
            </span>
          )}
        </span>
        {locked ? (
          <Lock
            aria-hidden="true"
            className="text-muted-foreground size-4 shrink-0"
          />
        ) : (
          <ChevronRight
            aria-hidden="true"
            className="text-muted-foreground size-4 shrink-0 rtl:-scale-x-100"
          />
        )}
      </button>
      <div id="edit-series-copy">
        <Hint>{locked ? copy.locked : copy.note(groupName)}</Hint>
      </div>
    </section>
  );
}

export function GameEditDialog({
  open,
  onOpenChange,
  restoreFocusRef,
  edit,
  sections,
  context,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  restoreFocusRef?: React.RefObject<HTMLElement | null>;
  edit: GameEditController;
  sections: GameEditSections;
  context: GameEditContext;
}) {
  const locale = useLocale();
  const m = useMessages();
  const [view, setView] = React.useState<"form" | "season" | "series">("form");
  const [picked, setPicked] = React.useState<string | null>(null);
  const { draft, update, error, pending } = edit;

  React.useEffect(() => {
    if (!open) {
      setView("form");
    }
  }, [open]);

  const errorFor = (field: string) =>
    error?.field === field ? error.message : undefined;
  const duration = windowDurationLabel(
    draft.day,
    draft.startTime,
    draft.finishTime,
    locale,
  );
  const sideSize = draft.sideSize;
  const capBounds = footballPlayersAllowedBounds(sideSize ?? 5);
  const players = draft.playersAllowed ?? capBounds.min;
  const showSeason = sections.season && context.seasons.length > 0;
  const groupName = context.groupName ?? m.webGame.edit.thisGroup;

  function openPicker() {
    setPicked(draft.seasonId);
    setView("season");
  }

  function openSeriesPicker() {
    setPicked(draft.seriesId);
    setView("series");
  }

  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange}>
      <ResponsiveDialogContent
        restoreFocusRef={restoreFocusRef}
        showCloseButton={false}
        className="md:max-h-[calc(100dvh-4rem)] md:grid-rows-[auto_minmax(0,1fr)_auto]"
      >
        {view === "series" && context.series ? (
          <SeriesPicker
            series={context.series}
            day={draft.day}
            startTime={draft.startTime}
            groupName={groupName}
            picked={picked}
            onPick={setPicked}
            onCancel={() => setView("form")}
            onConfirm={() => {
              update({ seriesId: picked });
              setView("form");
            }}
          />
        ) : view === "season" && context.groupName != null ? (
          <SeasonPicker
            choices={gameSeasonChoices(
              context.seasons,
              draft.day,
              edit.now,
              locale,
            )}
            picked={picked}
            onPick={setPicked}
            groupName={context.groupName}
            day={draft.day}
            onCancel={() => setView("form")}
            onConfirm={() => {
              update({ seasonId: picked });
              setView("form");
            }}
          />
        ) : (
          <>
            <ResponsiveDialogHeader className="text-start">
              <div className="flex items-start justify-between gap-3">
                <ResponsiveDialogTitle className="font-expanded text-h2">
                  {m.createGame.edit.title}
                </ResponsiveDialogTitle>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                >
                  {m.common.cancel}
                </Button>
              </div>
              <ResponsiveDialogDescription className="flex items-center gap-1.5">
                {sections.place && !edit.place.locked ? (
                  gamePlaceLine(context.venueName, context.courtName, locale)
                ) : (
                  <>
                    <Lock aria-hidden="true" className="size-3.5 shrink-0" />
                    {venueLockedLine(
                      context.venueName,
                      sections.place ? null : context.courtName,
                      locale,
                    )}
                  </>
                )}
              </ResponsiveDialogDescription>
            </ResponsiveDialogHeader>
            <form
              id="game-edit-form"
              className="min-h-0 space-y-7 overflow-y-auto overscroll-contain px-4 pb-4 md:px-0 md:pb-0"
              onSubmit={(event) => {
                event.preventDefault();
                void edit.save();
              }}
            >
              {error && error.field == null ? (
                <p role="alert" className="text-body font-medium">
                  {error.message}
                </p>
              ) : null}
              {sections.name ? (
                <section className="space-y-3">
                  <SectionHead
                    title={m.webGame.edit.stepLabel.name}
                    meta={sections.nameRequired ? null : m.common.optional}
                  />
                  <Field>
                    <FieldLabel htmlFor="edit-custom-name" className="sr-only">
                      {m.webGame.edit.stepLabel.name}
                    </FieldLabel>
                    <Input
                      id="edit-custom-name"
                      value={draft.customName}
                      maxLength={
                        sections.nameRequired
                          ? SOCIAL_NAME_MAX_LENGTH
                          : GAME_CUSTOM_NAME_MAX_LENGTH
                      }
                      required={sections.nameRequired}
                      onChange={(event) =>
                        update({ customName: event.target.value })
                      }
                      aria-invalid={errorFor("name") ? true : undefined}
                      aria-describedby="edit-custom-name-copy edit-custom-name-error"
                    />
                    <FieldDescription id="edit-custom-name-copy">
                      {sections.nameRequired
                        ? m.createGame.edit.nameHintSocial
                        : m.createGame.edit.nameHint}
                    </FieldDescription>
                    <FieldError id="edit-custom-name-error">
                      {errorFor("name")}
                    </FieldError>
                  </Field>
                </section>
              ) : null}
              <section className="space-y-3">
                <SectionHead
                  title={m.webGame.edit.stepLabel.window}
                  meta={duration}
                />
                <GameWindowFields
                  dayId="edit-window-day"
                  startId="edit-window-start"
                  finishId="edit-window-finish"
                  day={draft.day}
                  startTime={draft.startTime}
                  finishTime={draft.finishTime}
                  onDayChange={(day) => update({ day })}
                  onStartTimeChange={(startTime) => update({ startTime })}
                  onFinishTimeChange={(finishTime) => update({ finishTime })}
                  startError={errorFor("window")}
                  description={m.createGame.edit.whenHint}
                />
              </section>
              {sections.place ? (
                <PlaceSection
                  edit={edit}
                  venueName={context.venueName}
                  social={sections.courts}
                  error={errorFor("place")}
                />
              ) : null}
              {sections.teams && context.teams ? (
                <TeamsSection
                  edit={edit}
                  teams={context.teams}
                  error={errorFor("teams")}
                />
              ) : null}
              {sections.players ? (
                <AmericanoPlayersSection
                  edit={edit}
                  joined={context.joined}
                  error={errorFor("players")}
                />
              ) : null}
              {sections.courts && context.social ? (
                <CourtsSection
                  edit={edit}
                  social={context.social}
                  error={errorFor("courts")}
                />
              ) : null}
              {sections.matchLength ? (
                <MatchLengthSection
                  edit={edit}
                  error={errorFor("matchLength")}
                />
              ) : null}
              <section className="space-y-3">
                <SectionHead
                  title={
                    sections.caps
                      ? m.webGame.edit.playersAndPrice
                      : m.webGame.edit.stepLabel.price
                  }
                  meta={
                    sections.caps
                      ? joinedCountLabel(context.joined, locale)
                      : null
                  }
                />
                {sections.caps && sideSize != null ? (
                  <div className="grid grid-cols-2 gap-2">
                    <CompactStepper
                      id="edit-players-allowed"
                      label={m.webGame.edit.stepLabel.caps}
                      display={String(players)}
                      canDecrease={players - 1 >= capBounds.min}
                      canIncrease={players + 1 <= capBounds.max}
                      onDecrease={() => update({ playersAllowed: players - 1 })}
                      onIncrease={() => update({ playersAllowed: players + 1 })}
                      decreaseLabel={m.webGame.edit.fewerPlayers}
                      increaseLabel={m.webGame.edit.morePlayers}
                    />
                    <CompactStepper
                      id="edit-side-size"
                      label={m.webGame.edit.aside}
                      display={asideLabel(sideSize)}
                      canDecrease={footballSideSizeStep(sideSize, -1) != null}
                      canIncrease={footballSideSizeStep(sideSize, 1) != null}
                      onDecrease={() => {
                        const next = footballSideSizeStep(sideSize, -1);
                        if (next) {
                          update({ sideSize: next });
                        }
                      }}
                      onIncrease={() => {
                        const next = footballSideSizeStep(sideSize, 1);
                        if (next) {
                          update({
                            sideSize: next,
                            playersAllowed: playersAllowedForSideSize(
                              players,
                              next,
                            ),
                          });
                        }
                      }}
                      decreaseLabel={m.webGame.edit.smallerSide}
                      increaseLabel={m.webGame.edit.biggerSide}
                    />
                  </div>
                ) : null}
                <Field>
                  <div className="border-rule focus-within:border-ink flex h-14 items-center rounded-lg border px-3.5">
                    <div className="flex min-w-0 flex-1 flex-col leading-none">
                      <FieldLabel
                        htmlFor="edit-price-per-player"
                        className="text-muted-foreground text-[11px] font-normal tracking-[0.02em]"
                      >
                        {m.webGame.edit.pricePerPlayer}
                      </FieldLabel>
                      <Input
                        id="edit-price-per-player"
                        type="number"
                        step="0.001"
                        min="0"
                        inputMode="decimal"
                        value={draft.price}
                        onChange={(event) =>
                          update({ price: event.target.value })
                        }
                        aria-invalid={errorFor("price") ? true : undefined}
                        aria-describedby={
                          errorFor("price")
                            ? "edit-price-per-player-error"
                            : "edit-price-per-player-copy"
                        }
                        className="text-lead h-7 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
                      />
                    </div>
                    <span
                      aria-hidden="true"
                      className="text-muted-foreground text-meta shrink-0"
                    >
                      {m.createGame.price.currency}
                    </span>
                  </div>
                  <FieldError id="edit-price-per-player-error">
                    {errorFor("price") ?? errorFor("caps")}
                  </FieldError>
                </Field>
                <div id="edit-price-per-player-copy" className="space-y-1">
                  {sections.caps && sideSize != null ? (
                    <>
                      <Hint>
                        {footballFormatNote(sideSize, players, locale)}
                      </Hint>
                      <Hint>
                        {playersCapWaitNote(players, context.joined, locale)}
                      </Hint>
                      <Hint>{m.createGame.edit.playersAndPriceHint}</Hint>
                    </>
                  ) : (
                    <Hint>{m.webGame.edit.priceHint}</Hint>
                  )}
                </div>
              </section>
              {sections.level ? (
                <section className="space-y-3">
                  <SectionHead
                    title={m.webGame.edit.stepLabel.level}
                    meta={m.common.optional}
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field>
                      <FieldLabel htmlFor="edit-level-min">
                        {m.webGame.edit.minimumLevel}
                      </FieldLabel>
                      <GameLevelBandSelect
                        id="edit-level-min"
                        value={draft.levelMin}
                        onValueChange={(levelMin) => update({ levelMin })}
                        invalid={errorFor("level") ? true : undefined}
                        describedBy="edit-level-range-copy"
                      />
                    </Field>
                    <Field>
                      <FieldLabel htmlFor="edit-level-max">
                        {m.webGame.edit.maximumLevel}
                      </FieldLabel>
                      <GameLevelBandSelect
                        id="edit-level-max"
                        value={draft.levelMax}
                        onValueChange={(levelMax) => update({ levelMax })}
                        invalid={errorFor("level") ? true : undefined}
                        describedBy="edit-level-range-copy"
                      />
                    </Field>
                  </div>
                  <FieldDescription id="edit-level-range-copy">
                    {m.level.rangeFieldDescription}
                  </FieldDescription>
                  <FieldError id="edit-level-error">
                    {errorFor("level")}
                  </FieldError>
                </section>
              ) : null}
              {sections.genderTag ? (
                <section className="space-y-3">
                  <SectionHead
                    title={m.createGame.genderTag.title}
                    titleId="edit-gender-tag-label"
                    meta={m.common.optional}
                  />
                  <GenderTagChoices
                    labelledBy="edit-gender-tag-label"
                    describedBy="edit-gender-tag-help"
                    genderTag={draft.genderTag}
                    onGenderTag={(genderTag) => update({ genderTag })}
                  />
                  <FieldDescription id="edit-gender-tag-help">
                    {m.createGame.genderTag.help}
                  </FieldDescription>
                  <FieldError id="edit-gender-tag-error">
                    {errorFor("genderTag")}
                  </FieldError>
                </section>
              ) : null}
              {sections.approval || sections.hidden ? (
                <section className="space-y-3">
                  <SectionHead
                    title={m.webGame.edit.stepLabel.joinSettings}
                    titleId="edit-join-settings-label"
                  />
                  <JoinSettingsSwitches
                    idPrefix="edit"
                    labelledBy="edit-join-settings-label"
                    requiresApproval={draft.requiresApproval}
                    onRequiresApproval={
                      sections.approval
                        ? (requiresApproval) => update({ requiresApproval })
                        : undefined
                    }
                    isHidden={draft.isHidden}
                    onIsHidden={
                      sections.hidden
                        ? (isHidden) => update({ isHidden })
                        : undefined
                    }
                  />
                  <FieldError id="edit-join-settings-error">
                    {errorFor("joinSettings")}
                  </FieldError>
                </section>
              ) : null}
              {sections.rounds && context.rounds ? (
                <section className="space-y-3">
                  <SectionHead title={m.webGame.edit.stepLabel.rounds} />
                  <RoundCountField
                    id="edit-round-count"
                    poolSizes={context.rounds.poolSizes}
                    roundCount={draft.roundCount}
                    onRoundCount={(roundCount) => update({ roundCount })}
                    error={errorFor("rounds")}
                    chosen={context.rounds.chosen}
                  />
                  {context.rounds.overrunLine ? (
                    <Hint>{context.rounds.overrunLine}</Hint>
                  ) : null}
                </section>
              ) : null}
              {edit.mvp ? (
                <MvpSection
                  mvp={edit.mvp}
                  onPick={edit.pickMvpMode}
                  error={errorFor("mvp")}
                />
              ) : null}
              {showSeason ? (
                <SeasonSection
                  edit={edit}
                  context={context}
                  onOpenPicker={openPicker}
                />
              ) : null}
              {errorFor("season") ? (
                <FieldError id="edit-season-error">
                  {errorFor("season")}
                </FieldError>
              ) : null}
              {sections.series && context.series ? (
                <SeriesSection
                  edit={edit}
                  series={context.series}
                  groupName={groupName}
                  onOpenPicker={openSeriesPicker}
                />
              ) : null}
              {errorFor("series") ? (
                <FieldError id="edit-series-error">
                  {errorFor("series")}
                </FieldError>
              ) : null}
            </form>
            <div className="border-rule flex items-center justify-between gap-4 border-t px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:px-0 md:pb-0">
              <div className="min-w-0">
                <div className="text-muted-foreground text-eyebrow">
                  {m.createGame.edit.changes}
                </div>
                <div
                  aria-live="polite"
                  className="text-body font-semibold leading-snug"
                >
                  {edit.note}
                </div>
              </div>
              <Button
                type="submit"
                form="game-edit-form"
                size="lg"
                disabled={!edit.canSave}
                pending={pending}
                pendingLabel={m.common.saving}
                className="shrink-0"
              >
                {m.createGame.edit.saveChanges}
              </Button>
            </div>
          </>
        )}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
