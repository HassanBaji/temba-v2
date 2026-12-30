import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

import { user } from "./user";
import { teams } from "./teams";
import { groups } from "./groups";
import { games } from "./games";
import { matches } from "./matches";
import { levelOverrides } from "./level-overrides";
import { markKinds } from "./marks";
import { challenges } from "./challenges";
import { challengeRequests } from "./challenge-requests";
import { groupTierEvents } from "./group-tiers";
import { matchDisputes } from "./match-disputes";
import { levelDisputes } from "./level-disputes";

export const NOTIFICATION_TYPE_VALUES = [
  "group_member_joined",
  "game_player_joined",
  "game_player_left",
  "game_finished",
  "game_seated_by_organizer",
  "game_side_changed",
  "history_linked",
  "level_set",
  "mark_received",
  "mvp_decided",
  "mvp_tie_break",
  "group_join_requested",
  "group_join_approved",
  "group_join_declined",
  "game_level_range_requested",
  "game_level_range_approved",
  "game_level_range_declined",
  "game_join_requested",
  "game_join_approved",
  "game_join_declined",
  "team_invite_received",
  "challenge_expired",
  "challenge_proposal_received",
  "challenge_proposal_declined",
  "challenge_proposal_expired",
  "challenge_proposal_confirmed",
  "challenge_proposal_passed_over",
  "challenge_squad_due",
  "challenge_squad_named",
  "challenge_rematch_nudge",
  "match_score_to_confirm",
  "game_moved_to_waitlist",
  "game_team_changed",
  "tier_points_adjusted",
  "tier_band_changed",
  "performance_ratings_open",
  "performance_ratings_closed",
  "match_dispute_raised",
  "match_dispute_decided",
  "level_confirmed",
  "king_courts_posted",
  "king_final_order_posted",
  "game_payment_reminder",
  "game_payment_not_received",
  "game_payment_claimed",
  "king_place_awarded",
  "game_teams_posted",
  "level_dispute_raised",
  "level_dispute_decided",
  "level_recalculated",
  "football_draft_shared",
  "football_draft_changed",
  "football_draft_approved",
  "football_draft_change_asked",
  "football_pick_room_opened",
  "football_pick_reminder",
  "football_pick_done",
  "challenge_request_received",
  "challenge_request_suggestion_accepted",
  "challenge_request_withdrawn",
  "challenge_request_agreed",
  "challenge_request_suggested",
  "challenge_request_posted",
  "challenge_request_declined",
  "challenge_request_expired",
  "score_added",
  "match_not_played",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPE_VALUES)[number];

export const notificationTypes = pgEnum(
  "notification_type",
  NOTIFICATION_TYPE_VALUES,
);

export const NOTIFICATION_AUDIENCE_VALUES = ["admin", "player"] as const;

export type NotificationAudience =
  (typeof NOTIFICATION_AUDIENCE_VALUES)[number];

export const notificationAudiences = pgEnum(
  "notification_audience",
  NOTIFICATION_AUDIENCE_VALUES,
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recipientUserId: uuid("recipient_user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    type: notificationTypes("type").notNull(),
    audience: notificationAudiences("audience").notNull().default("admin"),
    actorUserId: uuid("actor_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    partnerUserId: uuid("partner_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    teamId: uuid("team_id").references(() => teams.id, {
      onDelete: "set null",
    }),
    groupId: uuid("group_id").references(() => groups.id, {
      onDelete: "cascade",
    }),
    gameId: uuid("game_id").references(() => games.id, {
      onDelete: "cascade",
    }),
    /** The Match a `score_added` or `match_not_played` Notification is about. */
    matchId: uuid("match_id").references(() => matches.id, {
      onDelete: "cascade",
    }),
    levelOverrideId: uuid("level_override_id").references(
      () => levelOverrides.id,
      { onDelete: "cascade" },
    ),
    challengeId: uuid("challenge_id").references(() => challenges.id, {
      onDelete: "cascade",
    }),
    challengeRequestId: uuid("challenge_request_id").references(
      () => challengeRequests.id,
      { onDelete: "cascade" },
    ),
    /** The Tier adjustment or band change a Tier Notification is about. */
    groupTierEventId: uuid("group_tier_event_id").references(
      () => groupTierEvents.id,
      { onDelete: "cascade" },
    ),
    /** The Match dispute a raised or decided Notification is about. */
    matchDisputeId: uuid("match_dispute_id").references(
      () => matchDisputes.id,
      { onDelete: "cascade" },
    ),
    /** The Level dispute a raised or decided Notification is about. */
    levelDisputeId: uuid("level_dispute_id").references(
      () => levelDisputes.id,
      { onDelete: "cascade" },
    ),
    viaWaitlist: boolean("via_waitlist").notNull().default(false),
    gameCount: integer("game_count"),
    markKind: markKinds("mark_kind"),
    dedupeKey: varchar("dedupe_key", { length: 255 }),
    readAt: timestamp("read_at"),
    /** Set when the Email sender accepted this row's Notification email (ADR-0054). */
    emailedAt: timestamp("emailed_at"),
    // Millisecond precision so a JavaScript Date round-trips exactly as a list cursor.
    createdAt: timestamp("created_at", { precision: 3 }).notNull().defaultNow(),
  },
  (table) => ({
    recipientCreatedIdx: index("notifications_recipient_created_idx").on(
      table.recipientUserId,
      table.createdAt.desc(),
      table.id.desc(),
    ),
    recipientUnreadIdx: index("notifications_recipient_unread_idx")
      .on(table.recipientUserId)
      .where(sql`${table.readAt} is null`),
    recipientDedupeUnique: uniqueIndex("notifications_recipient_dedupe_uq").on(
      table.recipientUserId,
      table.dedupeKey,
    ),
    groupIdx: index("notifications_group_id_idx").on(table.groupId),
    gameIdx: index("notifications_game_id_idx").on(table.gameId),
    matchIdx: index("notifications_match_id_idx").on(table.matchId),
    challengeIdx: index("notifications_challenge_id_idx").on(table.challengeId),
    challengeRequestIdx: index("notifications_challenge_request_id_idx").on(
      table.challengeRequestId,
    ),
    groupTierEventIdx: index("notifications_group_tier_event_id_idx").on(
      table.groupTierEventId,
    ),
    matchDisputeIdx: index("notifications_match_dispute_id_idx").on(
      table.matchDisputeId,
    ),
    levelDisputeIdx: index("notifications_level_dispute_id_idx").on(
      table.levelDisputeId,
    ),
  }),
);

export const notificationRelations = relations(notifications, ({ one }) => ({
  recipient: one(user, {
    fields: [notifications.recipientUserId],
    references: [user.id],
    relationName: "notificationRecipient",
  }),
  actor: one(user, {
    fields: [notifications.actorUserId],
    references: [user.id],
    relationName: "notificationActor",
  }),
  partner: one(user, {
    fields: [notifications.partnerUserId],
    references: [user.id],
    relationName: "notificationPartner",
  }),
  team: one(teams, {
    fields: [notifications.teamId],
    references: [teams.id],
  }),
  group: one(groups, {
    fields: [notifications.groupId],
    references: [groups.id],
  }),
  game: one(games, {
    fields: [notifications.gameId],
    references: [games.id],
  }),
  match: one(matches, {
    fields: [notifications.matchId],
    references: [matches.id],
  }),
  levelOverride: one(levelOverrides, {
    fields: [notifications.levelOverrideId],
    references: [levelOverrides.id],
  }),
  challenge: one(challenges, {
    fields: [notifications.challengeId],
    references: [challenges.id],
  }),
  challengeRequest: one(challengeRequests, {
    fields: [notifications.challengeRequestId],
    references: [challengeRequests.id],
  }),
  groupTierEvent: one(groupTierEvents, {
    fields: [notifications.groupTierEventId],
    references: [groupTierEvents.id],
  }),
  matchDispute: one(matchDisputes, {
    fields: [notifications.matchDisputeId],
    references: [matchDisputes.id],
  }),
  levelDispute: one(levelDisputes, {
    fields: [notifications.levelDisputeId],
    references: [levelDisputes.id],
  }),
}));
