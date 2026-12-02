import {
  isPublicGameDraft,
  type CreateGroupOption,
  type CreateVenuePicker,
} from "@repo/domain/create-game-flow";
import {
  createAudienceHeading,
  createDraftAudience,
} from "@repo/domain/game-audience";
import type { Locale } from "@repo/i18n/locale";
import { View } from "react-native";

import type { Slot } from "../home/home-model";
import { FormErrorSummary } from "../auth/form-error-summary";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { Button } from "../primitives/button";
import { Skeleton } from "../primitives/skeleton";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import {
  createEntryHeader,
  friendlyGameTimeHeader,
  socialSizeHeader,
  stepHeader,
  type StepHeaderText,
} from "./create-header";
import type { CreateAction, CreateState, FieldErrors } from "./create-model";
import {
  FootballDetailsStep,
  GameDetailsStep,
  TournamentDetailsStep,
  type CreateSeries,
} from "./details-step";
import { SocialFormatStep } from "./format-step";
import { StepFooter, StepShell } from "./step-shell";
import { TypeStep } from "./type-step";
import { GameWhenStep } from "./when-step";
import { groupLabel } from "./group-field";
import { WhereStep } from "./where-step";

export type CreateViewProps = {
  state: CreateState;
  now: Date;
  errors: FieldErrors;
  formMessage: string | null;
  groups: Slot<CreateGroupOption[]>;
  picker: Slot<CreateVenuePicker> | null;
  series: CreateSeries;
  pending: boolean;
  /** Only an Operator is offered a Public Game (ADR-0122). */
  operator?: boolean;
  /** The Group the flow was started inside, when it was. */
  fromGroupId?: string;
  dispatch: (action: CreateAction) => void;
  onBack: () => void;
  onContinue: () => void;
  onCancel: () => void;
  onRetry: () => void;
  refreshing?: boolean;
  onRefresh?: () => void;
  initialVenueSheetQuery?: string;
  children?: React.ReactNode;
};

function laterStepHeader({
  state,
  audienceTitle,
  groupName,
  venueName,
  courtName,
  venueCourtCount,
  locale,
}: {
  state: CreateState;
  audienceTitle: string;
  groupName: string | null;
  venueName: string | null;
  courtName: string | null;
  venueCourtCount: number;
  locale: Locale;
}): StepHeaderText {
  const { draft, type } = state;
  if (type !== "friendly_tournament") {
    return friendlyGameTimeHeader({
      day: draft.day,
      startTime: draft.startTime,
      finishTime: draft.finishTime,
      groupName,
      venueName,
      courtName,
      audienceTitle,
      locale,
    });
  }
  return socialSizeHeader({
    tournamentShape: draft.tournamentShape,
    teamCount: draft.teamCount,
    venueCourtCount,
    day: draft.day,
    startTime: draft.startTime,
    finishTime: draft.finishTime,
    venueName,
    locale,
  });
}

export function CreateView(props: CreateViewProps) {
  const { state, groups, picker } = props;
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  const copy = m.mobileCreateGame;
  const shell = {
    refreshing: props.refreshing,
    onRefresh: props.onRefresh,
  };
  const publicGame = isPublicGameDraft(draft);
  const operator = props.operator ?? false;

  if (groups.status !== "ready" || (groups.value.length === 0 && !publicGame)) {
    return (
      <StepShell step={null} header={createEntryHeader(locale)} {...shell}>
        {props.children}
        {groups.status === "loading" ? (
          <View style={{ gap: 12 }}>
            <Skeleton height={120} />
            <Skeleton height={56} />
            <Skeleton height={56} />
          </View>
        ) : groups.status === "error" ? (
          <Surface accessibilityRole="alert" style={{ gap: 8 }}>
            <Text size="lead" weight="semibold">
              {copy.group.loadFailedTitle}
            </Text>
            <Text size="meta" tone="muted">
              {groups.message}
            </Text>
            <Button
              label={m.common.tryAgain}
              variant="outline"
              onPress={props.onRetry}
            />
          </Surface>
        ) : (
          <Surface style={{ gap: 8 }}>
            <Text size="lead" weight="semibold">
              {copy.group.noneTitle}
            </Text>
            <Text size="meta" tone="muted">
              {copy.group.noneBody}
            </Text>
            {operator ? (
              <Button
                label={m.rating.publicGame.createAction}
                onPress={() => {
                  props.dispatch({ kind: "selectType", type: "friendly_game" });
                  props.dispatch({ kind: "choosePublic" });
                  props.dispatch({ kind: "setStep", step: 2 });
                }}
              />
            ) : null}
            <Button
              label={m.common.back}
              variant="outline"
              onPress={props.onCancel}
            />
          </Surface>
        )}
      </StepShell>
    );
  }

  const selectedGroup = groups.value.find(
    (group) => group.id === draft.groupId,
  );
  const groupName = selectedGroup
    ? groupLabel(selectedGroup, locale)
    : publicGame
      ? m.rating.publicGame.label
      : null;
  const groupVerified = selectedGroup?.verified ?? false;
  const fromGroup =
    selectedGroup !== undefined && selectedGroup.id === props.fromGroupId;
  const heading = createAudienceHeading(
    {
      audience: createDraftAudience(draft),
      fromGroup:
        fromGroup && groupName
          ? { name: groupName, venueName: selectedGroup.venueName }
          : null,
    },
    locale,
  );
  const pickerData = picker?.status === "ready" ? picker.value : null;
  const venue = pickerData?.venues.find((item) => item.id === draft.venueId);
  const courtName =
    state.type !== "friendly_tournament" && draft.courtId !== "none"
      ? (venue?.courts.find((item) => item.id === draft.courtId)?.name ?? null)
      : null;
  const step = {
    state,
    now: props.now,
    errors: props.errors,
    dispatch: props.dispatch,
  };
  const emptyCatalog =
    state.step === 2 &&
    pickerData !== null &&
    !pickerData.locked &&
    pickerData.venues.length === 0;
  const summary =
    props.formMessage ??
    (emptyCatalog
      ? publicGame
        ? m.publicGames.venue.noneForSport(
            m.common[state.sport].toLocaleLowerCase(locale),
          )
        : copy.venue.noneLive
      : null) ??
    (picker?.status === "error" ? picker.message : null);
  const header =
    stepHeader(state, { heading }, locale) ??
    laterStepHeader({
      state,
      audienceTitle: heading.title,
      groupName,
      venueName: venue?.name ?? null,
      courtName,
      venueCourtCount: venue?.courts.length ?? 0,
      locale,
    });

  return (
    <StepShell
      step={state.step}
      header={header}
      onBack={props.onBack}
      footer={
        state.step === 1 ? undefined : (
          <StepFooter
            state={state}
            pending={props.pending}
            onContinue={props.onContinue}
            onCancel={props.onCancel}
          />
        )
      }
      {...shell}
    >
      {props.children}
      <FormErrorSummary message={summary} />
      {state.step === 1 ? <TypeStep {...step} /> : null}
      {state.step === 2 ? (
        <WhereStep
          {...step}
          groups={groups.value}
          picker={picker}
          operator={operator}
          fromGroupId={props.fromGroupId}
          initialVenueSheetQuery={props.initialVenueSheetQuery}
        />
      ) : null}
      {state.step === 3 ? (
        state.type === "friendly_tournament" ? (
          <SocialFormatStep {...step} picker={pickerData} />
        ) : (
          <GameWhenStep {...step} />
        )
      ) : null}
      {state.step === 4 ? (
        state.type === "friendly_tournament" ? (
          <TournamentDetailsStep
            {...step}
            groupName={groupName}
            groupVerified={groupVerified}
            picker={pickerData}
            series={props.series}
          />
        ) : state.sport === "football" ? (
          <FootballDetailsStep
            {...step}
            groupName={groupName}
            groupVerified={groupVerified}
            picker={pickerData}
            series={props.series}
          />
        ) : (
          <GameDetailsStep
            {...step}
            groupName={groupName}
            groupVerified={groupVerified}
            picker={pickerData}
            series={props.series}
          />
        )
      ) : null}
    </StepShell>
  );
}
