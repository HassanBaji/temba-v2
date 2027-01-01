import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  jsonb,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { user } from "./user";

export const ADMIN_ACTION_VALUES = [
  "player_suspended",
  "player_restored",
  "group_verified",
  "group_unverified",
  "score_corrected",
  "game_closed_without_score",
  "game_close_undone",
  "rating_set",
  "phone_revealed",
] as const;

export const adminActions = pgEnum("admin_action", ADMIN_ACTION_VALUES);

/** The role the actor held. An Operator reaches two of these actions through their own doors. */
export const ADMIN_ACTOR_ROLE_VALUES = [
  "system",
  "support",
  "operator",
] as const;

export const adminActorRoles = pgEnum(
  "admin_actor_role",
  ADMIN_ACTOR_ROLE_VALUES,
);

export const ADMIN_TARGET_VALUES = ["player", "group", "game"] as const;

export const adminTargets = pgEnum("admin_target", ADMIN_TARGET_VALUES);

export const ADMIN_REASON_MAX_LENGTH = 500;

export type AdminAuditState = Record<
  string,
  string | number | boolean | null | (string | number | null)[][]
>;

/**
 * Admin audit log (ADR-0130): one row per admin action, written in the same
 * transaction as what it records. Nothing updates or deletes a row. The
 * target has no foreign key, so a row outlives what it is about.
 */
export const adminAuditLog = pgTable(
  "admin_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorUserId: uuid("actor_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    actorRole: adminActorRoles("actor_role").notNull(),
    action: adminActions("action").notNull(),
    targetType: adminTargets("target_type").notNull(),
    targetId: uuid("target_id").notNull(),
    before: jsonb("before").$type<AdminAuditState>(),
    after: jsonb("after").$type<AdminAuditState>(),
    reason: varchar("reason", { length: ADMIN_REASON_MAX_LENGTH }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    createdAtIdx: index("admin_audit_log_created_at_id_idx").on(
      table.createdAt,
      table.id,
    ),
    targetIdx: index("admin_audit_log_target_idx").on(
      table.targetType,
      table.targetId,
      table.createdAt,
    ),
    actorIdx: index("admin_audit_log_actor_user_id_idx").on(table.actorUserId),
    reasonCheck: check(
      "admin_audit_log_reason_check",
      sql`${table.reason} is not null or ${table.action} = 'phone_revealed' or ${table.actorRole} = 'operator'`,
    ),
  }),
);

export const adminAuditLogRelations = relations(adminAuditLog, ({ one }) => ({
  actor: one(user, {
    fields: [adminAuditLog.actorUserId],
    references: [user.id],
  }),
}));
