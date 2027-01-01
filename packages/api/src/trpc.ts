/**
 * YOU PROBABLY DON'T NEED TO EDIT THIS FILE, UNLESS:
 * 1. You want to modify request context (see Part 1).
 * 2. You want to create a new middleware or type of procedure (see Part 3).
 *
 * TL;DR - This is where all the tRPC server stuff is created and plugged in. The pieces you will
 * need to use are documented accordingly near the end.
 */

import { DEFAULT_LOCALE, pickLocale, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { ZodError } from "zod";

import { noteAppOpened } from "#src/activity/note-app-opened";
import { loadAccount, SuspendedAccountError } from "#src/auth/account";
import { requireAdmin } from "#src/auth/require-admin";
import { requireLevelSetter } from "#src/auth/require-level-setter";
import { requireOperator } from "#src/auth/require-operator";
import { type db } from "#src/db";
import { signMediaUrls } from "#src/storage/media-urls";

export type PublicMetadata = Record<string, unknown>;

/**
 * 1. CONTEXT
 *
 * This section defines the "contexts" that are available in the backend API.
 *
 * These allow you to access things when processing a request, like the database, the session, etc.
 *
 * This helper generates the "internals" for a tRPC context. The API handler and RSC clients each
 * wrap this and provides the required context.
 *
 * @see https://trpc.io/docs/server/context
 */
export type TRPCContextHost = {
  db: typeof db;
  userId: string | null;
  getPublicMetadata: () => Promise<PublicMetadata | undefined>;
  headers: Headers;
  webOrigin: string;
  locale: Locale;
};

export const createTRPCContext = (host: TRPCContextHost) => {
  let account: ReturnType<typeof loadAccount> | undefined;
  return {
    ...host,
    /** The caller's `user` row id and suspension, read once per request. */
    getAccount: () => (account ??= loadAccount(host.db, host.userId)),
  };
};

export function requestLocale(headers: Headers): Locale {
  return pickLocale(headers.get("accept-language"));
}

/**
 * 2. INITIALIZATION
 *
 * This is where the tRPC API is initialized, connecting the context and transformer. We also parse
 * ZodErrors so that you get typesafety on the frontend if your procedure fails due to validation
 * errors on the backend.
 */
/**
 * Development mode is opt-in: only NODE_ENV=development sends stack traces and
 * internal error messages to clients, and adds the artificial delay.
 */
const isDev = process.env.NODE_ENV === "development";

const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
  isDev,
  errorFormatter({ shape, error, ctx }) {
    const internal = shape.data.code === "INTERNAL_SERVER_ERROR";
    const data = { ...shape.data };
    if (!isDev) delete data.stack;
    return {
      ...shape,
      message:
        internal && !isDev
          ? messagesFor(ctx?.locale ?? DEFAULT_LOCALE).common.somethingWentWrong
          : shape.message,
      data: {
        ...data,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
        suspended: error.cause instanceof SuspendedAccountError,
      },
    };
  },
});

/**
 * Create a server-side caller.
 *
 * @see https://trpc.io/docs/server/server-side-calls
 */
export const createCallerFactory = t.createCallerFactory;

/**
 * 3. ROUTER & PROCEDURE (THE IMPORTANT BIT)
 *
 * These are the pieces you use to build your tRPC API. You should import these a lot in the
 * "/src/routers" directory.
 */

/**
 * This is how you create new routers and sub-routers in your tRPC API.
 *
 * @see https://trpc.io/docs/router
 */
export const createTRPCRouter = t.router;

/**
 * Middleware for timing procedure execution and adding an artificial delay in development.
 *
 * You can remove this if you don't like it, but it can help catch unwanted waterfalls by simulating
 * network latency that would occur in production but not in local development.
 */
const timingMiddleware = t.middleware(async ({ next, path }) => {
  const start = Date.now();

  if (isDev) {
    // artificial delay in dev
    const waitMs = Math.floor(Math.random() * 400) + 100;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }

  const result = await next();

  const end = Date.now();
  console.log(`[TRPC] ${path} took ${end - start}ms to execute`);

  return result;
});

/**
 * Rows store media as `/api/media/...` paths. Clients load images straight from the bucket, so
 * every output leaves with those paths swapped for presigned bucket URLs (ADR-0034).
 */
const mediaUrlMiddleware = t.middleware(async ({ next }) => {
  const result = await next();
  if (!result.ok) {
    return result;
  }
  return { ...result, data: await signMediaUrls(result.data) };
});

const baseProcedure = t.procedure.use(timingMiddleware).use(mediaUrlMiddleware);

/**
 * Public (unauthenticated) procedure
 *
 * This is the base piece you use to build new queries and mutations on your tRPC API. It does not
 * guarantee that a user querying is authorized, but you can still access user session data if they
 * are logged in.
 */
export const publicProcedure = baseProcedure;

/**
 * Protected (authenticated) procedure
 *
 * If you want a query or mutation to ONLY be accessible to logged in users, use this. It verifies
 * the session is valid and guarantees `ctx.userId` is not null. A Suspended player is refused here,
 * so every signed-in door refuses them (ADR-0130), and the first call of the day records that the
 * player opened Temba (ADR-0131).
 *
 * @see https://trpc.io/docs/procedures
 */
export const protectedProcedure = baseProcedure.use(
  async ({ ctx, next, path }) => {
    if (!ctx.userId) {
      throw new TRPCError({ code: "UNAUTHORIZED" });
    }
    const account = await ctx.getAccount();
    if (account?.suspendedAt) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: messagesFor(ctx.locale).auth.errors.accountSuspended,
        cause: new SuspendedAccountError(),
      });
    }
    if (account && !path.startsWith("admin.")) {
      await noteAppOpened(ctx.db, account.id);
    }
    return next({
      ctx: {
        userId: ctx.userId,
      },
    });
  },
);

/**
 * Operator procedure
 *
 * Clerk `publicMetadata.operator === true`.
 */
export const operatorProcedure = protectedProcedure.use(
  async ({ ctx, next }) => {
    await requireOperator(ctx, ctx.locale);
    return next();
  },
);

/**
 * Level setter procedure
 *
 * Clerk `publicMetadata.levelSetter === true`. Independent of Operator.
 */
export const levelSetterProcedure = protectedProcedure.use(
  async ({ ctx, next }) => {
    await requireLevelSetter(ctx, ctx.locale);
    return next();
  },
);

/**
 * Admin procedure: every read of the admin dashboard.
 *
 * Clerk `publicMetadata.admin` is `"system"` or `"support"` (ADR-0130). An Operator is not an Admin.
 */
export const adminProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  return next({ ctx: { admin: await requireAdmin(ctx) } });
});

/** System admin procedure: every admin action, and the phone number reveal. */
export const systemAdminProcedure = protectedProcedure.use(
  async ({ ctx, next }) => {
    return next({ ctx: { admin: await requireAdmin(ctx, "system") } });
  },
);
