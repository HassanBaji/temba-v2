import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { shortName } from "./football-board";
import { formatOvr, formatOvrDelta } from "./football-ovr";
import { formatDayMonth, formatGameDay } from "./format-game-start";
import { gameFormatLabel } from "./game-format-label";
import { groupDisplayName } from "./group-join";
import { displayLabelFromStoredBand, type LevelBand } from "./level-bands";
import { type LevelOverrideReason } from "./level-slider";
import { formatMarksClose, isMarkKind, markName } from "./marks";
import { formatTierPoints } from "./group-members-table";
import { productDaysBetween, zonedParts } from "./product-timezone";
import { isTierBand, tierBandLabel } from "./tier-bands";
import { formatTierDelta } from "./tier-adjust";
import { shortAge } from "./score-reminders";
import { isSport, sportLabel } from "./sport";

export type NotificationTitlePart = { text: string; strong: boolean };

export type NotificationCopy = {
  title: NotificationTitlePart[];
  subline: string | null;
};

export type NotificationCopyInput = {
  type: string;
  audience: string;
  viaWaitlist?: boolean;
  actor: { name: string } | null;
  partner?: { name: string } | null;
  team?: { name: string | null } | null;
  /**
   * The Challenge the row is about; `posted` when an Operator posted it
   * (ADR-0125). `id` is listed so a row that carries only the id still fits.
   */
  challenge?: { id?: string; posted?: boolean } | null;
  group: { name: string | null } | null;
  game?: NotificationGame | null;
  gameCount?: number | null;
  levelSet?: NotificationLevelSet | null;
  tier?: NotificationTier | null;
  ovrMove?: NotificationOvrMove | null;
  levelCheckMove?: NotificationLevelCheckMove | null;
  placeAward?: NotificationPlaceAward | null;
  dispute?: NotificationDispute | null;
  levelDispute?: NotificationDispute | null;
  scoreNote?: NotificationScoreNote | null;
  markKind?: string | null;
  /** The recipient is the actor, as on the MVP's own `mvp_decided` row. */
  actorIsRecipient?: boolean;
};

type NotificationLevelSet = {
  /** The one-decimal Level on padel, the whole OVR on football. */
  level: string;
  levelBand: LevelBand;
  /** Football reads `OVR 72`, with no band (ADR-0087). */
  sport?: string | null;
};

/**
 * The Tier event a `tier_points_adjusted`, `tier_band_changed` or
 * `performance_ratings_closed` row is about.
 */
type NotificationTier = {
  bandAfter: string | null;
  pointsBefore: number;
  pointsAfter: number;
  delta?: number;
  reason: LevelOverrideReason | null;
  note: string | null;
};

/** The Place award a `king_place_awarded` row is about (ADR-0089). */
type NotificationPlaceAward = {
  finalPlace: number;
  /** The Level either side of it, as padel shows it. */
  levelBefore: string;
  levelAfter: string;
};

/**
 * The OVR move a `performance_ratings_closed` row is about, on a Match that
 * counts for Temba Level.
 */
type NotificationOvrMove = {
  before: number;
  after: number;
};

/**
 * The Level check a `performance_ratings_closed` row is about on a padel
 * Match: the verdict band and the Level either side of it.
 */
type NotificationLevelCheckMove = {
  agreed: boolean;
  band: string;
  /** The Level either side of it, as padel shows it. */
  levelBefore: string;
  levelAfter: string;
};

/** The Match or Level dispute a raised or decided Notification is about. */
type NotificationDispute = {
  status: string;
  note: string;
};

/** The Match a `score_added` or `match_not_played` row is about (ADR-0129). */
type NotificationScoreNote = {
  venueName: string | null;
  /** The players who can confirm the added score; empty once none has to. */
  waitingOn: readonly string[];
  /** How many other players were told the Match was marked as not played. */
  othersTold: number;
};

type NotificationGame = {
  name: string | null;
  format: string;
  sport?: string | null;
  windowStart: Date | string | null;
  /** Set only while the Game's Marks window is open. */
  marksClosesAt?: Date | string | null;
};

const MS_PER_MINUTE = 60 * 1000;
const RELATIVE_DAYS = 7;

function strong(text: string): NotificationTitlePart {
  return { text, strong: true };
}

function userName(name: string, locale: Locale) {
  return messagesFor(locale).common.isolate(name);
}

function actorName(actor: NotificationCopyInput["actor"], locale: Locale) {
  return actor
    ? userName(actor.name, locale)
    : messagesFor(locale).common.someone;
}

function levelSetShown(levelSet: NotificationLevelSet, locale: Locale) {
  return levelSet.sport === "football"
    ? messagesFor(locale).level.ovr(levelSet.level)
    : `${displayLabelFromStoredBand(levelSet.levelBand)} ${levelSet.level}`;
}

function groupName(group: { name: string | null } | null, locale: Locale) {
  return group?.name != null
    ? userName(group.name, locale)
    : groupDisplayName(null, locale);
}

/** A nameless Game reads as its format and day, `Friendly game · Thu 9 Oct`. */
function notificationGameName(game: NotificationGame, locale: Locale) {
  if (game.name?.trim()) {
    return userName(game.name, locale);
  }
  const format = gameFormatLabel(game.format, locale);
  return game.windowStart
    ? messagesFor(locale).notification.gameNameWithDay(
        format,
        formatGameDay(game.windowStart, locale, { weekday: "short" }),
      )
    : format;
}

/** A named Team, else both Users of a pair or unnamed Team, else the actor. */
function joinSubject(
  item: NotificationCopyInput,
  locale: Locale,
): NotificationTitlePart[] {
  if (item.team?.name) {
    return [strong(userName(item.team.name, locale))];
  }
  if (item.partner) {
    return messagesFor(locale).notification.title.pair(
      actorName(item.actor, locale),
      userName(item.partner.name, locale),
    );
  }
  return [strong(actorName(item.actor, locale))];
}

function gameFinishedSubline(
  audience: string,
  game: NotificationGame,
  locale: Locale,
) {
  const m = messagesFor(locale).notification.subline;
  if (audience === "admin") {
    return m.everyMatchIn;
  }
  if (audience === "player") {
    return game.marksClosesAt
      ? m.marksOpen(formatMarksClose(game.marksClosesAt, locale))
      : m.seeYourResults;
  }
  return null;
}

function levelCheckSubline(move: NotificationLevelCheckMove, locale: Locale) {
  const sub = messagesFor(locale).notification.subline;
  return move.agreed
    ? sub.ratingsClosedLevelCheckAgreed(move.levelAfter)
    : sub.ratingsClosedLevelCheck(move.band, move.levelBefore, move.levelAfter);
}

/** Null for a `type` or `audience` this client does not know, so the row is skipped. */
function sublineParts(...parts: (string | null)[]) {
  return parts.filter((part) => part != null).join(" ") || null;
}

/** "Sat 26 Dec at World Padel Academy." */
function gamePlaceLine(item: NotificationCopyInput, locale: Locale) {
  const sub = messagesFor(locale).notification.subline;
  if (!item.game?.windowStart) {
    return null;
  }
  const day = formatGameDay(item.game.windowStart, locale, {
    weekday: "short",
  });
  const venue = item.scoreNote?.venueName;
  return venue ? sub.gameDayAt(day, venue) : sub.gameDay(day);
}

function waitingOnLine(names: readonly string[], locale: Locale) {
  const sub = messagesFor(locale).notification.subline;
  const [first, second] = names;
  if (!first) {
    return null;
  }
  if (!second) {
    return sub.waitingForOne(shortName(first));
  }
  return names.length === 2
    ? sub.waitingForEither(shortName(first), shortName(second))
    : sub.waitingForOtherSide;
}

export function notificationCopy(
  item: NotificationCopyInput,
  locale: Locale,
): NotificationCopy | null {
  const m = messagesFor(locale).notification.title;
  const sub = messagesFor(locale).notification.subline;
  if (item.type === "group_member_joined" && item.audience === "admin") {
    return {
      title: m.groupMemberJoined(
        actorName(item.actor, locale),
        groupName(item.group, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "game_player_joined" &&
    item.audience === "admin" &&
    item.game
  ) {
    const subject = joinSubject(item, locale);
    const game = notificationGameName(item.game, locale);
    return {
      title: item.viaWaitlist
        ? m.gamePlayerJoinedViaWaitlist(subject, game)
        : m.gamePlayerJoined(subject, game),
      subline: null,
    };
  }
  if (
    item.type === "game_player_left" &&
    item.audience === "admin" &&
    item.game
  ) {
    const actor = actorName(item.actor, locale);
    const game = notificationGameName(item.game, locale);
    return {
      title: item.partner
        ? m.gamePlayerLeftWithPartner(
            actor,
            game,
            userName(item.partner.name, locale),
          )
        : m.gamePlayerLeft(actor, game),
      subline: null,
    };
  }
  if (item.type === "score_added" && item.game) {
    return {
      title: m.scoreAdded,
      subline: sublineParts(
        gamePlaceLine(item, locale),
        waitingOnLine(item.scoreNote?.waitingOn ?? [], locale),
      ),
    };
  }
  if (item.type === "match_not_played" && item.game) {
    const place = gamePlaceLine(item, locale);
    const othersTold = item.scoreNote?.othersTold ?? 0;
    return item.actorIsRecipient
      ? {
          title: m.markedNotPlayed,
          subline: sublineParts(
            place,
            othersTold > 0 ? sub.othersTold(othersTold) : null,
          ),
        }
      : {
          title: m.markedNotPlayedBy(
            actorName(item.actor, locale),
            notificationGameName(item.game, locale),
          ),
          subline: sublineParts(place, sub.playedAfterAll),
        };
  }
  if (item.type === "match_score_to_confirm" && item.game) {
    return {
      title: m.matchScoreToConfirm(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "game_side_changed" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.gameSideChanged(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (item.type === "game_teams_posted" && item.game) {
    return {
      title: m.teamsPosted(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
        item.partner ? userName(item.partner.name, locale) : null,
      ),
      subline: null,
    };
  }
  if (item.type === "king_courts_posted" && item.game) {
    return {
      title: m.kingCourtsPosted(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (item.type === "king_final_order_posted" && item.game) {
    return {
      title: m.kingFinalOrderPosted(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (item.type === "king_place_awarded" && item.game && item.placeAward) {
    return {
      title: m.kingPlaceAwarded(
        messagesFor(locale).tournamentRounds.shareCard.ordinal(
          item.placeAward.finalPlace,
        ),
        notificationGameName(item.game, locale),
      ),
      subline: sub.kingPlaceAwarded(
        item.placeAward.levelBefore,
        item.placeAward.levelAfter,
      ),
    };
  }
  if (
    item.type === "game_team_changed" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.gameTeamChanged(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "game_moved_to_waitlist" &&
    item.audience === "player" &&
    item.game
  ) {
    const moved =
      item.game.format === "friendly_tournament"
        ? m.tournamentMovedToWaitlist
        : m.gameMovedToWaitlist;
    return {
      title: moved(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "football_draft_shared" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.footballDraftShared(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "football_draft_changed" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.footballDraftChanged(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "football_draft_approved" &&
    item.audience === "admin" &&
    item.game
  ) {
    return {
      title: m.footballDraftApproved(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "football_draft_change_asked" &&
    item.audience === "admin" &&
    item.game
  ) {
    return {
      title: m.footballDraftChangeAsked(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "football_pick_room_opened" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.footballPickRoomOpened(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "football_pick_reminder" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.footballPickReminder(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "football_pick_done" &&
    item.audience === "admin" &&
    item.game
  ) {
    return {
      title: item.actor
        ? m.footballPickDone(
            actorName(item.actor, locale),
            notificationGameName(item.game, locale),
          )
        : m.footballPickDoneWithoutPick(
            notificationGameName(item.game, locale),
          ),
      subline: null,
    };
  }
  if (
    item.type === "game_payment_reminder" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.gamePaymentReminder(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: sub.gamePaymentReminder,
    };
  }
  if (
    item.type === "game_payment_claimed" &&
    item.audience === "admin" &&
    item.game
  ) {
    return {
      title: m.gamePaymentClaimed(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: sub.gamePaymentClaimed,
    };
  }
  if (
    item.type === "game_payment_not_received" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.gamePaymentNotReceived(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "game_seated_by_organizer" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.gameSeatedByOrganizer(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "history_linked" &&
    item.audience === "player" &&
    item.gameCount
  ) {
    return {
      title: m.historyLinked(item.gameCount),
      subline: null,
    };
  }
  if (
    item.type === "level_set" &&
    item.audience === "player" &&
    item.levelSet
  ) {
    // The player reads that their Level was adjusted, never by whom or why.
    return {
      title: m.levelAdjusted(levelSetShown(item.levelSet, locale)),
      subline: sub.levelAdjusted,
    };
  }
  if (
    item.type === "level_dispute_raised" &&
    item.audience === "admin" &&
    item.levelSet &&
    item.levelDispute
  ) {
    return {
      title: m.levelDisputeRaised(
        actorName(item.actor, locale),
        levelSetShown(item.levelSet, locale),
      ),
      subline: userName(item.levelDispute.note, locale),
    };
  }
  if (
    item.type === "level_dispute_decided" &&
    item.audience === "player" &&
    item.levelSet &&
    (item.levelDispute?.status === "upheld" ||
      item.levelDispute?.status === "dismissed")
  ) {
    const shown = levelSetShown(item.levelSet, locale);
    return item.levelDispute.status === "upheld"
      ? { title: m.levelDisputeUpheld(shown), subline: sub.levelDisputeUpheld }
      : { title: m.levelDisputeDismissed(shown), subline: null };
  }
  if (
    item.type === "tier_points_adjusted" &&
    item.audience === "player" &&
    item.tier?.reason
  ) {
    const { reason, note, pointsBefore, pointsAfter } = item.tier;
    const label = messagesFor(locale).rating.adjust.reasons[reason];
    const from = formatTierPoints(pointsBefore);
    const to = formatTierPoints(pointsAfter);
    return {
      title: m.tierPointsAdjusted(
        actorName(item.actor, locale),
        groupName(item.group, locale),
      ),
      subline: note
        ? sub.tierAdjustedWithNote(label, userName(note, locale), from, to)
        : sub.tierAdjusted(label, from, to),
    };
  }
  const bandAfter = item.tier?.bandAfter;
  if (
    item.type === "tier_band_changed" &&
    item.audience === "player" &&
    isTierBand(bandAfter)
  ) {
    return {
      title: m.tierBandChanged(
        tierBandLabel(bandAfter, locale),
        groupName(item.group, locale),
      ),
      subline: sub.tierPlaces,
    };
  }
  if (
    item.type === "level_confirmed" &&
    item.audience === "player" &&
    isSport(item.game?.sport)
  ) {
    return {
      title: m.levelConfirmed(
        sportLabel(item.game.sport, locale) ?? item.game.sport,
      ),
      subline: sub.levelConfirmed,
    };
  }
  if (item.type === "level_recalculated" && item.audience === "player") {
    return { title: m.levelRecalculated, subline: sub.levelRecalculated };
  }
  if (
    item.type === "mark_received" &&
    item.audience === "player" &&
    item.game &&
    isMarkKind(item.markKind)
  ) {
    return {
      title: m.markReceived(
        actorName(item.actor, locale),
        markName(item.markKind, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (item.type === "mvp_decided" && item.audience === "player" && item.game) {
    const game = notificationGameName(item.game, locale);
    return {
      title: item.actorIsRecipient
        ? m.youAreMvp(game)
        : m.mvpDecided(actorName(item.actor, locale), game),
      subline: null,
    };
  }
  if (
    item.type === "performance_ratings_open" &&
    (item.audience === "admin" || item.audience === "player") &&
    item.game
  ) {
    return {
      title: m.performanceRatingsOpen(notificationGameName(item.game, locale)),
      subline:
        item.audience === "admin"
          ? sub.ratingsOpen
          : item.game.sport === "padel"
            ? sub.ratingsOpenPadel
            : sub.ratingsOpenEveryone,
    };
  }
  if (
    item.type === "performance_ratings_closed" &&
    item.audience === "player" &&
    item.game &&
    item.tier
  ) {
    const { pointsBefore, pointsAfter } = item.tier;
    const delta = formatTierDelta(
      item.tier.delta ?? pointsAfter - pointsBefore,
    );
    const points = formatTierPoints(pointsAfter);
    return {
      title: m.performanceRatingsClosed(
        notificationGameName(item.game, locale),
      ),
      subline: sub.ratingsClosed(delta, points),
    };
  }
  if (
    item.type === "performance_ratings_closed" &&
    item.audience === "player" &&
    item.game &&
    item.ovrMove
  ) {
    const { before, after } = item.ovrMove;
    const delta = formatOvrDelta(after - before);
    const ovr = formatOvr(after);
    return {
      title: m.performanceRatingsClosed(
        notificationGameName(item.game, locale),
      ),
      subline: sub.ratingsClosedOvr(delta, ovr),
    };
  }
  if (
    item.type === "performance_ratings_closed" &&
    item.audience === "player" &&
    item.game &&
    item.levelCheckMove
  ) {
    return {
      title: m.performanceRatingsClosed(
        notificationGameName(item.game, locale),
      ),
      subline: levelCheckSubline(item.levelCheckMove, locale),
    };
  }
  if (
    item.type === "match_dispute_raised" &&
    item.audience === "admin" &&
    item.game &&
    item.dispute
  ) {
    return {
      title: m.matchDisputeRaised(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: userName(item.dispute.note, locale),
    };
  }
  if (
    item.type === "match_dispute_decided" &&
    item.audience === "player" &&
    item.game &&
    item.dispute?.status === "superseded"
  ) {
    return {
      title: m.matchDisputeSuperseded(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: sub.disputeSuperseded,
    };
  }
  if (
    item.type === "match_dispute_decided" &&
    (item.audience === "admin" || item.audience === "player") &&
    item.game &&
    (item.dispute?.status === "upheld" || item.dispute?.status === "dismissed")
  ) {
    const game = notificationGameName(item.game, locale);
    const actor = actorName(item.actor, locale);
    const upheld = item.dispute.status === "upheld";
    if (item.actorIsRecipient) {
      return {
        title: upheld
          ? m.matchDisputeUpheld(game)
          : m.matchDisputeDismissed(game),
        subline: upheld ? sub.disputeUpheld : sub.disputeDismissed,
      };
    }
    return {
      title: upheld
        ? m.matchDisputeUpheldFor(actor, game)
        : m.matchDisputeDismissedFor(actor, game),
      subline: upheld ? sub.disputeUpheld : sub.disputeDismissed,
    };
  }
  if (item.type === "mvp_tie_break" && item.audience === "admin" && item.game) {
    return {
      title: m.mvpTieBreak(notificationGameName(item.game, locale)),
      subline: null,
    };
  }
  if (item.type === "group_join_requested" && item.audience === "admin") {
    const actor = actorName(item.actor, locale);
    const group = groupName(item.group, locale);
    return item.game
      ? {
          title: m.groupJoinRequestedWithSeat(
            actor,
            group,
            notificationGameName(item.game, locale),
          ),
          subline: sub.decideOnGame,
        }
      : {
          title: m.groupJoinRequested(actor, group),
          subline: sub.decideOnGroup,
        };
  }
  if (item.type === "group_join_approved" && item.audience === "player") {
    const actor = actorName(item.actor, locale);
    const group = groupName(item.group, locale);
    return {
      title: item.game
        ? m.groupJoinApprovedWithSeat(
            actor,
            group,
            notificationGameName(item.game, locale),
          )
        : m.groupJoinApproved(actor, group),
      subline: null,
    };
  }
  if (item.type === "group_join_declined" && item.audience === "player") {
    return {
      title: m.groupJoinDeclined(
        actorName(item.actor, locale),
        groupName(item.group, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "game_level_range_requested" &&
    item.audience === "admin" &&
    item.game
  ) {
    return {
      title: m.levelRangeRequested(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: sub.decideOnGame,
    };
  }
  if (
    item.type === "game_level_range_approved" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.levelRangeApproved(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: sub.takeYourSeat,
    };
  }
  if (
    item.type === "game_level_range_declined" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.levelRangeDeclined(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (item.type === "game_join_requested" && item.game) {
    return {
      title: m.gameJoinRequested(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: item.audience === "admin" ? sub.decideOnGame : sub.voteOnGame,
    };
  }
  if (
    item.type === "game_join_approved" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.gameJoinApproved(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (
    item.type === "game_join_declined" &&
    item.audience === "player" &&
    item.game
  ) {
    return {
      title: m.gameJoinDeclined(
        actorName(item.actor, locale),
        notificationGameName(item.game, locale),
      ),
      subline: null,
    };
  }
  if (item.type === "team_invite_received" && item.audience === "player") {
    const actor = actorName(item.actor, locale);
    return {
      title: item.team?.name
        ? m.teamInviteReceived(actor, userName(item.team.name, locale))
        : m.teamInviteReceivedUnnamed(actor),
      subline: sub.acceptInTeams,
    };
  }
  if (item.type === "challenge_expired") {
    return {
      title: item.team?.name
        ? m.challengeExpired(userName(item.team.name, locale))
        : m.challengeExpiredUnnamed,
      subline: item.challenge?.posted ? sub.postedExpired : sub.postAgain,
    };
  }
  if (item.type === "challenge_proposal_received") {
    return {
      title: item.team?.name
        ? m.challengeProposalReceived(userName(item.team.name, locale))
        : m.challengeProposalReceivedUnnamed,
      subline: sub.confirmOrAnotherTime,
    };
  }
  if (item.type === "challenge_proposal_declined") {
    return {
      title: item.team?.name
        ? m.challengeProposalDeclined(userName(item.team.name, locale))
        : m.challengeProposalDeclinedUnnamed,
      subline: sub.proposeAgain,
    };
  }
  if (item.type === "challenge_proposal_expired") {
    return {
      title: item.team?.name
        ? m.challengeProposalExpired(userName(item.team.name, locale))
        : m.challengeProposalExpiredUnnamed,
      subline: sub.proposeAgain,
    };
  }
  if (item.type === "challenge_proposal_confirmed") {
    return {
      title: item.team?.name
        ? m.challengeProposalConfirmed(userName(item.team.name, locale))
        : m.challengeProposalConfirmedUnnamed,
      subline:
        item.game?.sport === "football"
          ? sub.nameYourSquad
          : sub.bothPairsSeated,
    };
  }
  if (item.type === "challenge_proposal_passed_over") {
    return {
      title: item.team?.name
        ? m.challengeProposalPassedOver(userName(item.team.name, locale))
        : m.challengeProposalPassedOverUnnamed,
      subline: sub.findAnother,
    };
  }
  if (item.type === "challenge_squad_due") {
    return {
      title: item.team?.name
        ? m.challengeSquadDue(userName(item.team.name, locale))
        : m.challengeSquadDueUnnamed,
      subline: sub.kickOffTomorrow,
    };
  }
  if (item.type === "challenge_squad_named") {
    return {
      title: item.team?.name
        ? m.challengeSquadNamed(userName(item.team.name, locale))
        : m.challengeSquadNamedUnnamed,
      subline: sub.seeWhoIsNamed,
    };
  }
  if (item.type === "challenge_rematch_nudge") {
    return {
      title: item.team?.name
        ? m.challengeRematchNudge(userName(item.team.name, locale))
        : m.challengeRematchNudgeUnnamed,
      subline: item.challenge?.posted
        ? sub.acceptRematchPosted
        : sub.acceptRematch,
    };
  }
  if (item.type === "challenge_request_received") {
    return {
      title: item.team?.name
        ? m.challengeRequestReceived(userName(item.team.name, locale))
        : m.challengeRequestReceivedUnnamed,
      subline: sub.requestReceived,
    };
  }
  if (item.type === "challenge_request_suggestion_accepted") {
    return {
      title: item.team?.name
        ? m.challengeRequestSuggestionAccepted(userName(item.team.name, locale))
        : m.challengeRequestSuggestionAcceptedUnnamed,
      subline: sub.requestSuggestionAccepted,
    };
  }
  if (item.type === "challenge_request_withdrawn") {
    return {
      title: item.team?.name
        ? m.challengeRequestWithdrawn(userName(item.team.name, locale))
        : m.challengeRequestWithdrawnUnnamed,
      subline: sub.requestWithdrawn,
    };
  }
  if (item.type === "challenge_request_agreed") {
    return { title: m.challengeRequestAgreed, subline: sub.requestAgreed };
  }
  if (item.type === "challenge_request_suggested") {
    return {
      title: m.challengeRequestSuggested,
      subline: sub.requestSuggested,
    };
  }
  if (item.type === "challenge_request_posted") {
    return { title: m.challengeRequestPosted, subline: sub.requestPosted };
  }
  if (item.type === "challenge_request_declined") {
    return { title: m.challengeRequestDeclined, subline: sub.askAnotherTime };
  }
  if (item.type === "challenge_request_expired") {
    return { title: m.challengeRequestExpired, subline: sub.askAnotherTime };
  }
  if (item.type === "game_finished" && item.game) {
    const subline = gameFinishedSubline(item.audience, item.game, locale);
    if (subline) {
      return {
        title: m.gameFinished(notificationGameName(item.game, locale)),
        subline,
      };
    }
  }
  return null;
}

/** The Group of a Notification about a Group Game, unless its copy says it all. */
export function notificationGroupLabel(
  item: Pick<NotificationCopyInput, "group" | "game" | "scoreNote">,
  locale: Locale,
) {
  return item.game && item.group && !item.scoreNote
    ? groupName(item.group, locale)
    : null;
}

/** `2h` beside a Notification of the last week, then `3 Oct`. */
export function notificationAge(
  createdAt: Date | string,
  locale: Locale,
  now: Date = new Date(),
) {
  return productDaysBetween(new Date(createdAt), now) < RELATIVE_DAYS
    ? shortAge(createdAt, now, locale)
    : formatNotificationTime(createdAt, locale, now);
}

/** `Just now`, `2 min ago`, `3 h ago`, `Yesterday`, `4 days ago`, then `3 Oct`. */
export function formatNotificationTime(
  createdAt: Date | string,
  locale: Locale,
  now: Date = new Date(),
) {
  const m = messagesFor(locale);
  const date = createdAt instanceof Date ? createdAt : new Date(createdAt);
  const minutesAgo = Math.floor(
    (now.getTime() - date.getTime()) / MS_PER_MINUTE,
  );
  const daysAgo = productDaysBetween(date, now);
  if (daysAgo <= 0) {
    if (minutesAgo < 1) {
      return m.notification.time.justNow;
    }
    if (minutesAgo < 60) {
      return m.notification.time.minutesAgo(minutesAgo);
    }
    return m.notification.time.hoursAgo(Math.floor(minutesAgo / 60));
  }
  if (daysAgo === 1) {
    return m.common.yesterday;
  }
  if (daysAgo < RELATIVE_DAYS) {
    return m.notification.time.daysAgo(daysAgo);
  }
  return formatDayMonth(date, locale, {
    year: zonedParts(date).year !== zonedParts(now).year,
  });
}

/** The Notifications page's top row, shown only when `count > 0`. */
export function invitesWaitingLabel(count: number, locale: Locale) {
  return messagesFor(locale).notification.invitesWaiting(count);
}
