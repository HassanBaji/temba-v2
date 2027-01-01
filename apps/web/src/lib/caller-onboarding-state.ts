import "server-only";

import { auth } from "@clerk/nextjs/server";
import { TRPCClientError } from "@trpc/client";
import { cache } from "react";

import { type AppRouter } from "@repo/api/types";

import { type DashboardOnboardingState } from "~/lib/dashboard-onboarding-gate";
import { createApiClient } from "~/trpc/api-client";

function isSuspendedError(error: unknown) {
  return (
    error instanceof TRPCClientError &&
    (error as TRPCClientError<AppRouter>).data?.suspended === true
  );
}

/**
 * Whether the caller's `user` row exists yet, for the dashboard gate.
 *
 * Read through `users.onboardingState` on the API, wrapped in React `cache` so
 * sibling RSCs on the same request share it. A missing `user` row is the Clerk
 * `user.created` webhook race: the API answers it as `provisioning`, and the
 * gate answers that with the wait screen rather than `UNAUTHORIZED`. A
 * signed-out caller reads as provisioning without calling the API —
 * `middleware.ts` has already turned real signed-out traffic away, so that
 * only happens on the development design preview.
 */
export const loadCallerOnboardingState = cache(
  async (): Promise<DashboardOnboardingState> => {
    const { userId } = await auth();

    if (!userId) {
      return { provisioning: true };
    }

    const api = await createApiClient({ signedIn: true });
    try {
      const state = await api.users.onboardingState.query();
      return { provisioning: state.provisioning };
    } catch (error) {
      if (isSuspendedError(error)) {
        return { provisioning: false, suspended: true };
      }
      throw error;
    }
  },
);
