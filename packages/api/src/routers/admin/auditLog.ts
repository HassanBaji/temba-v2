import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";

import {
  ADMIN_ACTION_VALUES,
  ADMIN_TARGET_VALUES,
  adminAuditLog,
  games,
  groups,
  user,
  type DbClient,
} from "@repo/db";

import { adminDayInput, pageSlice, type AdminSlice } from "#src/admin/sql";
import { betweenDays } from "#src/admin/day";
import { adminProcedure } from "#src/trpc";

export const auditLogInput = z.object({
  page: z.number().int().min(1).max(100_000).default(1),
  action: z.enum(ADMIN_ACTION_VALUES).optional(),
  actorId: z.string().uuid().optional(),
  targetType: z.enum(ADMIN_TARGET_VALUES).optional(),
  targetId: z.string().uuid().optional(),
  from: adminDayInput.optional(),
  to: adminDayInput.optional(),
});

/** Every recorded admin action, newest first. Nothing edits or deletes one. */
export async function listAuditLog(
  database: DbClient,
  args: Omit<z.infer<typeof auditLogInput>, "page"> & AdminSlice,
) {
  const where = and(
    args.action ? eq(adminAuditLog.action, args.action) : undefined,
    args.actorId ? eq(adminAuditLog.actorUserId, args.actorId) : undefined,
    args.targetType ? eq(adminAuditLog.targetType, args.targetType) : undefined,
    args.targetId ? eq(adminAuditLog.targetId, args.targetId) : undefined,
    betweenDays(adminAuditLog.createdAt, args.from, args.to),
  );
  const nameOf = (type: string, name: ReturnType<typeof sql>) =>
    sql`when ${adminAuditLog.targetType} = ${type} then (${name})`;
  const [rows, [count]] = await Promise.all([
    database
      .select({
        id: adminAuditLog.id,
        createdAt: adminAuditLog.createdAt,
        action: adminAuditLog.action,
        actorId: adminAuditLog.actorUserId,
        actorName: user.name,
        actorRole: adminAuditLog.actorRole,
        targetType: adminAuditLog.targetType,
        targetId: adminAuditLog.targetId,
        targetName: sql<string | null>`case
          ${nameOf("player", sql`select u.name from "user" u where u.id = ${adminAuditLog.targetId}`)}
          ${nameOf("group", sql`select ${groups.name} from ${groups} where ${groups.id} = ${adminAuditLog.targetId}`)}
          ${nameOf("game", sql`select ${games.name} from ${games} where ${games.id} = ${adminAuditLog.targetId}`)}
          end`,
        before: adminAuditLog.before,
        after: adminAuditLog.after,
        reason: adminAuditLog.reason,
      })
      .from(adminAuditLog)
      .innerJoin(user, eq(user.id, adminAuditLog.actorUserId))
      .where(where)
      .orderBy(desc(adminAuditLog.createdAt), desc(adminAuditLog.id))
      .limit(args.limit)
      .offset(args.offset),
    database
      .select({ total: sql<number>`count(*)`.mapWith(Number) })
      .from(adminAuditLog)
      .where(where),
  ]);
  return { total: count?.total ?? 0, rows };
}

export const auditLog = adminProcedure
  .input(auditLogInput)
  .query(({ ctx, input: { page, ...input } }) =>
    listAuditLog(ctx.db, { ...input, ...pageSlice(page) }),
  );
