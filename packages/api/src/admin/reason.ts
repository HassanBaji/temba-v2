import { z } from "zod";

import { ADMIN_REASON_MAX_LENGTH } from "@repo/db";

export const ADMIN_REASON_MIN_LENGTH = 5;

/** The written reason every admin action needs (ADR-0130). */
export const adminReason = z
  .string()
  .trim()
  .min(ADMIN_REASON_MIN_LENGTH, "Write a reason of at least 5 characters")
  .max(ADMIN_REASON_MAX_LENGTH);

export type AdminActor = { userId: string; role: "system" | "support" };
