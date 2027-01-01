import { type createTRPCContext } from "#src/trpc";

/** A database that only answers the account read every signed-in door makes: no `user` row. */
export const NO_ACCOUNT_DB = {
  query: { user: { findFirst: async () => undefined } },
} as unknown as Parameters<typeof createTRPCContext>[0]["db"];
