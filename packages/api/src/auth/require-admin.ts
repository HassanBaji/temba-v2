import { TRPCError } from "@trpc/server";

import { type loadAccount } from "#src/auth/account";

export type AdminRole = "system" | "support";

export function adminRoleFromMetadata(
  publicMetadata: Record<string, unknown> | undefined,
): AdminRole | null {
  const role = publicMetadata?.admin;
  return role === "system" || role === "support" ? role : null;
}

/**
 * Clerk `publicMetadata.admin` is the only source of an admin role, with no
 * in-app grant or revoke (ADR-0130). Returns who acts, for the audit log.
 */
export async function requireAdmin(
  ctx: {
    getPublicMetadata: () => Promise<Record<string, unknown> | undefined>;
    getAccount: () => ReturnType<typeof loadAccount>;
  },
  needed?: "system",
): Promise<{ role: AdminRole; userId: string }> {
  const role = adminRoleFromMetadata(await ctx.getPublicMetadata());
  const account = role ? await ctx.getAccount() : null;
  if (!role || !account) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Admins only" });
  }
  if (needed === "system" && role !== "system") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Support can look, but not change anything",
    });
  }
  return { role, userId: account.id };
}
