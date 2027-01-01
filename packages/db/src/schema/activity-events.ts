import { relations } from "drizzle-orm";
import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { groupSports } from "./group-enums";
import { user } from "./user";

export const ACTIVITY_EVENT_TYPE_VALUES = [
  "signup",
  "game_created",
  "game_cancelled",
  "game_joined",
  "game_left",
  "score_added",
  "score_edited",
  "rating_changed",
  "group_created",
  "group_deleted",
  "group_joined",
  "group_left",
  "team_created",
  "team_dissolved",
  "tournament_updated",
] as const;

export const activityEventTypes = pgEnum(
  "activity_event_type",
  ACTIVITY_EVENT_TYPE_VALUES,
);

export type ActivityEventData = {
  name?: string | null;
  format?: string | null;
  update?: string;
  /** A rating change: where it came from, and μ on either side of it. */
  source?:
    | "match"
    | "set_by_hand"
    | "place_award"
    | "level_check"
    | "taken_back";
  muBefore?: number;
  muAfter?: number;
  /** A score, as [slot 1, slot 2] per Set. */
  before?: [number, number][];
  after?: [number, number][];
};

/**
 * Activity log (ADR-0131): what happened on Temba, oldest facts first, for
 * the admin feed. Written only by the triggers in migration 0154, so every
 * door and Job is covered, and never updated or deleted but by a player
 * merge. Game, Group, Team and Match ids carry no foreign key: an event
 * outlives the row it is about.
 */
export const activityEvents = pgTable(
  "activity_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: activityEventTypes("type").notNull(),
    sport: groupSports("sport"),
    /** Who it happened to: the player who joined, signed up, or whose rating moved. */
    userId: uuid("user_id").references(() => user.id, { onDelete: "cascade" }),
    gameId: uuid("game_id"),
    matchId: uuid("match_id"),
    groupId: uuid("group_id"),
    teamId: uuid("team_id"),
    data: jsonb("data").$type<ActivityEventData>().notNull().default({}),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    createdAtIdx: index("activity_events_created_at_id_idx").on(
      table.createdAt,
      table.id,
    ),
    userIdx: index("activity_events_user_id_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
    groupIdx: index("activity_events_group_id_created_at_idx").on(
      table.groupId,
      table.createdAt,
    ),
    typeIdx: index("activity_events_type_created_at_idx").on(
      table.type,
      table.createdAt,
    ),
  }),
);

export const activityEventRelations = relations(activityEvents, ({ one }) => ({
  user: one(user, { fields: [activityEvents.userId], references: [user.id] }),
}));

export const TRACKING_KEY_VALUES = [
  "app_opens",
  "activity_log",
  "score_history",
] as const;

/** When each kind of tracking began, so the dashboard can say what it cannot know. */
export const trackingStarts = pgTable("tracking_starts", {
  key: varchar("key", { length: 32, enum: TRACKING_KEY_VALUES }).primaryKey(),
  startedAt: timestamp("started_at").notNull(),
});
