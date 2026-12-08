"use client";

import * as React from "react";

import {
  AudienceFacts,
  ShowInPublicCard,
} from "~/app/dashboard/games/new/_parts/audience-field";
import { CourtCountCard } from "~/app/dashboard/games/new/_parts/court-count-card";
import { DayField } from "~/app/dashboard/games/new/_parts/day-field";
import { DisclosureRow } from "~/app/dashboard/games/new/_parts/disclosure-row";
import { GameLengthField } from "~/app/dashboard/games/new/_parts/game-length-field";
import { GenderTagField } from "~/app/dashboard/games/new/_parts/gender-tag-field";
import { JoinSettingsField } from "~/app/dashboard/games/new/_parts/join-settings-field";
import {
  GroupField,
  type CreateGroup,
} from "~/app/dashboard/games/new/_parts/group-field";
import { LevelBandRow } from "~/app/dashboard/games/new/_parts/level-band-row";
import {
  PaymentTrackingField,
  paymentReviewValue,
} from "~/app/dashboard/games/new/_parts/payment-tracking-field";
import { RatingField } from "~/app/dashboard/games/new/_parts/rating-field";
import { ReviewRow } from "~/app/dashboard/games/new/_parts/review-row";
import {
  SeriesSection,
  type CreateSeriesChoice,
} from "~/app/dashboard/games/new/_parts/series-section";
import { SectionHeading } from "~/app/dashboard/games/new/_parts/section-heading";
import { socialWhenValue } from "~/app/dashboard/games/new/_parts/social-when";
import {
  VenueField,
  type CreateVenue,
} from "~/app/dashboard/games/new/_parts/venue-field";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ChoiceChip } from "~/components/temba/choice-chip";
import { PricePerPlayerAmountInput } from "~/components/games/price-per-player-amount-input";
import { StepperField } from "~/components/games/stepper-field";
import { FieldDescription, FieldError } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import { SelectCard } from "~/components/ui/select-card";
import {
  createFlowPriceChips,
  createRatingChoice,
  createRatingChoiceShown,
  createShapeChoosesPools,
  createSizeBounds,
  createSizeValue,
  tournamentShapeOptions,
  applyLevelBoundChange,
  friendlyTournamentGroupsLine,
  gameTeamOfTwoCopy,
  parseCreateMatchMinutes,
  previewStartSlots,
  priceChipIsSelected,
  reconcileWindowForDay,
  selectStartSlot,
  type CreateTournamentShape,
} from "@repo/domain/create-game-flow";
import {
  createSocialReviewPlay,
  createSocialSummary,
  type CreateSocialWindow,
} from "@repo/domain/create-social-summary";
import { friendlyTournamentPlan } from "@repo/domain/create-game-submit";
import {
  formatTimeSlotLabel,
  upcomingGameWindowFinishSlots,
  upcomingGameWindowTimeSlots,
} from "@repo/domain/game-window";
import {
  gameGenderTagLabel,
  type GameGenderTag,
} from "@repo/domain/game-gender-tag";
import {
  audienceReviewRows,
  newPlayersLabel,
  type GameAudience,
} from "@repo/domain/game-audience";
import { joinSettingsSummary } from "@repo/domain/game-join-settings";
import {
  LEVEL_BAND_SELECT_NONE,
  type LevelBandSelectValue,
} from "@repo/domain/level-range";
import {
  formatPricePerPlayerFils,
  parseOptionalPricePerPlayerFils,
} from "@repo/domain/price-per-player";
import {
  reviewCourtsValue,
  socialCourtsCard,
} from "@repo/domain/social-courts";
import {
  socialDurationLabel,
  windowMinutesBetween,
} from "@repo/domain/social-estimate";
import {
  qualifierUnit,
  qualifiersConsequenceLine,
  throughFromEachGroupLabel,
} from "@repo/domain/tournament-knockout";
import { poolCountOptions } from "@repo/domain/tournament-sizing";
import { cn } from "~/lib/utils";

const STEPPER_LABEL = "text-foreground font-expanded text-title font-normal";

type EntryRowId =
  | "level"
  | "price"
  | "payments"
  | "gender"
  | "join"
  | "approval"
  | "rating"
  | "series";

export function FriendlyTournamentSteps({
  step,
  now,
  groups,
  selectedGroupId,
  groupError,
  onGroupId,
  audience,
  fromGroup,
  showInPublic,
  venueCopy,
  venues,
  venuesLocked,
  venuesPending,
  venueId,
  venueError,
  onVenueId,
  emptyCatalog,
  courtIds,
  courtError,
  onToggleCourt,
  teamCount,
  teamCountError,
  onSize,
  tournamentShape,
  onTournamentShape,
  poolCount,
  poolCountError,
  onPoolCount,
  qualifiersPerPool,
  qualifiersPerPoolError,
  onQualifiersPerPool,
  day,
  dayError,
  onDay,
  startTime,
  startError,
  onStartTime,
  finishTime,
  finishError,
  onFinishTime,
  socialWindow,
  matchMinutes,
  matchMinutesError,
  onMatchMinutes,
  name,
  nameError,
  onName,
  showLevelRange,
  onEntryMode,
  levelMin,
  levelMax,
  levelMinError,
  levelMaxError,
  onLevelRange,
  price,
  priceError,
  onPrice,
  trackPayments,
  onTrackPayments,
  genderTag,
  onGenderTag,
  requiresApproval,
  onRequiresApproval,
  isHidden,
  onIsHidden,
  allowSoloRegister,
  onAllowSoloRegister,
  organizerMakesTeams,
  onOrganizerMakesTeams,
  groupName,
  groupVerified,
  rated,
  onRated,
  series,
  seriesReview,
}: {
  step: 2 | 3 | 4;
  now: Date;
  groups: readonly CreateGroup[];
  selectedGroupId: string;
  groupError?: string;
  onGroupId: (groupId: string) => void;
  /** Who the Social is for: its Group, or its Group and Public (ADR-0122). */
  audience: GameAudience;
  /** The flow was started inside the Group, so it is shown and not picked. */
  fromGroup: boolean;
  /** Offered once a Verified Group is picked. */
  showInPublic?: {
    newPlayersAsk: boolean;
    onShown: (shown: boolean) => void;
    onNewPlayersAsk: (asks: boolean) => void;
  };
  venueCopy: string;
  venues: readonly CreateVenue[];
  venuesLocked: boolean;
  venuesPending: boolean;
  venueId: string;
  venueError?: string;
  onVenueId: (venueId: string) => void;
  emptyCatalog: boolean;
  courtIds: readonly string[];
  courtError?: string;
  onToggleCourt: (courtId: string) => void;
  teamCount: number;
  teamCountError?: string;
  /** The size as the stepper counts it: players for an Americano, Game teams otherwise. */
  onSize: (size: number) => void;
  tournamentShape: CreateTournamentShape;
  onTournamentShape: (tournamentShape: CreateTournamentShape) => void;
  poolCount: number;
  poolCountError?: string;
  onPoolCount: (poolCount: number) => void;
  qualifiersPerPool: number;
  qualifiersPerPoolError?: string;
  onQualifiersPerPool: (qualifiersPerPool: number) => void;
  day: string;
  dayError?: string;
  onDay: (day: string) => void;
  startTime: string;
  startError?: string;
  onStartTime: (startTime: string) => void;
  finishTime: string;
  finishError?: string;
  onFinishTime: (finishTime: string) => void;
  /** Null until the day, start and finish make a valid window. */
  socialWindow: CreateSocialWindow | null;
  matchMinutes: string;
  matchMinutesError?: string;
  onMatchMinutes: (minutes: string) => void;
  name: string;
  nameError?: string;
  onName: (name: string) => void;
  showLevelRange: boolean;
  onEntryMode: (mode: "anyone" | "range") => void;
  levelMin: LevelBandSelectValue;
  levelMax: LevelBandSelectValue;
  levelMinError?: string;
  levelMaxError?: string;
  onLevelRange: (range: {
    min: LevelBandSelectValue;
    max: LevelBandSelectValue;
  }) => void;
  price: string;
  priceError?: string;
  onPrice: (price: string) => void;
  trackPayments: boolean;
  onTrackPayments: (value: boolean) => void;
  genderTag: GameGenderTag | null;
  onGenderTag: (genderTag: GameGenderTag | null) => void;
  requiresApproval: boolean;
  onRequiresApproval: (requiresApproval: boolean) => void;
  isHidden: boolean;
  onIsHidden: (isHidden: boolean) => void;
  allowSoloRegister: boolean;
  onAllowSoloRegister: (allowSoloRegister: boolean) => void;
  organizerMakesTeams: boolean;
  onOrganizerMakesTeams: (organizerMakesTeams: boolean) => void;
  groupName: string;
  groupVerified: boolean;
  rated: boolean;
  onRated: (rated: boolean) => void;
  /** Shown only when the Group runs a Series the Social may join. */
  series: CreateSeriesChoice | null;
  seriesReview: string | null;
}) {
  const m = useMessages();
  const locale = useLocale();
  const c = m.webDashboard.createGame;
  const s = m.socialCreate;
  const sizingCopy = m.tournament.sizing;
  const am = m.tournamentAmericano;
  const ratingChoice = createRatingChoice({ groupVerified, rated, locale });
  const [startExpanded, setStartExpanded] = React.useState(false);
  const [finishExpanded, setFinishExpanded] = React.useState(false);
  const [openEntryRow, setOpenEntryRow] = React.useState<EntryRowId | null>(
    null,
  );

  const startSlots = upcomingGameWindowTimeSlots(day, now);
  const visibleStarts = previewStartSlots(startSlots, startTime, startExpanded);
  const finishSlots = startTime
    ? upcomingGameWindowFinishSlots(day, startTime, now)
    : [];
  const visibleFinishes = previewStartSlots(
    finishSlots,
    finishTime,
    finishExpanded,
  );
  const selectedVenue = venues.find((venue) => venue.id === venueId);
  const courts = selectedVenue?.courts ?? [];
  const plan = friendlyTournamentPlan({
    teamCount,
    poolCount,
    qualifiersPerPool,
    tournamentShape,
  });
  const {
    kingOfTheCourt,
    americano,
    sizing,
    qualifiersRange,
    poolKnockoutTree,
  } = plan;
  const americanoShape = americano != null;
  const aloneOnly = organizerMakesTeams && !americanoShape;
  const poolOptions = poolCountOptions(teamCount);
  const poolMin = poolOptions[0] ?? 1;
  const poolMax = poolOptions[poolOptions.length - 1] ?? poolMin;
  const sizeBounds = createSizeBounds(tournamentShape);
  const size = createSizeValue(tournamentShape, teamCount);
  const countsPlayers = sizeBounds.unit === "players";
  const courtsCard = socialCourtsCard(
    { tournamentShape, teamCount, venueCourtCount: courts.length },
    locale,
  );
  const parsedMinutes = parseCreateMatchMinutes(matchMinutes, locale);
  const summaryInput = {
    plan,
    tournamentShape,
    teamCount,
    venueCourtCount: courts.length,
    matchMinutes: parsedMinutes.ok ? parsedMinutes.minutes : null,
    window: socialWindow,
  };
  const summary = createSocialSummary(summaryInput, locale);
  const reviewPlay = createSocialReviewPlay(summaryInput, locale);
  const shapeTitle =
    tournamentShapeOptions(locale).find(
      (option) => option.id === tournamentShape,
    )?.title ?? "";
  const teamPrice = gameTeamOfTwoCopy(price, locale);
  const paymentReview = paymentReviewValue(
    { price, football: false, trackPayments, keepersPlayFree: false },
    m,
    locale,
  );
  const parsedPrice = parseOptionalPricePerPlayerFils(price, locale);
  const priceValue = !parsedPrice.ok
    ? price.trim()
    : (formatPricePerPlayerFils(parsedPrice.fils, locale) ?? s.entry.notSet);
  const minBand = levelMin === LEVEL_BAND_SELECT_NONE ? null : levelMin;
  const maxBand = levelMax === LEVEL_BAND_SELECT_NONE ? null : levelMax;
  const levelValue =
    minBand && maxBand
      ? minBand === maxBand
        ? minBand
        : s.entry.levelRange(minBand, maxBand)
      : minBand
        ? s.entry.levelFrom(minBand)
        : maxBand
          ? s.entry.levelUpTo(maxBand)
          : s.entry.anyone;
  const joinValue = !allowSoloRegister
    ? sizingCopy.withPartnerOnly
    : organizerMakesTeams
      ? m.aloneTeams.create.choice
      : sizingCopy.aloneOrWithPartner;
  const shownInPublic = audience !== "members";
  const joinSettingsValue = joinSettingsSummary(
    { requiresApproval, isHidden: isHidden && !shownInPublic },
    locale,
  );
  const audienceReview = audienceReviewRows({ audience }, locale);
  const ratingOffered =
    !americanoShape &&
    createRatingChoiceShown({ sport: "padel", hasGroup: true, groupVerified });

  function entryRow(id: EntryRowId, invalid = false) {
    return {
      id: `tournament-entry-${id}`,
      open: openEntryRow === id || invalid,
      onOpenChange: (open: boolean) => {
        setOpenEntryRow(open ? id : null);
      },
    };
  }

  function selectDay(next: string) {
    onDay(next);
    const reconciled = reconcileWindowForDay(
      { startTime, finishTime },
      next,
      now,
      "blocked",
    );
    if (reconciled.startTime !== startTime) {
      onStartTime(reconciled.startTime);
      onFinishTime(reconciled.finishTime);
      return;
    }
    if (reconciled.finishTime !== finishTime) {
      onFinishTime(reconciled.finishTime);
    }
  }

  return (
    <>
      {step === 2 ? (
        <>
          <GroupField
            groups={groups}
            selectedGroupId={selectedGroupId}
            groupError={groupError}
            fromGroup={fromGroup}
            onGroupId={onGroupId}
          >
            {showInPublic ? (
              <ShowInPublicCard
                shown={shownInPublic}
                newPlayersAsk={showInPublic.newPlayersAsk}
                onShown={showInPublic.onShown}
                onNewPlayersAsk={showInPublic.onNewPlayersAsk}
              />
            ) : null}
            <AudienceFacts audience={audience} />
          </GroupField>

          <VenueField
            unlocked={Boolean(selectedGroupId)}
            venueCopy={venueCopy}
            venues={venues}
            venuesLocked={venuesLocked}
            venuesPending={venuesPending}
            venueId={venueId}
            venueError={venueError}
            onVenueId={onVenueId}
            emptyCatalog={emptyCatalog}
          />

          <DayField
            now={now}
            day={day}
            dayError={dayError}
            onSelectDay={selectDay}
          />

          <section className="flex flex-col gap-3">
            <SectionHeading id="game-window-start-label" title={c.startTime} />
            <div id="game-window-start" tabIndex={-1} className="outline-none">
              <div className="grid grid-cols-4 gap-1.5">
                <RovingRadioGroup
                  aria-labelledby="game-window-start-label"
                  aria-invalid={startError ? true : undefined}
                  aria-describedby={
                    startError ? "game-window-start-error" : undefined
                  }
                  className="contents"
                >
                  {visibleStarts.map((slot) => (
                    <ChoiceChip
                      key={slot}
                      role="radio"
                      selected={startTime === slot}
                      className="px-1"
                      onClick={() => {
                        const next = selectStartSlot(
                          { startTime, finishTime },
                          slot,
                          false,
                        );
                        onStartTime(next.startTime);
                        if (next.finishTime !== finishTime) {
                          onFinishTime(next.finishTime);
                        }
                      }}
                    >
                      {formatTimeSlotLabel(slot, locale)}
                    </ChoiceChip>
                  ))}
                </RovingRadioGroup>
                {startSlots.length > visibleStarts.length || startExpanded ? (
                  <ChoiceChip
                    dashed={!startExpanded}
                    onClick={() => {
                      setStartExpanded((open) => !open);
                    }}
                  >
                    {startExpanded ? m.common.less : m.common.more}
                  </ChoiceChip>
                ) : null}
              </div>
            </div>
            {startSlots.length === 0 ? (
              <p className="text-muted-foreground text-body">
                {c.noUpcomingTimes}
              </p>
            ) : null}
            <FieldError id="game-window-start-error">{startError}</FieldError>
          </section>

          <section className="flex flex-col gap-3">
            <SectionHeading
              id="game-window-finish-label"
              title={c.finish}
              meta={
                socialWindow
                  ? socialDurationLabel(
                      windowMinutesBetween(
                        socialWindow.windowStart,
                        socialWindow.windowEnd,
                      ),
                      locale,
                    )
                  : undefined
              }
            />
            <div id="game-window-finish" tabIndex={-1} className="outline-none">
              <div className="grid grid-cols-4 gap-1.5">
                <RovingRadioGroup
                  aria-labelledby="game-window-finish-label"
                  aria-invalid={finishError ? true : undefined}
                  aria-describedby={
                    finishError
                      ? "game-window-finish-error"
                      : "game-window-finish-copy"
                  }
                  className="contents"
                >
                  {visibleFinishes.map((slot) => (
                    <ChoiceChip
                      key={slot}
                      role="radio"
                      selected={finishTime === slot}
                      className="px-1"
                      onClick={() => {
                        onFinishTime(slot);
                      }}
                    >
                      {formatTimeSlotLabel(slot, locale)}
                    </ChoiceChip>
                  ))}
                </RovingRadioGroup>
                {finishSlots.length > visibleFinishes.length ||
                finishExpanded ? (
                  <ChoiceChip
                    dashed={!finishExpanded}
                    disabled={!startTime}
                    onClick={() => {
                      setFinishExpanded((open) => !open);
                    }}
                  >
                    {finishExpanded ? m.common.less : m.common.more}
                  </ChoiceChip>
                ) : null}
              </div>
            </div>
            {!startTime ? (
              <p className="text-muted-foreground text-body">
                {c.pickStartFirst}
              </p>
            ) : null}
            <FieldDescription id="game-window-finish-copy">
              {s.where.finishHint}
            </FieldDescription>
            <FieldError id="game-window-finish-error">{finishError}</FieldError>
          </section>
        </>
      ) : null}

      {step === 3 ? (
        <>
          <section className="flex flex-col gap-3">
            <SectionHeading
              id="tournament-shape-label"
              title={m.createGame.tournamentFormat}
            />
            <RovingRadioGroup
              id="tournament-shape"
              aria-labelledby="tournament-shape-label"
              tabIndex={-1}
              className="border-rule rounded-card flex flex-col overflow-hidden border outline-none"
            >
              {tournamentShapeOptions(locale).map((option) => (
                <SelectCard
                  key={option.id}
                  role="radio"
                  layout="row"
                  selected={tournamentShape === option.id}
                  title={option.title}
                  description={option.description}
                  trailing="check"
                  onClick={() => {
                    onTournamentShape(option.id);
                  }}
                />
              ))}
            </RovingRadioGroup>
          </section>

          <section className="flex flex-col gap-2">
            <StepperField
              id="tournament-team-count"
              label={countsPlayers ? s.size.playersTitle : s.size.teamsTitle}
              labelClassName={STEPPER_LABEL}
              value={size}
              unit={
                countsPlayers
                  ? s.size.playersUnit(size)
                  : s.size.teamsUnit(size)
              }
              min={sizeBounds.min}
              max={sizeBounds.max}
              step={sizeBounds.step}
              onChange={onSize}
              decreaseLabel={
                countsPlayers ? s.size.fewerPlayers : s.size.fewerTeams
              }
              increaseLabel={
                countsPlayers ? s.size.morePlayers : s.size.moreTeams
              }
              error={teamCountError}
            />
            <CourtCountCard
              card={courtsCard}
              courts={courts}
              courtIds={courtIds}
              courtError={courtError}
              onToggleCourt={onToggleCourt}
            />
          </section>

          {createShapeChoosesPools(tournamentShape) ? (
            <StepperField
              id="tournament-pool-count"
              label={c.groups}
              labelClassName={STEPPER_LABEL}
              value={poolCount}
              unit={c.groupUnit(poolCount)}
              min={poolMin}
              max={poolMax}
              step={1}
              onChange={onPoolCount}
              decreaseLabel={c.fewerGroups}
              increaseLabel={c.moreGroups}
              error={poolCountError}
              description={
                sizing ? (
                  <div className="flex flex-col gap-1">
                    <p className="text-muted-foreground text-meta">
                      {friendlyTournamentGroupsLine(sizing, locale)}
                    </p>
                    {sizing.uneven ? (
                      <p className="text-muted-foreground text-meta">
                        {m.createGame.unevenGroups}
                      </p>
                    ) : null}
                  </div>
                ) : null
              }
            />
          ) : null}

          {qualifiersRange ? (
            <StepperField
              id="tournament-qualifiers-per-pool"
              label={throughFromEachGroupLabel(locale)}
              labelClassName={STEPPER_LABEL}
              value={qualifiersPerPool}
              unit={qualifierUnit(qualifiersPerPool, locale)}
              min={qualifiersRange.min}
              max={qualifiersRange.max}
              step={1}
              onChange={onQualifiersPerPool}
              decreaseLabel={c.fewerTeamsThrough}
              increaseLabel={c.moreTeamsThrough}
              error={qualifiersPerPoolError}
              description={
                poolKnockoutTree ? (
                  <p className="text-muted-foreground text-meta">
                    {qualifiersConsequenceLine(poolKnockoutTree, locale)}
                  </p>
                ) : null
              }
            />
          ) : null}

          {kingOfTheCourt ? null : (
            <GameLengthField
              value={matchMinutes}
              error={matchMinutesError}
              onChange={onMatchMinutes}
            />
          )}

          {summary ? (
            <div
              role="note"
              className="border-rule bg-wash rounded-card border px-[18px] py-4"
            >
              <p className="font-expanded text-title leading-snug">
                {summary.title}
              </p>
              <p className="text-muted-foreground text-meta mt-1.5 leading-relaxed">
                {summary.line}
              </p>
              {summary.estimate ? (
                <p
                  className={cn(
                    "border-dimrule text-meta mt-3 border-t pt-3 leading-relaxed",
                    summary.runsPast && "font-semibold",
                  )}
                >
                  {summary.estimate}
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      ) : null}

      {step === 4 ? (
        <>
          <section className="flex flex-col gap-3">
            <SectionHeading
              id="tournament-name-label"
              title={c.name}
              meta={m.common.required}
            />
            <Input
              id="tournament-name"
              value={name}
              aria-labelledby="tournament-name-label"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? "tournament-name-error" : undefined}
              onChange={(event) => {
                onName(event.target.value);
              }}
            />
            <FieldError id="tournament-name-error">{nameError}</FieldError>
          </section>

          <section className="flex flex-col gap-3">
            <SectionHeading
              id="tournament-entry-label"
              title={s.entry.title}
              meta={s.entry.allOptional}
            />
            <div
              role="group"
              aria-labelledby="tournament-entry-label"
              aria-describedby="tournament-entry-hint"
              className="border-rule rounded-card overflow-hidden border"
            >
              <DisclosureRow
                {...entryRow(
                  "level",
                  Boolean(levelMinError) || Boolean(levelMaxError),
                )}
                label={s.entry.whoCanEnter}
                value={levelValue}
              >
                <RovingRadioGroup
                  aria-labelledby="tournament-entry-level-label"
                  className="grid grid-cols-2 gap-1.5"
                >
                  <ChoiceChip
                    role="radio"
                    selected={!showLevelRange}
                    onClick={() => {
                      onEntryMode("anyone");
                    }}
                  >
                    {c.anyone}
                  </ChoiceChip>
                  <ChoiceChip
                    role="radio"
                    selected={showLevelRange}
                    onClick={() => {
                      onEntryMode("range");
                    }}
                  >
                    {c.setLevelRange}
                  </ChoiceChip>
                </RovingRadioGroup>
                {americanoShape && !showLevelRange ? (
                  <FieldDescription>{am.create.levelCopy}</FieldDescription>
                ) : null}
                {showLevelRange ? (
                  <>
                    <LevelBandRow
                      id="game-level-min"
                      label={c.minimumLevel}
                      bound="min"
                      value={levelMin}
                      other={levelMax}
                      invalid={Boolean(levelMinError)}
                      describedBy={
                        levelMinError
                          ? "game-level-min-error"
                          : "game-level-range-copy"
                      }
                      onSelect={(band) => {
                        onLevelRange(
                          applyLevelBoundChange(
                            { min: levelMin, max: levelMax },
                            "min",
                            band,
                          ),
                        );
                      }}
                    />
                    <FieldError id="game-level-min-error">
                      {levelMinError}
                    </FieldError>
                    <LevelBandRow
                      id="game-level-max"
                      label={c.maximumLevel}
                      bound="max"
                      value={levelMax}
                      other={levelMin}
                      invalid={Boolean(levelMaxError)}
                      describedBy={
                        levelMaxError
                          ? "game-level-max-error"
                          : "game-level-range-copy"
                      }
                      onSelect={(band) => {
                        onLevelRange(
                          applyLevelBoundChange(
                            { min: levelMin, max: levelMax },
                            "max",
                            band,
                          ),
                        );
                      }}
                    />
                    <FieldDescription id="game-level-range-copy">
                      {americanoShape
                        ? am.create.levelCopy
                        : m.level.rangeFieldDescription}
                    </FieldDescription>
                    <FieldError id="game-level-max-error">
                      {levelMaxError}
                    </FieldError>
                  </>
                ) : null}
              </DisclosureRow>

              <DisclosureRow
                {...entryRow("price", Boolean(priceError))}
                label={s.entry.price}
                value={priceValue}
              >
                <PricePerPlayerAmountInput
                  id="game-price-per-player"
                  aria-labelledby="tournament-entry-price-label"
                  inputMode="decimal"
                  value={price}
                  onChange={(event) => {
                    onPrice(event.target.value);
                  }}
                  aria-invalid={priceError ? true : undefined}
                  aria-describedby={
                    priceError
                      ? "game-price-per-player-error"
                      : "game-price-per-player-copy"
                  }
                />
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {createFlowPriceChips(locale).map((chip) => {
                    const selected = priceChipIsSelected(chip.value, price);
                    return (
                      <ChoiceChip
                        key={chip.label}
                        selected={selected}
                        aria-pressed={selected}
                        onClick={() => {
                          onPrice(chip.value);
                        }}
                      >
                        {chip.label}
                      </ChoiceChip>
                    );
                  })}
                </div>
                <FieldDescription id="game-price-per-player-copy">
                  {aloneOnly ? (
                    m.aloneTeams.create.feeNote
                  ) : (
                    <>
                      {m.createGame.price.fieldDescription}
                      {americanoShape
                        ? price.trim()
                          ? ` ${am.create.pricePerPlayer(price.trim())}`
                          : ""
                        : teamPrice
                          ? ` ${teamPrice}`
                          : ""}
                    </>
                  )}
                </FieldDescription>
                <FieldError id="game-price-per-player-error">
                  {priceError}
                </FieldError>
              </DisclosureRow>

              <DisclosureRow
                {...entryRow("payments")}
                label={s.entry.payments}
                value={
                  paymentReview && trackPayments
                    ? s.entry.tracked
                    : s.entry.notTracked
                }
              >
                {paymentReview ? (
                  <PaymentTrackingField
                    idPrefix="tournament"
                    labelledBy="tournament-entry-payments-label"
                    price={price}
                    football={false}
                    playersAllowed={teamCount * 2}
                    trackPayments={trackPayments}
                    onTrackPayments={onTrackPayments}
                    keepersPlayFree={false}
                    onKeepersPlayFree={() => undefined}
                  />
                ) : (
                  <p className="text-muted-foreground text-meta">
                    {s.entry.paymentsNeedPrice}
                  </p>
                )}
              </DisclosureRow>

              <DisclosureRow
                {...entryRow("gender")}
                label={s.entry.whoItsFor}
                value={
                  (genderTag ? gameGenderTagLabel(genderTag, locale) : null) ??
                  s.entry.anyone
                }
              >
                <GenderTagField
                  idPrefix="tournament"
                  labelledBy="tournament-entry-gender-label"
                  genderTag={genderTag}
                  onGenderTag={onGenderTag}
                />
              </DisclosureRow>

              {americanoShape ? null : (
                <DisclosureRow
                  {...entryRow("join")}
                  label={s.entry.howPeopleJoin}
                  value={joinValue}
                >
                  <RovingRadioGroup
                    aria-labelledby="tournament-entry-join-label"
                    className="flex flex-wrap gap-1.5"
                  >
                    <ChoiceChip
                      role="radio"
                      selected={allowSoloRegister && !organizerMakesTeams}
                      onClick={() => {
                        onAllowSoloRegister(true);
                        onOrganizerMakesTeams(false);
                      }}
                    >
                      {sizingCopy.aloneOrWithPartner}
                    </ChoiceChip>
                    <ChoiceChip
                      role="radio"
                      selected={!allowSoloRegister}
                      onClick={() => {
                        onAllowSoloRegister(false);
                        onOrganizerMakesTeams(false);
                      }}
                    >
                      {sizingCopy.withPartnerOnly}
                    </ChoiceChip>
                    <ChoiceChip
                      role="radio"
                      selected={allowSoloRegister && organizerMakesTeams}
                      onClick={() => {
                        onAllowSoloRegister(true);
                        onOrganizerMakesTeams(true);
                      }}
                    >
                      {m.aloneTeams.create.choice}
                    </ChoiceChip>
                  </RovingRadioGroup>
                  {aloneOnly ? (
                    <p className="text-muted-foreground text-meta">
                      {m.aloneTeams.create.choiceHint}
                    </p>
                  ) : null}
                </DisclosureRow>
              )}

              <DisclosureRow
                {...entryRow("approval")}
                label={m.createGame.joinSettings.title}
                value={joinSettingsValue ?? m.webGame.joinSettings.open}
              >
                <JoinSettingsField
                  idPrefix="tournament"
                  labelledBy="tournament-entry-approval-label"
                  requiresApproval={requiresApproval}
                  onRequiresApproval={onRequiresApproval}
                  isHidden={isHidden}
                  onIsHidden={onIsHidden}
                  canHide={!shownInPublic}
                />
              </DisclosureRow>

              {ratingOffered ? (
                <DisclosureRow
                  {...entryRow("rating")}
                  label={s.entry.rating}
                  value={ratingChoice.scopeLabel}
                >
                  <RatingField
                    idPrefix="tournament"
                    labelledBy="tournament-entry-rating-label"
                    groupVerified={groupVerified}
                    rated={rated}
                    onRated={onRated}
                  />
                </DisclosureRow>
              ) : null}

              {series ? (
                <DisclosureRow
                  {...entryRow("series")}
                  label={s.entry.series}
                  value={seriesReview ?? s.entry.noSeries}
                >
                  <SeriesSection
                    idPrefix="tournament"
                    labelledBy="tournament-entry-series-label"
                    choice={series}
                  />
                </DisclosureRow>
              ) : null}
            </div>
            <FieldDescription id="tournament-entry-hint">
              {s.entry.hint}
            </FieldDescription>
          </section>

          <section className="flex flex-col gap-3">
            <SectionHeading
              id="tournament-review-label"
              title={s.review.title}
            />
            <div
              role="group"
              aria-labelledby="tournament-review-label"
              className="border-rule rounded-card overflow-hidden border"
            >
              <ReviewRow label={s.review.group} value={groupName} />
              <ReviewRow
                label={audienceReview.openTo.label}
                value={audienceReview.openTo.value}
              />
              <ReviewRow
                label={audienceReview.shownIn.label}
                value={audienceReview.shownIn.value}
              />
              {shownInPublic && showInPublic ? (
                <ReviewRow
                  label={m.publicGames.settings.newPlayers}
                  value={newPlayersLabel(showInPublic.newPlayersAsk, locale)}
                />
              ) : null}
              <ReviewRow
                label={s.review.venue}
                value={selectedVenue?.name ?? m.webDashboard.venue.title}
              />
              {socialWindow ? (
                <ReviewRow
                  label={s.review.when}
                  value={socialWhenValue({ day, ...socialWindow }, m, locale)}
                />
              ) : null}
              <ReviewRow
                label={s.review.format}
                value={
                  sizing && createShapeChoosesPools(tournamentShape)
                    ? s.review.groupsValue(shapeTitle, sizing.poolCount)
                    : shapeTitle
                }
              />
              <ReviewRow
                label={countsPlayers ? s.review.players : s.review.teams}
                value={
                  countsPlayers || aloneOnly
                    ? s.review.alone(size)
                    : s.review.inPairs(size)
                }
              />
              <ReviewRow
                label={s.review.courts}
                value={reviewCourtsValue(
                  courtsCard.courtCount,
                  courtIds.length,
                  locale,
                )}
              />
              {reviewPlay.gameLength ? (
                <ReviewRow
                  label={s.review.gameLength}
                  value={reviewPlay.gameLength}
                />
              ) : null}
              <ReviewRow label={s.review.play} value={reviewPlay.play} />
              {joinSettingsValue ? (
                <ReviewRow
                  label={m.createGame.joinSettings.review.label}
                  value={joinSettingsValue}
                />
              ) : null}
              {ratingOffered ? null : (
                <ReviewRow
                  label={americanoShape ? am.create.rating : ratingChoice.title}
                  value={
                    americanoShape
                      ? am.create.ratingValue
                      : ratingChoice.scopeLabel
                  }
                />
              )}
            </div>
          </section>
        </>
      ) : null}
    </>
  );
}
