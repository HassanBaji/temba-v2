import { radii, spacing } from "@repo/design-tokens";
import {
  isPublicGameDraft,
  publicGameOffered,
} from "@repo/domain/create-game-flow";
import { courtFace } from "@repo/domain/court-sport-copy";
import { createDraftAudience } from "@repo/domain/game-audience";
import { View } from "react-native";

import { useMessages } from "../i18n/locale-provider";
import { Hatch } from "../primitives/hatch";
import { Text } from "../primitives/text";
import {
  AudienceFacts,
  AudienceField,
  ShowInPublicCard,
} from "./audience-field";
import { ChipGrid, FieldError } from "./chips";
import { GroupField, PublicGameSportField } from "./group-field";
import type { StepProps, WhereData } from "./step-props";
import { StepSection } from "./step-section";
import { VenueField } from "./venue-field";
import { DayAndStart, SocialFinish } from "./when-step";

const COURT_COLUMNS = 3;
const COURT_CELL_HEIGHT = 44;

/**
 * Step 2. A Game says who it is for (ADR-0122), then picks its place and,
 * optionally, one Court. A Social picks its place and its day, start and
 * finish: its Courts are worked out from its size on the next step
 * (ADR-0117).
 */
export function WhereStep(
  props: StepProps & WhereData & { initialVenueSheetQuery?: string },
) {
  const {
    state,
    errors,
    dispatch,
    groups,
    picker,
    operator,
    fromGroupId,
    initialVenueSheetQuery,
  } = props;
  const { draft } = state;
  const tournament = state.type === "friendly_tournament";
  const m = useMessages();
  const copy = m.mobileCreateGame;
  const pitch = courtFace(state.sport) === "pitch";
  const courtTitle = pitch ? copy.court.pitchTitle : copy.court.courtTitle;
  const pickerData = picker?.status === "ready" ? picker.value : null;
  const venues = pickerData?.venues ?? [];
  const selectedVenue = venues.find((venue) => venue.id === draft.venueId);
  const courts = selectedVenue?.courts ?? [];
  const publicGame = isPublicGameDraft(draft);
  const audience = createDraftAudience(draft);
  const selectedGroup = groups.find((group) => group.id === draft.groupId);
  const fromGroup =
    fromGroupId !== undefined && selectedGroup?.id === fromGroupId;
  const audienceOffered = publicGameOffered(state.type, {
    operator,
    fromGroup,
  });

  return (
    <View style={{ gap: spacing.section }}>
      {audienceOffered ? (
        <AudienceField
          audience={audience}
          partnerVenue={publicGame ? (selectedVenue?.isPartner ?? null) : null}
          onGroup={() => dispatch({ kind: "chooseGroupGame" })}
          onPublic={() => dispatch({ kind: "choosePublic" })}
        />
      ) : null}

      {publicGame ? (
        <PublicGameSportField
          sport={state.sport}
          onSport={(sport) => dispatch({ kind: "setPublicSport", sport })}
        />
      ) : (
        <GroupField
          groups={groups}
          groupId={draft.groupId}
          error={errors.groupId}
          fromGroup={fromGroup}
          onSelect={(groupId) =>
            dispatch({
              kind: "setGroup",
              groupId,
              sport: groups.find((group) => group.id === groupId)?.sport,
            })
          }
        >
          {selectedGroup?.verified ? (
            <ShowInPublicCard
              shown={draft.isPublic}
              newPlayersAsk={draft.newPlayersAsk}
              onShown={(shown) => dispatch({ kind: "showInPublic", shown })}
              onNewPlayersAsk={(asks) =>
                dispatch({ kind: "setNewPlayersAsk", asks })
              }
            />
          ) : null}
          {selectedGroup && !audienceOffered ? (
            <AudienceFacts audience={audience} />
          ) : null}
        </GroupField>
      )}

      <VenueField
        unlocked={Boolean(draft.groupId) || publicGame}
        publicGame={publicGame}
        picker={picker}
        venueId={draft.venueId}
        manyCourts={tournament}
        sport={state.sport}
        error={errors.venueId}
        initialSheetQuery={initialVenueSheetQuery}
        onSelect={(venueId) => dispatch({ kind: "setVenue", venueId })}
      />

      {tournament ? (
        <>
          <DayAndStart {...props} />
          <SocialFinish {...props} />
        </>
      ) : (
        <StepSection
          title={courtTitle}
          note={m.common.optional}
          locked={!selectedVenue}
        >
          {!selectedVenue ? (
            <CourtPlaceholders columns={COURT_COLUMNS} />
          ) : courts.length === 0 ? (
            <Text size="meta" tone="muted">
              {pitch
                ? copy.court.venueHasNoPitches
                : copy.court.venueHasNoCourts}
            </Text>
          ) : (
            <>
              <ChipGrid
                label={courtTitle}
                columns={COURT_COLUMNS}
                chips={[
                  {
                    value: "none",
                    label: m.common.none,
                    accessibilityLabel: pitch
                      ? copy.court.noPitch
                      : copy.court.noCourt,
                  },
                  ...courts.map((court) => ({
                    value: court.id,
                    label: court.name,
                  })),
                ]}
                isSelected={(id) => draft.courtId === id}
                onSelect={(courtId) => dispatch({ kind: "setCourt", courtId })}
              />
              <Text size="meta" tone="muted">
                {pitch
                  ? copy.court.settlePitchAtVenue
                  : copy.court.settleCourtAtVenue}
              </Text>
            </>
          )}
          <FieldError message={errors.courtId} />
        </StepSection>
      )}
    </View>
  );
}

function CourtPlaceholders({ columns }: { columns: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{ flexDirection: "row", gap: 8 }}
    >
      {Array.from({ length: columns }, (_, index) => (
        <View key={index} style={{ flex: 1, height: COURT_CELL_HEIGHT }}>
          <Hatch radius={radii.md} />
        </View>
      ))}
    </View>
  );
}
