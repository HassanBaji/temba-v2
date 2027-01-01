import { adminRouter } from "#src/routers/admin";
import { bookingsRouter } from "#src/routers/bookings";
import { challengeRequestsRouter } from "#src/routers/challengeRequests";
import { challengesRouter } from "#src/routers/challenges";
import { gameAlbumRouter } from "#src/routers/gameAlbum";
import { gamePaymentsRouter } from "#src/routers/gamePayments";
import { gamesRouter } from "#src/routers/games";
import { groupsRouter } from "#src/routers/groups";
import { liveBoardsRouter } from "#src/routers/liveBoards";
import { maidanRouter } from "#src/routers/maidan";
import { marksRouter } from "#src/routers/marks";
import { notificationsRouter } from "#src/routers/notifications";
import { ratingsRouter } from "#src/routers/ratings";
import { seriesRouter } from "#src/routers/series";
import { teamsRouter } from "#src/routers/teams";
import { usersRouter } from "#src/routers/users";
import { venuesRouter } from "#src/routers/venues";
import { createCallerFactory, createTRPCRouter } from "#src/trpc";

/**
 * This is the primary router for your server.
 *
 * All routers added in /routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  admin: adminRouter,
  bookings: bookingsRouter,
  challengeRequests: challengeRequestsRouter,
  challenges: challengesRouter,
  gameAlbum: gameAlbumRouter,
  gamePayments: gamePaymentsRouter,
  games: gamesRouter,
  groups: groupsRouter,
  liveBoards: liveBoardsRouter,
  maidan: maidanRouter,
  marks: marksRouter,
  notifications: notificationsRouter,
  ratings: ratingsRouter,
  series: seriesRouter,
  teams: teamsRouter,
  users: usersRouter,
  venues: venuesRouter,
});
// export type definition of API
export type AppRouter = typeof appRouter;

/**
 * Create a server-side caller for the tRPC API.
 * @example
 * const trpc = createCaller(createContext);
 * const res = await trpc.post.all();
 *       ^? Post[]
 */
export const createCaller = createCallerFactory(appRouter);
