import { radii, sizes } from "@repo/design-tokens";
import {
  CHALLENGE_NOTE_MAX,
  challengeFormatHelp,
  challengeLevelHint,
  challengeNoteCount,
  challengeRosterHint,
  type ChallengeNudgeView,
} from "@repo/domain/challenge-form";
import {
  requestFormatOptions,
  requestFormTeam,
  requestLevelChips,
  requestStartsAt,
  requestTeamChoices,
  requestVenueChoices,
  type RequestFormOptions,
  type RequestFormProblems,
  type RequestFormState,
  type RequestReviewRow,
  type RequestReviewRowKey,
} from "@repo/domain/challenge-request-form";
import { formatGameStart } from "@repo/domain/format-game-start";
import type { AssignableDisplayLevelBand } from "@repo/domain/level-bands";
import { Plus, Send } from "lucide-react-native";
import { Fragment } from "react";
import { Pressable, Switch, View } from "react-native";

import { useLocale, useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { ChoiceCard } from "../primitives/choice-card";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { TextField } from "../primitives/text-field";
import { useColors } from "../theme/theme-provider";
import {
  RequestFormChip,
  RequestFormGrid,
  RequestFormHeader,
  RequestFormSection,
  RequestFormTeamCard,
} from "./request-form-parts";
import { showsTeamChoice } from "./requests-model";

const SLOT_HEIGHT = 40;
const LEAD_TOP = 6;
const ROW_PADDING = { paddingVertical: 13, paddingHorizontal: 16 } as const;
/** Rows whose value is a sentence: it runs under its label, not beside it. */
const SENTENCE_ROWS: readonly RequestReviewRowKey[] = [
  "note",
  "rematch",
  "next",
];

export type RequestFormProps = {
  options: RequestFormOptions;
  state: RequestFormState;
  /** Empty until the first try to send. */
  problems: RequestFormProblems;
  onBack: () => void;
  onTeam: (teamId: string) => void;
  onSideSize: (sideSize: number) => void;
  onVenue: (venueId: string) => void;
  onWhen: () => void;
  onLevel: (band: AssignableDisplayLevelBand) => void;
  onNote: (note: string) => void;
};

/** The one start asked for: the picked day and time, or the dashed box that opens the picker. */
function StartSlot({
  label,
  placeholder,
  onPress,
}: {
  label: string | null;
  placeholder: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? placeholder}
      onPress={onPress}
      style={({ pressed }) => ({
        alignSelf: "flex-start",
        height: SLOT_HEIGHT,
        paddingHorizontal: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderRadius: radii.md,
        borderWidth: hairline,
        borderStyle: label ? "solid" : "dashed",
        borderColor: label ? colors.ink : colors.inputBorder,
        backgroundColor: pressed ? colors.wash : colors.paper,
      })}
    >
      {label ? (
        <Text size="meta" weight="semibold">
          {label}
        </Text>
      ) : (
        <>
          <Plus size={sizes.iconRow - 2} color={colors.muted} />
          <Text size="meta" tone="muted">
            {placeholder}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/**
 * The request: the Team when there is a choice, the Format on football, one
 * Venue, one start, the Level wanted and a line.
 */
export function RequestForm(props: RequestFormProps) {
  const m = useMessages();
  const locale = useLocale();
  const copy = m.challengeRequest.form;
  const { state, options, problems } = props;
  const { sport } = state;
  const team = requestFormTeam(state, options);
  const teams = requestTeamChoices(state, options, locale);
  const formats = requestFormatOptions(state, options, locale);
  const venues = requestVenueChoices(state, options);
  const startsAt = requestStartsAt(state);
  const teamProblem = teams.some((choice) => choice.line === problems.team)
    ? undefined
    : problems.team;
  return (
    <>
      <View>
        <RequestFormHeader title={copy.title} onBack={props.onBack} />
        <Text size="meta" tone="muted" style={{ marginTop: LEAD_TOP }}>
          {copy.lead[sport]}
        </Text>
      </View>

      {showsTeamChoice(teams) ? (
        <RequestFormSection title={copy.team[sport]} error={teamProblem}>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={copy.team[sport]}
            style={{ gap: 8 }}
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
                onPress={() => props.onTeam(choice.value)}
              />
            ))}
          </View>
        </RequestFormSection>
      ) : null}

      {team && formats.length > 0 ? (
        <RequestFormSection
          title={copy.format}
          hint={challengeRosterHint(team.rosterCount, locale)}
          error={problems.format}
        >
          <View style={{ gap: 8 }}>
            <RequestFormGrid label={copy.format} columns={3}>
              {formats.map((option) => (
                <RequestFormChip
                  key={option.value}
                  label={option.label}
                  accessibilityLabel={option.accessibilityLabel}
                  selected={option.selected}
                  disabled={option.disabled}
                  onPress={() => props.onSideSize(option.value)}
                />
              ))}
            </RequestFormGrid>
            <Text size="eyebrow" tone="muted">
              {challengeFormatHelp(team, state.sideSize, locale)}
            </Text>
          </View>
        </RequestFormSection>
      ) : null}

      <RequestFormSection title={copy.venue} error={problems.venue}>
        {venues.length > 0 ? (
          <Surface padded={false} radius="card" style={{ overflow: "hidden" }}>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={copy.venue}
            >
              {venues.map((venue, index) => (
                <Fragment key={venue.value}>
                  {index > 0 ? <Hairline /> : null}
                  <ChoiceCard
                    variant="row"
                    role="radio"
                    selected={venue.selected}
                    title={venue.label}
                    description={venue.detail ?? undefined}
                    onPress={() => props.onVenue(venue.value)}
                  />
                </Fragment>
              ))}
            </View>
          </Surface>
        ) : null}
      </RequestFormSection>

      <RequestFormSection title={copy.rows.when} error={problems.when}>
        <StartSlot
          label={startsAt ? formatGameStart(startsAt, locale) : null}
          placeholder={copy.pickWhen}
          onPress={props.onWhen}
        />
      </RequestFormSection>

      <RequestFormSection
        title={copy.level}
        hint={challengeLevelHint(state, locale, sport)}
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
              ltr
              label={chip.label}
              accessibilityLabel={chip.accessibilityLabel}
              selected={chip.selected}
              onPress={() => props.onLevel(chip.value)}
            />
          ))}
        </RequestFormGrid>
      </RequestFormSection>

      <RequestFormSection title={copy.note} error={problems.note}>
        <View style={{ gap: 6 }}>
          <TextField
            accessibilityLabel={copy.note}
            value={state.note}
            onChangeText={props.onNote}
            maxLength={CHALLENGE_NOTE_MAX}
            multiline
          />
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <Text size="eyebrow" tone="muted">
              {copy.noteShown}
            </Text>
            <Text size="eyebrow" tone="muted">
              {challengeNoteCount(state.note, locale)}
            </Text>
          </View>
        </View>
      </RequestFormSection>
    </>
  );
}

/** The Rematch question and its switch; which Team when the asking Team has played several. */
function NudgeRow({
  nudge,
  onNudge,
}: {
  nudge: ChallengeNudgeView;
  onNudge: (teamId: string | null) => void;
}) {
  const colors = useColors();
  const text = `${nudge.before}${nudge.teamName}${nudge.after}`;
  return (
    <View
      style={{
        gap: 12,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: radii.card,
        borderWidth: hairline,
        borderColor: colors.rule,
        backgroundColor: colors.paper,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Send size={18} color={colors.ink} style={mirrorInRtl} />
        <Text size="meta" tone="muted" style={{ flex: 1 }}>
          {nudge.before}
          <Text size="meta" weight="semibold">
            {nudge.teamName}
          </Text>
          {nudge.after}
        </Text>
        <Switch
          accessibilityLabel={text}
          value={nudge.on}
          onValueChange={(on) => onNudge(on ? nudge.firstTeamId : null)}
          trackColor={{ false: colors.rule, true: colors.ink }}
          thumbColor={nudge.on ? colors.paper : colors.onControl}
          ios_backgroundColor={colors.rule}
        />
      </View>
      {nudge.on && nudge.options.length > 1 ? (
        <RequestFormGrid label={nudge.teamsLabel} columns={2}>
          {nudge.options.map((option) => (
            <RequestFormChip
              key={option.value}
              label={option.label}
              selected={option.value === nudge.selected}
              onPress={() => onNudge(option.value)}
            />
          ))}
        </RequestFormGrid>
      ) : null}
    </View>
  );
}

/** The review before "Send to Temba": what is asked, row by row, then the Rematch question. */
export function RequestReview({
  rows,
  nudge,
  onNudge,
  formError,
  onBack,
}: {
  rows: readonly RequestReviewRow[];
  nudge: ChallengeNudgeView | null;
  onNudge: (teamId: string | null) => void;
  formError: string | null;
  onBack: () => void;
}) {
  const m = useMessages();
  const copy = m.challengeRequest.form;
  return (
    <>
      <RequestFormHeader title={copy.review} onBack={onBack} />
      <Surface padded={false} radius="card" style={{ overflow: "hidden" }}>
        {rows.map((row, index) => (
          <Fragment key={row.key}>
            {index > 0 ? <Hairline /> : null}
            <View
              accessible
              accessibilityLabel={m.mobileTournament.infoRow(
                row.label,
                row.value,
              )}
              style={
                SENTENCE_ROWS.includes(row.key)
                  ? { ...ROW_PADDING, gap: 4 }
                  : {
                      ...ROW_PADDING,
                      flexDirection: "row",
                      justifyContent: "space-between",
                      gap: 16,
                    }
              }
            >
              <Text tone="muted">{row.label}</Text>
              {SENTENCE_ROWS.includes(row.key) ? (
                <Text>{row.value}</Text>
              ) : (
                <Text style={{ flexShrink: 1, textAlign: "right" }}>
                  {row.value}
                </Text>
              )}
            </View>
          </Fragment>
        ))}
      </Surface>
      {nudge ? <NudgeRow nudge={nudge} onNudge={onNudge} /> : null}
      {formError ? (
        <Text size="meta" weight="medium" accessibilityRole="alert">
          {formError}
        </Text>
      ) : null}
    </>
  );
}
