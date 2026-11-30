import { spacing } from "@repo/design-tokens";
import {
  createShapeChoosesPools,
  createSizeBounds,
  createSizeValue,
  friendlyTournamentGroupsLine,
  tournamentShapeOptions,
  type CreateVenuePicker,
} from "@repo/domain/create-game-flow";
import { createSocialSummary } from "@repo/domain/create-social-summary";
import { socialCourtsCard } from "@repo/domain/social-courts";
import { qualifiersConsequenceLine } from "@repo/domain/tournament-knockout";
import { maxPoolCount } from "@repo/domain/tournament-sizing";
import { View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { ChoiceCard } from "../primitives/choice-card";
import { FieldError, StepperRow } from "./chips";
import { CourtCountCard } from "./court-count-card";
import { createSocialInput } from "./create-summary";
import { GameLengthField } from "./game-length-field";
import { SocialSummaryCard } from "./social-summary-card";
import type { StepProps } from "./step-props";
import { HelperNote, StepSection } from "./step-section";

/**
 * A Social's step 3: the format, then its size asked once in the unit the
 * format counts, with the Court count worked out under it (ADR-0117).
 */
export function SocialFormatStep({
  state,
  errors,
  dispatch,
  picker,
}: StepProps & { picker: CreateVenuePicker | null }) {
  const { draft } = state;
  const locale = useLocale();
  const m = useMessages();
  const copy = m.mobileCreateGame.when;
  const sizeCopy = m.socialCreate.size;
  const shape = draft.tournamentShape;
  const venueCourts =
    picker?.venues.find((venue) => venue.id === draft.venueId)?.courts ?? [];
  const venueCourtCount = venueCourts.length;
  const social = createSocialInput(draft, venueCourtCount, locale);
  const { sizing, qualifiersRange, poolKnockoutTree } = social.plan;
  const bounds = createSizeBounds(shape);
  const size = createSizeValue(shape, draft.teamCount);
  const players = bounds.unit === "players";
  const sizeTitle = players ? sizeCopy.playersTitle : sizeCopy.teamsTitle;
  const summary = createSocialSummary(social, locale);

  return (
    <View style={{ gap: spacing.section }}>
      <StepSection title={m.createGame.tournamentFormat}>
        <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
          {tournamentShapeOptions(locale)
            // King of the court and Americano run on the web App only for
            // now (ADR-0087, ADR-0094).
            .filter(
              (option) =>
                option.id !== "king_of_the_court" && option.id !== "americano",
            )
            .map((option) => (
              <ChoiceCard
                key={option.id}
                role="radio"
                variant="row"
                title={option.title}
                description={option.description}
                selected={shape === option.id}
                onPress={() =>
                  dispatch({
                    kind: "setShape",
                    shape: option.id,
                    venueCourtCount,
                  })
                }
              />
            ))}
        </View>
      </StepSection>

      <StepSection title={sizeTitle}>
        <StepperRow
          label={sizeTitle}
          value={size}
          unit={players ? sizeCopy.playersUnit(size) : sizeCopy.teamsUnit(size)}
          min={bounds.min}
          max={bounds.max}
          step={bounds.step}
          onChange={(next) =>
            dispatch({ kind: "setSize", size: next, venueCourtCount })
          }
          decreaseLabel={players ? sizeCopy.fewerPlayers : sizeCopy.fewerTeams}
          increaseLabel={players ? sizeCopy.morePlayers : sizeCopy.moreTeams}
        />
        <FieldError message={errors.teamCount} />
        <CourtCountCard
          card={socialCourtsCard(
            {
              tournamentShape: shape,
              teamCount: draft.teamCount,
              venueCourtCount,
            },
            locale,
          )}
          courts={venueCourts}
          namedCourtIds={draft.courtIds}
          onToggle={(courtId) =>
            dispatch({ kind: "toggleNamedCourt", courtId, venueCourtCount })
          }
          error={errors.courtIds}
        />
      </StepSection>

      {createShapeChoosesPools(shape) ? (
        <StepSection title={copy.groups}>
          <StepperRow
            label={copy.groups}
            value={draft.poolCount}
            unit={copy.groupUnit(draft.poolCount)}
            min={1}
            max={maxPoolCount(draft.teamCount)}
            step={1}
            onChange={(poolCount) =>
              dispatch({ kind: "setPoolCount", poolCount })
            }
            decreaseLabel={copy.fewerGroups}
            increaseLabel={copy.moreGroups}
          />
          {sizing ? (
            <HelperNote>
              {friendlyTournamentGroupsLine(sizing, locale)}
            </HelperNote>
          ) : null}
          {sizing?.uneven ? (
            <HelperNote>{m.createGame.unevenGroups}</HelperNote>
          ) : null}
          <FieldError message={errors.poolCount} />
        </StepSection>
      ) : null}

      {social.plan.groupsThenKnockout && qualifiersRange ? (
        <StepSection title={copy.intoKnockout}>
          <StepperRow
            label={copy.intoKnockout}
            value={draft.qualifiersPerPool}
            unit={copy.perGroupUnit}
            min={qualifiersRange.min}
            max={qualifiersRange.max}
            step={1}
            onChange={(qualifiersPerPool) =>
              dispatch({ kind: "setQualifiers", qualifiersPerPool })
            }
            decreaseLabel={copy.fewerIntoKnockout}
            increaseLabel={copy.moreIntoKnockout}
          />
          {poolKnockoutTree ? (
            <HelperNote>
              {qualifiersConsequenceLine(poolKnockoutTree, locale)}
            </HelperNote>
          ) : null}
          <FieldError message={errors.qualifiersPerPool} />
        </StepSection>
      ) : null}

      {social.plan.kingOfTheCourt ? null : (
        <StepSection
          title={m.socialCreate.gameLength.title}
          note={m.socialCreate.gameLength.optional}
        >
          <GameLengthField
            value={draft.matchMinutes}
            onChange={(minutes) =>
              dispatch({ kind: "setMatchMinutes", minutes })
            }
            error={errors.matchMinutes}
          />
        </StepSection>
      )}

      {summary ? <SocialSummaryCard summary={summary} /> : null}
    </View>
  );
}
