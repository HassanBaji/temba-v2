import {
  createRatingChoice,
  createRatingChoiceShown,
} from "@repo/domain/create-game-flow";
import type { Sport } from "@repo/domain/sport";
import { View } from "react-native";

import { useLocale } from "../i18n/locale-provider";
import { ChoiceCard } from "../primitives/choice-card";
import { HelperNote, StepSection } from "./step-section";

export function RatingField({
  groupVerified,
  sport,
  rated,
  onRated,
}: {
  groupVerified: boolean;
  sport?: Sport;
  rated: boolean;
  onRated: (rated: boolean) => void;
}) {
  const locale = useLocale();
  if (
    !createRatingChoiceShown({
      sport: sport ?? "padel",
      hasGroup: true,
      groupVerified,
    })
  ) {
    return null;
  }
  const choice = createRatingChoice({ groupVerified, rated, locale, sport });
  return (
    <StepSection title={choice.title}>
      <RatingChoices
        groupVerified={groupVerified}
        sport={sport}
        rated={rated}
        onRated={onRated}
      />
    </StepSection>
  );
}

/** Rated or Unrated and what the pick means, without a section around them. */
export function RatingChoices({
  groupVerified,
  sport,
  rated,
  onRated,
}: {
  groupVerified: boolean;
  sport?: Sport;
  rated: boolean;
  onRated: (rated: boolean) => void;
}) {
  const locale = useLocale();
  const choice = createRatingChoice({ groupVerified, rated, locale, sport });
  return (
    <>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {choice.options.map((option) => (
          <ChoiceCard
            key={String(option.rated)}
            role="radio"
            variant="card"
            selected={rated === option.rated}
            title={option.label}
            description={option.description ?? undefined}
            onPress={() => onRated(option.rated)}
          />
        ))}
      </View>
      <HelperNote>{choice.note}</HelperNote>
    </>
  );
}
