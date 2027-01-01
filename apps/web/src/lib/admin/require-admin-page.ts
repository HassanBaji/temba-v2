import "server-only";

import { TRPCClientError } from "@trpc/client";
import { notFound } from "next/navigation";
import { cache } from "react";

import { createApiClient } from "~/trpc/api-client";

/**
 * Every `/admin` page calls this before it renders: to anyone who is not an
 * Admin or Support, the dashboard does not exist. The API checks the role
 * again on every call, so this hides the pages and that guards the data.
 */
export const requireAdminPage = cache(async () => {
  const api = await createApiClient({ signedIn: true });
  try {
    return await api.admin.me.query();
  } catch (error) {
    const code =
      error instanceof TRPCClientError
        ? (error.data as { code?: string } | null)?.code
        : undefined;
    if (code === "FORBIDDEN" || code === "UNAUTHORIZED") {
      notFound();
    }
    throw error;
  }
});
