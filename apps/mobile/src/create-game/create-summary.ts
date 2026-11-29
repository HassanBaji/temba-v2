import type { CreateGameDraft } from "@repo/domain/create-game-draft";
import {
  createShapeChoosesPools,
  createSizeBounds,
  createSizeValue,
  friendlyTournamentDayLabel,
  parseCreateMatchMinutes,
  tournamentShapeOptions,
} from "@repo/domain/create-game-flow";
import { friendlyTournamentPlan } from "@repo/domain/create-game-submit";
import { createSocialReviewPlay } from "@repo/domain/create-social-summary";
import {
  formatTimeSlotLabel,
  parseRequiredGameWindow,
} from "@repo/domain/game-window";
import {
  LEVEL_BAND_SELECT_NONE,
  levelBandSelectOvr,
  type LevelBandSelectValue,
} from "@repo/domain/level-range";
import {
  formatPricePerPlayerFils,
  parseOptionalPricePerPlayerFils,
} from "@repo/domain/price-per-player";
import {
  reviewCourtsValue,
  socialCourtCount,
} from "@repo/domain/social-courts";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

export type LevelRangeSummary = {
  minimum: string;
  maximum: string;
  open: boolean;
};

/** The picked bounds: bands, or `OVR 58` on football, which still stores bands. */
export function levelRangeSummary(
  min: LevelBandSelectValue,
  max: LevelBandSelectValue,
  locale: Locale,
  sport?: string | null,
): LevelRangeSummary {
  const messages = messagesFor(locale);
  const unsetBound = messages.mobileCreateGame.levelRange.any;
  const boundLabel = (value: LevelBandSelectValue, bound: "min" | "max") => {
    if (value === LEVEL_BAND_SELECT_NONE) {
      return unsetBound;
    }
    if (sport !== "football") {
      return value;
    }
    const ovr = levelBandSelectOvr(value, bound);
    return ovr == null ? unsetBound : messages.level.ovr(ovr);
  };
  return {
    minimum: boundLabel(min, "min"),
    maximum: boundLabel(max, "max"),
    open: min === LEVEL_BAND_SELECT_NONE && max === LEVEL_BAND_SELECT_NONE,
  };
}

type SocialDraft = Pick<
  CreateGameDraft,
  | "day"
  | "startTime"
  | "finishTime"
  | "teamCount"
  | "tournamentShape"
  | "poolCount"
  | "qualifiersPerPool"
  | "matchMinutes"
>;

/**
 * What the step 3 card, the header and the review read from a Social's draft.
 * A Game length that is unset or not yet valid reads as none, and so does a
 * window step 2 has not completed.
 */
export function createSocialInput(
  draft: SocialDraft,
  venueCourtCount: number,
  locale: Locale,
) {
  const minutes = parseCreateMatchMinutes(draft.matchMinutes, locale);
  const window = parseRequiredGameWindow(
    draft.day,
    draft.startTime,
    draft.finishTime,
  );
  return {
    plan: friendlyTournamentPlan(draft),
    tournamentShape: draft.tournamentShape,
    teamCount: draft.teamCount,
    venueCourtCount,
    matchMinutes: minutes.ok ? minutes.minutes : null,
    window:
      window && window.windowEnd.getTime() > window.windowStart.getTime()
        ? window
        : null,
  };
}

/** `"Sun 29 Nov, 3:30 PM to 7:00 PM"`, or null until the day and both times are picked. */
export function socialWhenValue(
  draft: Pick<CreateGameDraft, "day" | "startTime" | "finishTime">,
  locale: Locale,
) {
  const day = friendlyTournamentDayLabel(draft.day, locale);
  if (!day || !draft.startTime || !draft.finishTime) {
    return null;
  }
  return messagesFor(locale).socialCreate.review.whenValue(
    day,
    formatTimeSlotLabel(draft.startTime, locale),
    formatTimeSlotLabel(draft.finishTime, locale),
  );
}

/** The value on the "Who can enter" row. */
export function levelRangeEntryValue(
  min: LevelBandSelectValue,
  max: LevelBandSelectValue,
  locale: Locale,
) {
  const m = messagesFor(locale).socialCreate.entry;
  if (min === LEVEL_BAND_SELECT_NONE && max === LEVEL_BAND_SELECT_NONE) {
    return m.anyone;
  }
  if (max === LEVEL_BAND_SELECT_NONE) {
    return m.levelFrom(min);
  }
  if (min === LEVEL_BAND_SELECT_NONE) {
    return m.levelUpTo(max);
  }
  return m.levelRange(min, max);
}

/** The value on the "Price per player" row; text that is not an amount reads as typed. */
export function priceEntryValue(price: string, locale: Locale) {
  const m = messagesFor(locale).socialCreate.entry;
  const parsed = parseOptionalPricePerPlayerFils(price, locale);
  if (!parsed.ok) {
    return price.trim();
  }
  if (parsed.fils == null) {
    return m.notSet;
  }
  return parsed.fils === 0
    ? m.free
    : (formatPricePerPlayerFils(parsed.fils, locale) ?? m.notSet);
}

export type SocialReviewRow = { label: string; value: string };

/** The review on a Social's last step: where, when, the format, its size and what the day holds. */
export function socialReviewRows(
  input: {
    draft: SocialDraft &
      Pick<CreateGameDraft, "courtIds" | "organizerMakesTeams">;
    groupName: string | null;
    venueName: string | null;
    venueCourtCount: number;
  },
  locale: Locale,
): SocialReviewRow[] {
  const { draft, venueCourtCount } = input;
  const m = messagesFor(locale).socialCreate.review;
  const social = createSocialInput(draft, venueCourtCount, locale);
  const shape = tournamentShapeOptions(locale).find(
    (option) => option.id === draft.tournamentShape,
  );
  const format = shape?.title ?? m.format;
  const size = createSizeValue(draft.tournamentShape, draft.teamCount);
  const players = createSizeBounds(draft.tournamentShape).unit === "players";
  const play = createSocialReviewPlay(social, locale);
  const when = socialWhenValue(draft, locale);
  return [
    { label: m.group, value: input.groupName ?? m.group },
    { label: m.venue, value: input.venueName ?? m.venue },
    ...(when ? [{ label: m.when, value: when }] : []),
    {
      label: m.format,
      value: createShapeChoosesPools(draft.tournamentShape)
        ? m.groupsValue(
            format,
            social.plan.sizing?.poolCount ?? draft.poolCount,
          )
        : format,
    },
    {
      label: players ? m.players : m.teams,
      value:
        players || draft.organizerMakesTeams ? m.alone(size) : m.inPairs(size),
    },
    {
      label: m.courts,
      value: reviewCourtsValue(
        socialCourtCount(social),
        draft.courtIds.length,
        locale,
      ),
    },
    ...(play.gameLength
      ? [{ label: m.gameLength, value: play.gameLength }]
      : []),
    { label: m.play, value: play.play },
  ];
}
