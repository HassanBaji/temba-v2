import { eq } from "drizzle-orm";

import { user, type DbClient } from "@repo/db";

/** The cause of a refusal to a Suspended player, so a client can tell it from any other refusal. */
export class SuspendedAccountError extends Error {
  override name = "SuspendedAccountError";
}

/** Null when signed out, and while the Clerk webhook has not written the row yet. */
export async function loadAccount(database: DbClient, clerkId: string | null) {
  if (!clerkId) {
    return null;
  }
  const account = await database.query.user.findFirst({
    where: eq(user.clerkId, clerkId),
    columns: { id: true, suspendedAt: true },
  });
  return account ?? null;
}
