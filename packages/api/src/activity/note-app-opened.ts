import { lt } from "drizzle-orm";

import { userActiveDays, type DbClient } from "@repo/db";
import { productDayKey } from "@repo/domain/product-timezone";

const REFRESH_MS = 5 * 60 * 1000;
const REMEMBERED_MAX = 20_000;

const lastNoted = new Map<string, { day: string; at: number }>();

/**
 * Records that a player opened Temba today, one row a Bahrain day, whichever
 * App they used (ADR-0131). Each process writes at most once in five minutes
 * for a player. It never fails the call it came with.
 */
export async function noteAppOpened(
  database: DbClient,
  userId: string,
  now: Date = new Date(),
) {
  const day = productDayKey(now);
  const noted = lastNoted.get(userId);
  if (noted?.day === day && now.getTime() - noted.at < REFRESH_MS) {
    return;
  }
  if (lastNoted.size >= REMEMBERED_MAX) {
    lastNoted.clear();
  }
  lastNoted.set(userId, { day, at: now.getTime() });
  try {
    await database
      .insert(userActiveDays)
      .values({ userId, day, firstSeenAt: now, lastSeenAt: now })
      .onConflictDoUpdate({
        target: [userActiveDays.userId, userActiveDays.day],
        set: { lastSeenAt: now },
        setWhere: lt(userActiveDays.lastSeenAt, now),
      });
  } catch (error) {
    lastNoted.delete(userId);
    console.error("[activity] could not record an app open", error);
  }
}
