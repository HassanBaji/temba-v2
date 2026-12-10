import { eq } from "drizzle-orm";
import { z } from "zod";

import { challengeRequests, teams, type Db } from "@repo/db";
import {
  challengeRequestDeadline,
  isRequestWithTemba,
} from "@repo/domain/challenge-request";

import { enqueueAt } from "#src/jobs/enqueue";
import { challengeRequestExpireJob, JOB, MAX_ATTEMPTS } from "#src/jobs/specs";
import { notifyRequestExpired } from "#src/notifications/notify-challenge-request";

export const jobName = JOB.challengeRequestExpire;
export const payloadSchema = z.object({ requestId: z.string().uuid() });
export const maxAttempts = MAX_ATTEMPTS.challengeRequestExpire;

/**
 * Stamps a Challenge request still with Temba `expired` once its deadline has
 * passed, and tells the Users who act for the Team. A suggestion moves the
 * deadline: while it is still ahead the job comes back at it. A request
 * already posted or closed is left alone.
 */
export async function handle(
  db: Db,
  payload: z.infer<typeof payloadSchema>,
  _helpers?: unknown,
  now: Date = new Date(),
): Promise<void> {
  await db.transaction(async (tx) => {
    const [request] = await tx
      .select()
      .from(challengeRequests)
      .where(eq(challengeRequests.id, payload.requestId))
      .for("update");
    if (!request || !isRequestWithTemba(request.status)) {
      return;
    }
    const deadline = challengeRequestDeadline(request);
    if (deadline.getTime() > now.getTime()) {
      await enqueueAt(tx, challengeRequestExpireJob(request.id), deadline);
      return;
    }
    await tx
      .update(challengeRequests)
      .set({ status: "expired", expiredAt: now, updatedAt: now })
      .where(eq(challengeRequests.id, request.id));
    const team = await tx.query.teams.findFirst({
      where: eq(teams.id, request.teamId),
      columns: { id: true, sport: true, createdBy: true, groupId: true },
    });
    if (team) {
      await notifyRequestExpired(tx, { requestId: request.id, team });
    }
  });
}
