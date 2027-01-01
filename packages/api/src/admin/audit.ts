import { adminAuditLog, type DbClient, type DbTx } from "@repo/db";

type AuditRow = typeof adminAuditLog.$inferInsert;

/**
 * Writes one row of the Admin audit log (ADR-0130). Call it in the
 * transaction that makes the change, so neither exists without the other.
 * Never pass a phone number in `before` or `after`.
 */
export async function recordAdminAction(
  tx: DbClient | DbTx,
  entry: {
    actor: { userId: string; role: AuditRow["actorRole"] };
    action: AuditRow["action"];
    target: { type: AuditRow["targetType"]; id: string };
    before?: AuditRow["before"];
    after?: AuditRow["after"];
    reason?: string | null;
  },
) {
  await tx.insert(adminAuditLog).values({
    actorUserId: entry.actor.userId,
    actorRole: entry.actor.role,
    action: entry.action,
    targetType: entry.target.type,
    targetId: entry.target.id,
    before: entry.before ?? null,
    after: entry.after ?? null,
    reason: entry.reason ?? null,
    createdAt: new Date(),
  });
}
