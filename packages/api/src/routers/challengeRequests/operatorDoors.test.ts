import { describe, expect, it } from "vitest";

import { createCaller } from "#src/root";
import { NO_ACCOUNT_DB } from "#src/test/account-stub.test-support";
import { createTRPCContext } from "#src/trpc";

function callerFor(metadata: Record<string, unknown> | undefined) {
  return createCaller(() =>
    createTRPCContext({
      db: NO_ACCOUNT_DB,
      userId: "user_clerk",
      getPublicMetadata: async () => metadata,
      headers: new Headers(),
      webOrigin: "https://temba.example",
      locale: "en",
    }),
  );
}

describe("Operator Challenge request doors", () => {
  it.each([undefined, {}, { operator: false }, { levelSetter: true }])(
    "refuse callers who are not Operators (%j)",
    async (metadata) => {
      const { challengeRequests } = callerFor(metadata);
      const requestId = crypto.randomUUID();
      const forbidden = { code: "FORBIDDEN" };

      await expect(challengeRequests.listForOperator()).rejects.toMatchObject(
        forbidden,
      );
      await expect(
        challengeRequests.agree({ requestId }),
      ).rejects.toMatchObject(forbidden);
      await expect(
        challengeRequests.suggest({
          requestId,
          startsAt: new Date("2026-11-13T18:00:00Z"),
        }),
      ).rejects.toMatchObject(forbidden);
      await expect(
        challengeRequests.post({ requestId, pricePerPlayerFils: 1500 }),
      ).rejects.toMatchObject(forbidden);
      await expect(
        challengeRequests.decline({ requestId, reason: "The field is taken" }),
      ).rejects.toMatchObject(forbidden);
    },
  );
});
