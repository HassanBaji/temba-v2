import { spacing } from "@repo/design-tokens";
import {
  createFlowPriceChips,
  createFlowSeatsLabel,
  createRatingChoice,
  createLevelRangeShown,
  createRatingChoiceShown,
  gameTeamOfTwoCopy,
  isPublicGameDraft,
  priceChipIsSelected,
} from "@repo/domain/create-game-flow";
import type { CreateVenuePicker } from "@repo/domain/create-game-flow";
import {
  audienceReviewRows,
  createDraftAudience,
  draftRatedRange,
} from "@repo/domain/game-audience";
import { gameGenderTagLabel } from "@repo/domain/game-gender-tag";
import { joinSettingsSummary } from "@repo/domain/game-join-settings";
import { PADEL_FRIENDLY_GAME_PLAYERS } from "@repo/domain/game-payments";
import { unratedLabel } from "@repo/domain/game-rating-impact";
import { LEVEL_BAND_SELECT_NONE } from "@repo/domain/level-range";
import { mvpModeCopy, type MvpMode } from "@repo/domain/marks";
import type { Sport } from "@repo/domain/sport";
import { GAME_CUSTOM_NAME_MAX_LENGTH } from "@repo/domain/game-custom-name";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { useState } from "react";
import { View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { SheetMenu } from "../primitives/sheet-menu";
import { Text } from "../primitives/text";
import { TextField } from "../primitives/text-field";
import type { SeriesAttachOption } from "../series/series-attach";
import { SeriesField } from "../series/series-field";
import { ChipGrid } from "./chips";
import {
  createJoinSettings,
  howPeopleJoin,
  type HowPeopleJoin,
} from "./create-model";
import {
  levelRangeEntryValue,
  priceEntryValue,
  socialReviewRows,
  socialWhenValue,
} from "./create-summary";
import { FootballSizeFields } from "./football-size-fields";
import {
  GenderTagChoices,
  GenderTagField,
  genderTagReviewRows,
} from "./gender-tag-field";
import {
  JoinSettingsControls,
  JoinSettingsField,
  joinSettingsReviewRows,
} from "./join-settings-field";
import {
  LevelRangeField,
  LevelRangeHelper,
  LevelRangeRows,
} from "./level-range-field";
import { MoneyField } from "./money-field";
import { MvpModeField } from "./mvp-mode-field";
import { OptionRow } from "./option-row";
import {
  PaymentTrackingControls,
  PaymentTrackingField,
  paymentReviewValue,
  paymentTrackingOffered,
} from "./payment-tracking-field";
import { RatingChoices, RatingField } from "./rating-field";
import { ReviewCard, type ReviewRow } from "./review-card";
import type { StepProps } from "./step-props";
import { HelperNote, StepSection } from "./step-section";

const PRICE_COLUMNS = 4;
const SEGMENT_COLUMNS = 2;

/** The running Series the Game may join, and the one picked while offered. */
export type CreateSeries = {
  options: readonly SeriesAttachOption[];
  picked: SeriesAttachOption | null;
};

type DetailsProps = StepProps & {
  groupName: string | null;
  groupVerified: boolean;
  picker: CreateVenuePicker | null;
  series: CreateSeries;
};

/** Shown only when the Group runs a Series the Game may join. */
function SeriesSection({ series, groupName, dispatch }: DetailsProps) {
  const m = useMessages();
  if (series.options.length === 0) {
    return null;
  }
  return (
    <StepSection title={m.series.attach.title} note={m.common.optional}>
      <SeriesField
        label={m.series.attach.title}
        options={series.options}
        value={series.picked?.id ?? null}
        onChange={(seriesId) => dispatch({ kind: "setSeries", seriesId })}
        groupName={groupName ?? m.mobileGameDetails.edit.thisGroup}
      />
    </StepSection>
  );
}

function seriesReviewRows(series: CreateSeries, locale: Locale): ReviewRow[] {
  const { picked } = series;
  if (!picked) {
    return [];
  }
  const copy = messagesFor(locale).series.attach;
  return [
    { label: copy.title, value: copy.review(picked.name, picked.edition) },
  ];
}

function PriceField(props: StepProps & { teamPrice?: boolean }) {
  const m = useMessages();
  return (
    <StepSection
      title={m.mobileCreateGame.price.title}
      note={m.common.optional}
    >
      <PriceControls {...props} />
    </StepSection>
  );
}

function PriceControls({
  state,
  errors,
  dispatch,
  teamPrice = false,
}: StepProps & { teamPrice?: boolean }) {
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  const copy = m.mobileCreateGame.price;
  const teamPriceCopy = teamPrice
    ? gameTeamOfTwoCopy(draft.pricePerPlayer, locale)
    : null;
  return (
    <>
      <MoneyField
        value={draft.pricePerPlayer}
        onChangeText={(price) => dispatch({ kind: "setPrice", price })}
        accessibilityLabel={copy.inputLabel}
        error={errors.pricePerPlayerFils}
      />
      <ChipGrid
        label={copy.title}
        columns={PRICE_COLUMNS}
        selection="soft"
        chips={createFlowPriceChips(locale).map((chip) => ({
          value: chip.value,
          label: chip.label,
        }))}
        isSelected={(value) => priceChipIsSelected(value, draft.pricePerPlayer)}
        onSelect={(price) => dispatch({ kind: "setPrice", price })}
      />
      <HelperNote>
        {draft.organizerMakesTeams
          ? m.aloneTeams.create.feeNote
          : teamPriceCopy
            ? copy.teamFreeNote(teamPriceCopy)
            : copy.freeNote}
      </HelperNote>
    </>
  );
}

function CustomNameField({ state, errors, dispatch }: StepProps) {
  const m = useMessages();
  const copy = m.mobileCreateGame.name;
  return (
    <StepSection title={copy.title} note={m.common.optional}>
      <TextField
        label={copy.gameLabel}
        value={state.draft.customName}
        maxLength={GAME_CUSTOM_NAME_MAX_LENGTH}
        onChangeText={(customName) =>
          dispatch({ kind: "setCustomName", customName })
        }
        error={errors.customName}
      />
      <HelperNote>{copy.hint}</HelperNote>
    </StepSection>
  );
}

function FriendlyMvpField({ state, dispatch }: StepProps) {
  return (
    <MvpModeField
      mode={state.mvpMode}
      onSelect={(mode) => dispatch({ kind: "setMvpMode", mode })}
    />
  );
}

/** The MVP choice and when marks open, repeated on a Friendly game's review card. */
function mvpReviewRows(mode: MvpMode, locale: Locale): ReviewRow[] {
  const m = messagesFor(locale);
  return [
    { label: m.createGame.mvp.title, value: mvpModeCopy(mode, locale).label },
    { label: m.createGame.mvp.marks, value: m.marks.window.opensAfterScore },
  ];
}

function optionalRow(row: ReviewRow | null): ReviewRow[] {
  return row ? [row] : [];
}

function customNameReviewRows(customName: string, locale: Locale): ReviewRow[] {
  const trimmed = customName.trim();
  return trimmed
    ? [
        {
          label: messagesFor(locale).mobileCreateGame.review.name,
          value: trimmed,
        },
      ]
    : [];
}

export function FootballDetailsStep(props: DetailsProps) {
  const { state, groupName, picker } = props;
  const { draft } = state;
  const ratingShown = createRatingChoiceShown({
    sport: "football",
    hasGroup: Boolean(draft.groupId),
    groupVerified: props.groupVerified,
  });
  const publicGame = isPublicGameDraft(draft);
  const levelRangeShown = createLevelRangeShown({
    sport: "football",
    hasGroup: Boolean(draft.groupId),
    groupVerified: props.groupVerified,
    rated: draft.rated,
    isPublic: publicGame,
  });
  const locale = useLocale();
  const m = useMessages();
  const review = m.mobileCreateGame.review;
  const venue = picker?.venues.find((item) => item.id === draft.venueId);
  const pitch =
    draft.courtId === "none"
      ? undefined
      : venue?.courts.find((item) => item.id === draft.courtId);
  const audienceRows = createAudienceReview(
    props,
    venue ?? null,
    "football",
    locale,
  );

  return (
    <View style={{ gap: spacing.section }}>
      <CustomNameField {...props} />
      <FootballSizeFields {...props} />
      {ratingShown ? <DetailsRatingField {...props} sport="football" /> : null}
      <SeriesSection {...props} />
      {levelRangeShown ? (
        <LevelRangeField {...props} sport="football" required={publicGame} />
      ) : null}
      <PriceField {...props} />
      <PaymentTrackingField
        {...props}
        football
        playersAllowed={draft.playersAllowed}
      />
      <GenderTagField {...props} />
      <JoinSettingsField {...props} />
      <FriendlyMvpField {...props} />
      <ReviewCard
        rows={[
          ...customNameReviewRows(draft.customName, locale),
          ...audienceRows.lead,
          { label: review.sport, value: m.common.football },
          {
            label: review.venue,
            value: pitch
              ? review.venueAndCourt(audienceRows.venueName, pitch.name)
              : audienceRows.venueName,
          },
          ...audienceRows.when,
          {
            label: review.size,
            value: createFlowSeatsLabel("football", draft, locale),
          },
          ...seriesReviewRows(props.series, locale),
          audienceRows.countsToward ??
            (ratingShown
              ? ratingReviewRow(props, locale, "football")
              : { label: review.rating, value: unratedLabel(locale) }),
          ...optionalRow(paymentReviewValue(draft, true, m, locale)),
          ...genderTagReviewRows(draft.genderTag, locale),
          ...joinSettingsReviewRows(draft, locale),
          ...mvpReviewRows(state.mvpMode, locale),
        ]}
      />
    </View>
  );
}

function DetailsRatingField({
  state,
  dispatch,
  groupVerified,
  sport,
}: DetailsProps & { sport?: Sport }) {
  return (
    <RatingField
      groupVerified={groupVerified}
      sport={sport}
      rated={state.draft.rated}
      onRated={(rated) => dispatch({ kind: "setRated", rated })}
    />
  );
}

/**
 * The review rows that follow from who the Game is for (ADR-0122). A Group's
 * Game keeps its Group row and its own rating row; a Public Game reads Open
 * to, Shown in and what it counts toward, which its Venue decides.
 */
function createAudienceReview(
  { state, groupName }: DetailsProps,
  venue: CreateVenuePicker["venues"][number] | null,
  sport: Sport,
  locale: Locale,
): {
  lead: ReviewRow[];
  venueName: string;
  when: ReviewRow[];
  countsToward: ReviewRow | null;
} {
  const { draft } = state;
  const m = messagesFor(locale);
  const review = m.mobileCreateGame.review;
  const audience = createDraftAudience(draft);
  const publicGame = audience === "public";
  const rows = audienceReviewRows(
    {
      audience,
      ratedRange: draftRatedRange(draft, locale, sport),
      partnerVenue: publicGame ? (venue?.isPartner ?? null) : null,
    },
    locale,
  );
  const when = socialWhenValue(draft, locale);
  const venueName = venue?.name ?? review.venue;
  return {
    lead: [
      ...(publicGame
        ? []
        : [{ label: review.group, value: groupName ?? review.group }]),
      rows.openTo,
      rows.shownIn,
    ],
    venueName:
      publicGame && venue?.isPartner
        ? m.publicGames.review.venueVerified(venueName)
        : venueName,
    when: when ? [{ label: m.socialCreate.review.when, value: when }] : [],
    countsToward: publicGame ? rows.countsToward : null,
  };
}

function ratingReviewRow(
  { state, groupVerified }: DetailsProps,
  locale: Locale,
  sport?: Sport,
): ReviewRow {
  const choice = createRatingChoice({
    groupVerified,
    rated: state.draft.rated,
    locale,
    sport,
  });
  return {
    label: messagesFor(locale).mobileCreateGame.review.rating,
    value: choice.scopeLabel,
  };
}

export function GameDetailsStep(props: DetailsProps) {
  const { state, groupName, picker } = props;
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  const review = m.mobileCreateGame.review;
  const venue = picker?.venues.find((item) => item.id === draft.venueId);
  const court =
    draft.courtId === "none"
      ? undefined
      : venue?.courts.find((item) => item.id === draft.courtId);
  const publicGame = isPublicGameDraft(draft);
  const audienceRows = createAudienceReview(
    props,
    venue ?? null,
    "padel",
    locale,
  );

  return (
    <View style={{ gap: spacing.section }}>
      <CustomNameField {...props} />
      <SeriesSection {...props} />
      <LevelRangeField {...props} required={publicGame} />
      <PriceField {...props} />
      <PaymentTrackingField
        {...props}
        playersAllowed={PADEL_FRIENDLY_GAME_PLAYERS}
      />
      <GenderTagField {...props} />
      <JoinSettingsField {...props} />
      <FriendlyMvpField {...props} />
      {publicGame ? null : <DetailsRatingField {...props} />}
      <ReviewCard
        rows={[
          ...customNameReviewRows(draft.customName, locale),
          ...audienceRows.lead,
          {
            label: review.venue,
            value: court
              ? review.venueAndCourt(audienceRows.venueName, court.name)
              : audienceRows.venueName,
          },
          ...audienceRows.when,
          {
            label: review.seats,
            value: createFlowSeatsLabel("padel", draft, locale),
          },
          ...seriesReviewRows(props.series, locale),
          audienceRows.countsToward ?? ratingReviewRow(props, locale),
          ...optionalRow(paymentReviewValue(draft, false, m, locale)),
          ...genderTagReviewRows(draft.genderTag, locale),
          ...joinSettingsReviewRows(draft, locale),
          ...mvpReviewRows(state.mvpMode, locale),
        ]}
      />
    </View>
  );
}

function levelRangeShown(draft: StepProps["state"]["draft"]) {
  return (
    draft.preferLevelRange ||
    draft.levelMin !== LEVEL_BAND_SELECT_NONE ||
    draft.levelMax !== LEVEL_BAND_SELECT_NONE
  );
}

function WhoCanEnterControls(props: StepProps) {
  const { state, dispatch } = props;
  const { draft } = state;
  const showRange = levelRangeShown(draft);
  const copy = useMessages().mobileCreateGame.whoCanEnter;
  return (
    <>
      <ChipGrid
        label={copy.title}
        columns={SEGMENT_COLUMNS}
        chips={[
          { value: "anyone", label: copy.anyone },
          { value: "range", label: copy.setRange },
        ]}
        isSelected={(value) => (value === "range") === showRange}
        onSelect={(value) =>
          dispatch(
            value === "anyone"
              ? { kind: "openLevelRange" }
              : { kind: "setLevelBound", bound: "min", value: draft.levelMin },
          )
        }
      />
      {showRange ? <LevelRangeRows {...props} openLink={false} /> : null}
      <LevelRangeHelper />
    </>
  );
}

function howPeopleJoinChips(
  aloneShown: boolean,
  locale: Locale,
): { value: HowPeopleJoin; label: string }[] {
  const m = messagesFor(locale);
  return [
    { value: "solo", label: m.tournament.sizing.aloneOrWithPartner },
    { value: "pair", label: m.tournament.sizing.withPartnerOnly },
    ...(aloneShown
      ? [{ value: "alone" as const, label: m.aloneTeams.create.choice }]
      : []),
  ];
}

function HowPeopleJoinControls({ state, dispatch }: StepProps) {
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  // An Americano already has everyone sign up alone.
  const aloneShown = draft.tournamentShape !== "americano";
  const mode = howPeopleJoin(draft);
  return (
    <>
      <ChipGrid
        label={m.socialCreate.entry.howPeopleJoin}
        columns={aloneShown ? 1 : SEGMENT_COLUMNS}
        chips={howPeopleJoinChips(aloneShown, locale)}
        isSelected={(value) => value === mode}
        onSelect={(value) =>
          dispatch({ kind: "setHowPeopleJoin", mode: value })
        }
      />
      {mode === "alone" ? (
        <HelperNote>{m.aloneTeams.create.sizeHint(draft.teamCount)}</HelperNote>
      ) : null}
    </>
  );
}

type EntryKey =
  | "level"
  | "price"
  | "payments"
  | "genderTag"
  | "joining"
  | "join"
  | "rating"
  | "series";

/**
 * A Social's entry options, each a row showing its current value that opens
 * in place. One row is open at a time; a row whose value was refused opens
 * itself so the message is seen.
 */
function EntryRows(props: DetailsProps) {
  const { state, errors, dispatch, groupName, groupVerified, series } = props;
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  const copy = m.socialCreate.entry;
  const [open, setOpen] = useState<EntryKey | null>(null);
  const refused: EntryKey | null =
    errors.levelMinTenths || errors.levelMaxTenths
      ? "level"
      : errors.pricePerPlayerFils
        ? "price"
        : null;
  const row = (key: EntryKey) => ({
    expanded: open === key || refused === key,
    onToggle: () => setOpen((current) => (current === key ? null : key)),
  });
  const group = groupName ?? m.mobileCreateGame.review.group;
  const tracking = paymentTrackingOffered(draft.pricePerPlayer, locale);
  const ratingShown = createRatingChoiceShown({
    sport: "padel",
    hasGroup: true,
    groupVerified,
  });
  const joinMode = howPeopleJoin(draft);
  const joinLabel = howPeopleJoinChips(true, locale).find(
    (chip) => chip.value === joinMode,
  )?.label;

  return (
    <SheetMenu>
      {[
        <OptionRow
          key="level"
          label={copy.whoCanEnter}
          value={levelRangeEntryValue(draft.levelMin, draft.levelMax, locale)}
          {...row("level")}
        >
          <WhoCanEnterControls {...props} />
        </OptionRow>,
        <OptionRow
          key="price"
          label={copy.price}
          value={priceEntryValue(draft.pricePerPlayer, locale)}
          {...row("price")}
        >
          <PriceControls {...props} teamPrice={!draft.organizerMakesTeams} />
        </OptionRow>,
        <OptionRow
          key="payments"
          label={copy.payments}
          value={
            tracking && draft.trackPayments ? copy.tracked : copy.notTracked
          }
          {...row("payments")}
        >
          {tracking ? (
            <PaymentTrackingControls
              {...props}
              playersAllowed={draft.teamCount * 2}
            />
          ) : (
            <HelperNote>
              {m.mobileCreateGame.entry.paymentsNeedPrice}
            </HelperNote>
          )}
        </OptionRow>,
        <OptionRow
          key="genderTag"
          label={copy.whoItsFor}
          value={gameGenderTagLabel(draft.genderTag, locale) ?? copy.anyone}
          {...row("genderTag")}
        >
          <GenderTagChoices
            genderTag={draft.genderTag}
            onSelect={(genderTag) =>
              dispatch({ kind: "setGenderTag", genderTag })
            }
          />
          <HelperNote>{m.createGame.genderTag.help}</HelperNote>
        </OptionRow>,
        <OptionRow
          key="joining"
          label={m.createGame.joinSettings.title}
          value={
            joinSettingsSummary(createJoinSettings(draft), locale) ??
            copy.anyone
          }
          {...row("joining")}
        >
          <JoinSettingsControls {...props} />
        </OptionRow>,
        <OptionRow
          key="join"
          label={copy.howPeopleJoin}
          value={joinLabel ?? copy.anyone}
          {...row("join")}
        >
          <HowPeopleJoinControls {...props} />
        </OptionRow>,
        ratingShown ? (
          <OptionRow
            key="rating"
            label={copy.rating}
            value={
              createRatingChoice({
                groupVerified,
                rated: draft.rated,
                locale,
              }).scopeLabel
            }
            {...row("rating")}
          >
            <RatingChoices
              groupVerified={groupVerified}
              rated={draft.rated}
              onRated={(rated) => dispatch({ kind: "setRated", rated })}
            />
          </OptionRow>
        ) : null,
        series.options.length > 0 ? (
          <OptionRow
            key="series"
            label={copy.series}
            value={
              series.picked
                ? m.series.attach.review(
                    series.picked.name,
                    series.picked.edition,
                  )
                : copy.noSeries
            }
            {...row("series")}
          >
            <SeriesField
              label={copy.series}
              options={series.options}
              value={series.picked?.id ?? null}
              onChange={(seriesId) => dispatch({ kind: "setSeries", seriesId })}
              groupName={groupName ?? m.mobileGameDetails.edit.thisGroup}
            />
          </OptionRow>
        ) : null,
      ]}
    </SheetMenu>
  );
}

export function TournamentDetailsStep(props: DetailsProps) {
  const { state, errors, dispatch, groupName, picker } = props;
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  const copy = m.socialCreate;
  const venue = picker?.venues.find((item) => item.id === draft.venueId);

  return (
    <View style={{ gap: spacing.section }}>
      <StepSection
        title={m.mobileCreateGame.name.title}
        note={m.common.required}
      >
        <TextField
          accessibilityLabel={m.mobileCreateGame.name.tournamentLabel}
          value={draft.name}
          onChangeText={(name) => dispatch({ kind: "setName", name })}
          error={errors.name}
        />
      </StepSection>
      <StepSection title={copy.entry.title} note={copy.entry.allOptional}>
        <EntryRows {...props} />
        <Text size="meta" tone="muted">
          {copy.entry.hint}
        </Text>
      </StepSection>
      <StepSection title={copy.review.title}>
        <ReviewCard
          rows={socialReviewRows(
            {
              draft,
              groupName,
              venueName: venue?.name ?? null,
              venueCourtCount: venue?.courts.length ?? 0,
            },
            locale,
          )}
        />
      </StepSection>
    </View>
  );
}
