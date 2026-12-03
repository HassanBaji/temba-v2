"use client";

import * as React from "react";

import {
  AudienceFacts,
  AudienceField,
  ShowInPublicCard,
} from "~/app/dashboard/games/new/_parts/audience-field";
import { DayField } from "~/app/dashboard/games/new/_parts/day-field";
import {
  GroupField,
  PublicGameSportField,
  type CreateGroup,
} from "~/app/dashboard/games/new/_parts/group-field";
import { LevelBandRow } from "~/app/dashboard/games/new/_parts/level-band-row";
import { GenderTagField } from "~/app/dashboard/games/new/_parts/gender-tag-field";
import { JoinSettingsField } from "~/app/dashboard/games/new/_parts/join-settings-field";
import { MvpModeField } from "~/app/dashboard/games/new/_parts/mvp-mode-field";
import {
  PaymentTrackingField,
  paymentReviewValue,
} from "~/app/dashboard/games/new/_parts/payment-tracking-field";
import { RatingField } from "~/app/dashboard/games/new/_parts/rating-field";
import { ReviewRow } from "~/app/dashboard/games/new/_parts/review-row";
import { SectionHeading } from "~/app/dashboard/games/new/_parts/section-heading";
import {
  SeriesSection,
  type CreateSeriesChoice,
} from "~/app/dashboard/games/new/_parts/series-section";
import {
  VenueField,
  type CreateVenue,
} from "~/app/dashboard/games/new/_parts/venue-field";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ChoiceChip } from "~/components/temba/choice-chip";
import { StepperField } from "~/components/games/stepper-field";
import { PricePerPlayerAmountInput } from "~/components/games/price-per-player-amount-input";
import { FieldDescription, FieldError } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import {
  LEVEL_BAND_SELECT_NONE,
  levelBandSelectOvr,
  type LevelBandSelectValue,
} from "@repo/domain/level-range";
import { GAME_CUSTOM_NAME_MAX_LENGTH } from "@repo/domain/game-custom-name";
import { PADEL_FRIENDLY_GAME_PLAYERS } from "@repo/domain/game-payments";
import {
  CREATE_FLOW_DURATIONS,
  createFlowPriceChips,
  FOOTBALL_SIDE_SIZE_PRESETS,
  applyLevelBoundChange,
  createFlowSeatsLabel,
  footballSideSizeStep,
  finishSlotForDuration,
  reconcileWindowForDay,
  selectDurationFinish,
  selectStartSlot,
  matchingDurationPreset,
  openLevelRange,
  previewStartSlots,
  priceChipIsSelected,
  createLevelRangeShown,
  createRatingChoice,
  createRatingChoiceShown,
} from "@repo/domain/create-game-flow";
import { courtFace } from "@repo/domain/court-sport-copy";
import {
  FOOTBALL_PLAYERS_ALLOWED_MAX,
  FOOTBALL_SIDE_SIZES,
  footballPlayersAllowedBounds,
  sideSizeLabel,
} from "@repo/domain/game-shape";
import {
  formatTimeSlotLabel,
  upcomingGameWindowFinishSlots,
  upcomingGameWindowTimeSlots,
} from "@repo/domain/game-window";
import {
  audienceReviewRows,
  draftRatedRange,
  newPlayersLabel,
  type GameAudience,
} from "@repo/domain/game-audience";
import {
  gameGenderTagLabel,
  type GameGenderTag,
} from "@repo/domain/game-gender-tag";
import { joinSettingsSummary } from "@repo/domain/game-join-settings";
import { mvpModeCopy, type MvpMode } from "@repo/domain/marks";
import { DEFAULT_SPORT, type Sport } from "@repo/domain/sport";

const SMALLEST_SIDE_SIZE = Math.min(...FOOTBALL_SIDE_SIZES);
const LARGEST_SIDE_SIZE = Math.max(...FOOTBALL_SIDE_SIZES);

export function FriendlyGameSteps({
  sport = DEFAULT_SPORT,
  sideSize,
  sideSizeError,
  onSideSize,
  playersAllowed,
  playersAllowedError,
  onPlayersAllowed,
  step,
  now,
  groups,
  selectedGroupId,
  groupError,
  onGroupId,
  audience,
  audienceChoice,
  onPublicSport,
  fromGroup,
  showInPublic,
  partnerVenue,
  venueEmptyMessage,
  venueCopy,
  venues,
  venuesLocked,
  venuesPending,
  venueId,
  venueError,
  onVenueId,
  emptyCatalog,
  courtId,
  courtError,
  onCourtId,
  day,
  dayError,
  onDay,
  startTime,
  startError,
  onStartTime,
  finishTime,
  finishError,
  onFinishTime,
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
  keepersPlayFree,
  onKeepersPlayFree,
  customName,
  customNameError,
  onCustomName,
  reviewGroup,
  reviewVenue,
  reviewWhen,
  groupVerified,
  rated,
  onRated,
  mvpMode,
  onMvpMode,
  series,
  seriesReview,
  genderTag,
  onGenderTag,
  requiresApproval,
  onRequiresApproval,
  isHidden,
  onIsHidden,
}: {
  sport?: Sport;
  sideSize: number;
  sideSizeError?: string;
  onSideSize: (sideSize: number) => void;
  playersAllowed: number;
  playersAllowedError?: string;
  onPlayersAllowed: (playersAllowed: number) => void;
  step: 2 | 3 | 4;
  now: Date;
  groups: readonly CreateGroup[];
  selectedGroupId: string;
  groupError?: string;
  onGroupId: (groupId: string) => void;
  /** Who the Game is for: its Group, its Group and Public, or anyone (ADR-0122). */
  audience: GameAudience;
  /** Offered to an Operator: a Game for a Group, or a Public Game with none. */
  audienceChoice?: { onGroup: () => void; onPublic: () => void };
  onPublicSport: (sport: Sport) => void;
  /** The flow was started inside the Group, so it is shown and not picked. */
  fromGroup: boolean;
  /** Offered once a Verified Group is picked. */
  showInPublic?: {
    newPlayersAsk: boolean;
    onShown: (shown: boolean) => void;
    onNewPlayersAsk: (asks: boolean) => void;
  };
  /** Whether a Public Game's Venue is a partner Venue; null until one is picked. */
  partnerVenue: boolean | null;
  venueEmptyMessage?: string;
  venueCopy: string;
  venues: readonly CreateVenue[];
  venuesLocked: boolean;
  venuesPending: boolean;
  venueId: string;
  venueError?: string;
  onVenueId: (venueId: string) => void;
  emptyCatalog: boolean;
  courtId: string;
  courtError?: string;
  onCourtId: (courtId: string) => void;
  day: string;
  dayError?: string;
  onDay: (day: string) => void;
  startTime: string;
  startError?: string;
  onStartTime: (startTime: string) => void;
  finishTime: string;
  finishError?: string;
  onFinishTime: (finishTime: string) => void;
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
  keepersPlayFree: boolean;
  onKeepersPlayFree: (value: boolean) => void;
  customName: string;
  customNameError?: string;
  onCustomName: (customName: string) => void;
  reviewGroup: string;
  reviewVenue: string;
  /** The day with its start and finish, once they make a valid window. */
  reviewWhen: string | null;
  groupVerified: boolean;
  rated: boolean;
  onRated: (rated: boolean) => void;
  mvpMode: MvpMode;
  onMvpMode: (mode: MvpMode) => void;
  /** Shown only when the Group runs a Series the Game may join. */
  series: CreateSeriesChoice | null;
  seriesReview: string | null;
  genderTag: GameGenderTag | null;
  onGenderTag: (genderTag: GameGenderTag | null) => void;
  requiresApproval: boolean;
  onRequiresApproval: (requiresApproval: boolean) => void;
  isHidden: boolean;
  onIsHidden: (isHidden: boolean) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const c = m.webDashboard.createGame;
  const [startExpanded, setStartExpanded] = React.useState(false);
  const [customFinishOpen, setCustomFinishOpen] = React.useState(false);

  const startSlots = upcomingGameWindowTimeSlots(day, now);
  const visibleStarts = previewStartSlots(startSlots, startTime, startExpanded);
  const finishSlots = startTime
    ? upcomingGameWindowFinishSlots(day, startTime, now)
    : [];
  const durationPreset = matchingDurationPreset(startTime, finishTime);
  const showCustomFinish =
    customFinishOpen || (Boolean(finishTime) && durationPreset == null);
  const selectedVenue = venues.find((venue) => venue.id === venueId);
  const courts = selectedVenue?.courts ?? [];
  const football = sport === "football";
  const paymentReview = paymentReviewValue(
    { price, football, trackPayments, keepersPlayFree },
    m,
    locale,
  );
  const courtWord = courtFace(sport);
  const courtTitle = football ? c.pitch : c.court;
  const playerBounds = footballPlayersAllowedBounds(sideSize);
  const levelOpen =
    levelMin === LEVEL_BAND_SELECT_NONE && levelMax === LEVEL_BAND_SELECT_NONE;
  const ratingShown = createRatingChoiceShown({
    sport,
    hasGroup: Boolean(selectedGroupId),
    groupVerified,
  });
  const ratingChoice = createRatingChoice({
    groupVerified,
    rated: ratingShown && rated,
    locale,
    sport,
  });
  const levelBoundLabel = (
    value: LevelBandSelectValue,
    bound: "min" | "max",
  ) => {
    if (value === LEVEL_BAND_SELECT_NONE) {
      return c.openBound;
    }
    if (!football) {
      return value;
    }
    const ovr = levelBandSelectOvr(value, bound);
    return ovr == null ? c.openBound : m.level.ovr(ovr);
  };
  const publicGame = audience === "public";
  const shownInPublic = audience !== "members";
  const joinReview = joinSettingsSummary(
    { requiresApproval, isHidden: isHidden && !shownInPublic },
    locale,
  );
  const audienceReview = audienceReviewRows(
    {
      audience,
      ratedRange: draftRatedRange({ levelMin, levelMax }, locale, sport),
      partnerVenue,
    },
    locale,
  );
  const levelRangeShown = createLevelRangeShown({
    sport,
    hasGroup: Boolean(selectedGroupId),
    groupVerified,
    rated,
    isPublic: publicGame,
  });
  const seriesSection = series ? (
    <SeriesSection idPrefix="game" choice={series} />
  ) : null;
  const levelRangeSection = (
    <section className="flex flex-col gap-3">
      <SectionHeading
        id="game-level-label"
        title={publicGame ? m.publicGames.range.title : c.levelRange}
        meta={publicGame ? m.common.required : m.common.optional}
      />
      <LevelBandRow
        id="game-level-min"
        label={c.minimumLevel}
        bound="min"
        value={levelMin}
        other={levelMax}
        invalid={Boolean(levelMinError)}
        describedBy={
          levelMinError ? "game-level-min-error" : "game-level-range-copy"
        }
        sport={sport}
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
      <FieldError id="game-level-min-error">{levelMinError}</FieldError>
      <LevelBandRow
        id="game-level-max"
        label={c.maximumLevel}
        bound="max"
        value={levelMax}
        other={levelMin}
        invalid={Boolean(levelMaxError)}
        describedBy={
          levelMaxError ? "game-level-max-error" : "game-level-range-copy"
        }
        sport={sport}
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
      <div className="text-body flex items-center justify-between gap-3">
        <p className="text-muted-foreground">
          {levelOpen ? (
            publicGame ? null : (
              c.openToAnyone
            )
          ) : (
            <>
              {c.minimum}{" "}
              <span className="text-foreground font-semibold">
                {levelBoundLabel(levelMin, "min")}
              </span>
              {" · "}
              {c.maximum}{" "}
              <span className="text-foreground font-semibold">
                {levelBoundLabel(levelMax, "max")}
              </span>
            </>
          )}
        </p>
        {levelOpen || publicGame ? null : (
          <button
            type="button"
            className="text-muted-foreground focus-visible:ring-ring/50 inline-flex min-h-11 items-center underline outline-none focus-visible:ring-[3px]"
            onClick={() => {
              onLevelRange(openLevelRange());
            }}
          >
            {c.openToAnyone}
          </button>
        )}
      </div>
      <FieldDescription id="game-level-range-copy">
        {publicGame
          ? m.publicGames.range.helper
          : football
            ? m.level.rangeFieldDescriptionFootball
            : m.level.rangeFieldDescription}
      </FieldDescription>
      <FieldError id="game-level-max-error">{levelMaxError}</FieldError>
      {publicGame ? (
        <FieldDescription>{m.publicGames.range.needed}</FieldDescription>
      ) : null}
    </section>
  );

  function selectDay(next: string) {
    onDay(next);
    const reconciled = reconcileWindowForDay(
      { startTime, finishTime },
      next,
      now,
      "allowed",
    );
    if (reconciled.startTime !== startTime) {
      onStartTime(reconciled.startTime);
      onFinishTime(reconciled.finishTime);
      setCustomFinishOpen(false);
      return;
    }
    if (reconciled.finishTime !== finishTime) {
      onFinishTime(reconciled.finishTime);
    }
  }

  function selectStart(slot: string) {
    const next = selectStartSlot({ startTime, finishTime }, slot, true);
    onStartTime(next.startTime);
    if (next.finishTime !== finishTime) {
      onFinishTime(next.finishTime);
    }
  }

  function selectDuration(minutes: (typeof CREATE_FLOW_DURATIONS)[number]) {
    setCustomFinishOpen(false);
    if (!startTime) {
      document.getElementById("game-window-start")?.focus();
      return;
    }
    onFinishTime(selectDurationFinish(startTime, minutes));
  }

  return (
    <>
      {step === 2 ? (
        <>
          {audienceChoice ? (
            <AudienceField
              audience={audience}
              partnerVenue={partnerVenue}
              onGroup={audienceChoice.onGroup}
              onPublic={audienceChoice.onPublic}
            />
          ) : null}

          {publicGame ? (
            <PublicGameSportField sport={sport} onSport={onPublicSport} />
          ) : (
            <GroupField
              groups={groups}
              selectedGroupId={selectedGroupId}
              groupError={groupError}
              fromGroup={fromGroup}
              onGroupId={onGroupId}
            >
              {showInPublic ? (
                <ShowInPublicCard
                  shown={audience === "group_and_public"}
                  newPlayersAsk={showInPublic.newPlayersAsk}
                  onShown={showInPublic.onShown}
                  onNewPlayersAsk={showInPublic.onNewPlayersAsk}
                />
              ) : null}
              {audienceChoice ? null : <AudienceFacts audience={audience} />}
            </GroupField>
          )}

          <VenueField
            unlocked={Boolean(selectedGroupId) || publicGame}
            publicGame={publicGame}
            emptyCatalogMessage={venueEmptyMessage}
            venueCopy={venueCopy}
            venues={venues}
            venuesLocked={venuesLocked}
            venuesPending={venuesPending}
            venueId={venueId}
            venueError={venueError}
            onVenueId={onVenueId}
            emptyCatalog={emptyCatalog}
            sport={sport}
          />

          <section className="flex flex-col gap-3">
            <SectionHeading
              id="game-court-label"
              title={courtTitle}
              meta={m.common.optional}
            />
            <RovingRadioGroup
              id="game-court"
              aria-labelledby="game-court-label"
              aria-invalid={courtError ? true : undefined}
              aria-describedby={
                courtError ? "game-court-error" : "game-court-copy"
              }
              tabIndex={-1}
              className="flex flex-wrap gap-1.5 outline-none"
            >
              <ChoiceChip
                role="radio"
                selected={courtId === "none"}
                disabled={!selectedVenue}
                onClick={() => {
                  onCourtId("none");
                }}
              >
                {m.common.none}
              </ChoiceChip>
              {courts.map((court) => (
                <ChoiceChip
                  key={court.id}
                  role="radio"
                  selected={courtId === court.id}
                  onClick={() => {
                    onCourtId(court.id);
                  }}
                >
                  {court.name}
                </ChoiceChip>
              ))}
            </RovingRadioGroup>
            <FieldDescription id="game-court-copy">
              {c.settleAtVenue[courtWord]}
            </FieldDescription>
            <FieldError id="game-court-error">{courtError}</FieldError>
          </section>
        </>
      ) : null}

      {step === 3 ? (
        <>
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
                        selectStart(slot);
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
              title={c.duration}
              meta={
                finishTime
                  ? c.endsAt(formatTimeSlotLabel(finishTime, locale))
                  : undefined
              }
            />
            <RovingRadioGroup
              id={showCustomFinish ? undefined : "game-window-finish"}
              aria-labelledby="game-window-finish-label"
              aria-invalid={finishError ? true : undefined}
              aria-describedby={
                finishError ? "game-window-finish-error" : "game-window-copy"
              }
              tabIndex={-1}
              className="grid grid-cols-4 gap-1.5 outline-none"
            >
              {CREATE_FLOW_DURATIONS.map((minutes) => {
                const available =
                  Boolean(startTime) &&
                  finishSlotForDuration(startTime, minutes) != null;
                return (
                  <ChoiceChip
                    key={minutes}
                    role="radio"
                    selected={!showCustomFinish && durationPreset === minutes}
                    disabled={!available}
                    onClick={() => {
                      selectDuration(minutes);
                    }}
                  >
                    {c.minutes(minutes)}
                  </ChoiceChip>
                );
              })}
              <ChoiceChip
                role="radio"
                dashed={!showCustomFinish}
                selected={showCustomFinish}
                disabled={!startTime}
                onClick={() => {
                  setCustomFinishOpen(true);
                }}
              >
                {c.setFinish}
              </ChoiceChip>
            </RovingRadioGroup>
            {showCustomFinish ? (
              <RovingRadioGroup
                id="game-window-finish"
                aria-label={c.finishTime}
                tabIndex={-1}
                className="flex flex-wrap gap-1.5 outline-none"
              >
                {finishSlots.map((slot) => (
                  <ChoiceChip
                    key={slot}
                    role="radio"
                    selected={finishTime === slot}
                    onClick={() => {
                      onFinishTime(slot);
                    }}
                  >
                    {formatTimeSlotLabel(slot, locale)}
                  </ChoiceChip>
                ))}
              </RovingRadioGroup>
            ) : null}
            <FieldDescription id="game-window-copy">
              {c.windowCopy}
            </FieldDescription>
            <FieldError id="game-window-finish-error">{finishError}</FieldError>
          </section>
        </>
      ) : null}

      {step === 4 ? (
        <>
          <section className="flex flex-col gap-3">
            <SectionHeading
              id="game-custom-name-label"
              title={c.name}
              meta={m.common.optional}
            />
            <Input
              id="game-custom-name"
              value={customName}
              maxLength={GAME_CUSTOM_NAME_MAX_LENGTH}
              placeholder={
                football ? c.namePlaceholder.football : c.namePlaceholder.padel
              }
              aria-labelledby="game-custom-name-label"
              aria-invalid={customNameError ? true : undefined}
              aria-describedby={
                customNameError
                  ? "game-custom-name-error"
                  : "game-custom-name-copy"
              }
              onChange={(event) => {
                onCustomName(event.target.value);
              }}
            />
            <FieldDescription id="game-custom-name-copy">
              {c.nameCopy}
            </FieldDescription>
            <FieldError id="game-custom-name-error">
              {customNameError}
            </FieldError>
          </section>

          {football ? (
            <>
              <section className="flex flex-col gap-3">
                <SectionHeading id="game-side-size-label" title={c.sideSize} />
                <RovingRadioGroup
                  id="game-side-size"
                  aria-labelledby="game-side-size-label"
                  aria-invalid={sideSizeError ? true : undefined}
                  tabIndex={-1}
                  className="grid grid-cols-3 gap-1.5 outline-none"
                >
                  {FOOTBALL_SIDE_SIZE_PRESETS.map((size) => (
                    <ChoiceChip
                      key={size}
                      role="radio"
                      selected={sideSize === size}
                      onClick={() => {
                        onSideSize(size);
                      }}
                    >
                      {sideSizeLabel(size, locale)}
                    </ChoiceChip>
                  ))}
                </RovingRadioGroup>
                <StepperField
                  id="game-side-size-stepper"
                  label={c.sideSize}
                  labelClassName="sr-only"
                  value={sideSize}
                  unit={c.aSide}
                  min={SMALLEST_SIDE_SIZE}
                  max={LARGEST_SIDE_SIZE}
                  step={1}
                  onChange={(next) => {
                    onSideSize(
                      footballSideSizeStep(sideSize, next > sideSize ? 1 : -1),
                    );
                  }}
                  decreaseLabel={c.smallerSide}
                  increaseLabel={c.largerSide}
                />
                <FieldError id="game-side-size-error">
                  {sideSizeError}
                </FieldError>
              </section>

              <StepperField
                id="game-players-allowed"
                label={c.playersAllowed}
                value={playersAllowed}
                unit={c.playersUnit}
                min={playerBounds.min}
                max={FOOTBALL_PLAYERS_ALLOWED_MAX}
                step={1}
                onChange={onPlayersAllowed}
                decreaseLabel={c.fewerPlayers}
                increaseLabel={c.morePlayers}
                error={playersAllowedError}
                description={
                  <p className="text-muted-foreground text-meta">
                    {c.playersAllowedCopy}
                  </p>
                }
              />
              {seriesSection}
              {levelRangeShown ? levelRangeSection : null}
            </>
          ) : (
            <>
              {seriesSection}
              {levelRangeSection}
            </>
          )}

          <section className="flex flex-col gap-3">
            <SectionHeading
              id="game-price-label"
              title={c.pricePerPlayer}
              meta={m.common.optional}
            />
            <PricePerPlayerAmountInput
              id="game-price-per-player"
              aria-labelledby="game-price-label"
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
              {m.createGame.price.fieldDescription}
            </FieldDescription>
            <FieldError id="game-price-per-player-error">
              {priceError}
            </FieldError>
          </section>

          <PaymentTrackingField
            idPrefix="game"
            price={price}
            football={football}
            playersAllowed={
              football ? playersAllowed : PADEL_FRIENDLY_GAME_PLAYERS
            }
            trackPayments={trackPayments}
            onTrackPayments={onTrackPayments}
            keepersPlayFree={keepersPlayFree}
            onKeepersPlayFree={onKeepersPlayFree}
          />

          <GenderTagField
            idPrefix="game"
            genderTag={genderTag}
            onGenderTag={onGenderTag}
          />

          <JoinSettingsField
            idPrefix="game"
            requiresApproval={requiresApproval}
            onRequiresApproval={onRequiresApproval}
            isHidden={isHidden}
            onIsHidden={onIsHidden}
            canHide={!shownInPublic}
          />

          <MvpModeField idPrefix="game" mode={mvpMode} onMode={onMvpMode} />

          {ratingShown ? (
            <RatingField
              idPrefix="game"
              groupVerified={groupVerified}
              sport={sport}
              rated={rated}
              onRated={onRated}
            />
          ) : null}

          <div className="border-rule rounded-card overflow-hidden border">
            {customName.trim() ? (
              <ReviewRow label={c.name} value={customName.trim()} />
            ) : null}
            {publicGame ? null : (
              <ReviewRow label={m.invite.kind.group} value={reviewGroup} />
            )}
            <ReviewRow
              label={audienceReview.openTo.label}
              value={audienceReview.openTo.value}
            />
            <ReviewRow
              label={audienceReview.shownIn.label}
              value={audienceReview.shownIn.value}
            />
            {audience === "group_and_public" && showInPublic ? (
              <ReviewRow
                label={m.publicGames.settings.newPlayers}
                value={newPlayersLabel(showInPublic.newPlayersAsk, locale)}
              />
            ) : null}
            <ReviewRow label={m.webDashboard.venue.title} value={reviewVenue} />
            {publicGame && reviewWhen ? (
              <ReviewRow
                label={m.socialCreate.review.when}
                value={reviewWhen}
              />
            ) : null}
            <ReviewRow
              label={football ? m.common.players : c.seats}
              value={createFlowSeatsLabel(
                sport,
                { sideSize, playersAllowed },
                locale,
              )}
            />
            {seriesReview ? (
              <ReviewRow label={m.series.attach.title} value={seriesReview} />
            ) : null}
            <ReviewRow
              label={
                publicGame
                  ? audienceReview.countsToward.label
                  : ratingChoice.title
              }
              value={
                publicGame
                  ? audienceReview.countsToward.value
                  : ratingChoice.scopeLabel
              }
            />
            {paymentReview ? (
              <ReviewRow
                label={m.gamePayments.create.reviewLabel}
                value={paymentReview}
              />
            ) : null}
            {genderTag ? (
              <ReviewRow
                label={m.createGame.genderTag.title}
                value={gameGenderTagLabel(genderTag, locale) ?? ""}
              />
            ) : null}
            {joinReview ? (
              <ReviewRow
                label={m.createGame.joinSettings.review.label}
                value={joinReview}
              />
            ) : null}
            <ReviewRow
              label={m.createGame.mvp.title}
              value={mvpModeCopy(mvpMode, locale).label}
            />
            <ReviewRow
              label={m.createGame.mvp.marks}
              value={m.marks.window.opensAfterScore}
            />
          </div>
        </>
      ) : null}
    </>
  );
}
