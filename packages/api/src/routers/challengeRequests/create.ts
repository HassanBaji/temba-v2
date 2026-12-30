import { TRPCError } from "@trpc/server";
import { count, eq } from "drizzle-orm";
import { z } from "zod";

import { challengeRequests, teamMembers, teams } from "@repo/db";
import {
  CHALLENGE_DEFAULT_DURATION_MINUTES,
  CHALLENGE_NOTE_MAX,
  challengeFormatMessage,
  challengeFormatProblem,
  challengeLevelRangeInverted,
  challengeNoteTooLong,
} from "@repo/domain/challenge-form";
import {
  CHALLENGE_REQUEST_LIVE_CAP,
  CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
  challengeRequestDeadline,
  requestStartProblem,
} from "@repo/domain/challenge-request";
import { LEVEL_TENTHS_MAX, LEVEL_TENTHS_MIN } from "@repo/domain/level-range";
import { DEFAULT_LOCALE, type Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { resolveAppUser } from "#src/auth/resolve-app-user";
import { loadLiveRequestCounts } from "#src/challenge-requests/live-requests";
import { liveVenuesOfferingSport } from "#src/challenges/venues-for-sport";
import { type db } from "#src/db";
import { enqueueAt } from "#src/jobs/enqueue";
import { challengeRequestExpireJob } from "#src/jobs/specs";
import { notifyRequestReceived } from "#src/notifications/notify-challenge-request";
import { userActsForTeam } from "#src/teams/acts-for-team";
import { requireTeam } from "#src/teams/helpers/require-team";
import { loadTeamMatches } from "#src/teams/team-record";
import { protectedProcedure } from "#src/trpc";

type DbClient = typeof db;

const levelTenths = z
  .number()
  .int()
  .min(LEVEL_TENTHS_MIN)
  .max(LEVEL_TENTHS_MAX)
  .nullable()
  .optional();

export const createChallengeRequestInput = z.object({
  teamId: z.string().uuid(),
  sideSize: z.number().int().nullable().optional(),
  levelMinTenths: levelTenths,
  levelMaxTenths: levelTenths,
  venueId: z.string().uuid(),
  startsAt: z.date(),
  note: z.string().max(1000).nullable().optional(),
  nudgeTeamId: z.string().uuid().nullable().optional(),
});

export type CreateChallengeRequestInput = z.input<
  typeof createChallengeRequestInput
>;

function refuse(message: string): never {
  throw new TRPCError({ code: "BAD_REQUEST", message });
}

/**
 * A Rematch names another Team of the same sport that the asking Team has
 * completed at least one Match against.
 */
async function requireRematchTeam(
  database: DbClient,
  askingTeam: Pick<typeof teams.$inferSelect, "id" | "sport">,
  nudgeTeamId: string,
  locale: Locale,
) {
  const m = messagesFor(locale).challenge.errors;
  if (nudgeTeamId === askingTeam.id) {
    refuse(m.nudgeOwn);
  }
  const nudgeTeam = await database.query.teams.findFirst({
    where: eq(teams.id, nudgeTeamId),
    columns: { id: true, sport: true },
  });
  if (!nudgeTeam) {
    refuse(m.nudgeNotPlayed);
  }
  if (nudgeTeam.sport !== askingTeam.sport) {
    refuse(m.nudgeSport);
  }
  const played = (await loadTeamMatches(database, [askingTeam.id])).get(
    askingTeam.id,
  );
  if (!played?.some((match) => match.opponentTeamId === nudgeTeam.id)) {
    refuse(m.nudgeNotPlayed);
  }
  return nudgeTeam.id;
}

/**
 * Ask Temba for a Versus game for a Team the User acts for: a Format on
 * football that the Roster can field, none on padel and both players, a Level
 * wanted that is not inverted, a live Venue that offers the sport, and a start
 * a day to thirty days ahead. A Team holds at most three live requests and
 * open posted Challenges together. A Rematch names a Team already played,
 * nudged once the Challenge is posted. The request expires an hour before its
 * start unless it is posted; every Operator is told.
 */
export async function createChallengeRequest(
  database: DbClient,
  args: CreateChallengeRequestInput & {
    userId: string;
    now?: Date;
    locale?: Locale;
  },
) {
  const input = createChallengeRequestInput.parse(args);
  const now = args.now ?? new Date();
  const locale = args.locale ?? DEFAULT_LOCALE;
  const m = messagesFor(locale);

  const team = await requireTeam(database, input.teamId, locale);
  if (!(await userActsForTeam(database, team, args.userId))) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: m.challenge.errors.notActing,
    });
  }

  const note = input.note?.trim() ?? "";
  if (challengeNoteTooLong(note)) {
    refuse(m.challenge.errors.noteTooLong(CHALLENGE_NOTE_MAX));
  }
  const levelMinTenths = input.levelMinTenths ?? null;
  const levelMaxTenths = input.levelMaxTenths ?? null;
  if (challengeLevelRangeInverted(levelMinTenths, levelMaxTenths)) {
    refuse(m.level.rangeInverted);
  }

  const [roster] = await database
    .select({ count: count() })
    .from(teamMembers)
    .where(eq(teamMembers.teamId, team.id));
  const rosterCount = roster?.count ?? 0;
  const sideSize = input.sideSize ?? null;
  const formatProblem = challengeFormatProblem({
    sport: team.sport,
    sideSize,
    rosterCount,
  });
  if (formatProblem) {
    refuse(
      challengeFormatMessage(formatProblem, { sideSize, rosterCount }, locale),
    );
  }

  const offering = await liveVenuesOfferingSport(database, team.sport, [
    input.venueId,
  ]);
  if (offering.length !== 1) {
    refuse(m.challenge.errors.venueSport[team.sport]);
  }
  const startProblem = requestStartProblem(input.startsAt, now);
  if (startProblem) {
    refuse(
      startProblem === "too_soon"
        ? m.challengeRequest.errors.startTooSoon
        : m.challengeRequest.errors.startTooFar(
            CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
          ),
    );
  }
  const nudgeTeamId = input.nudgeTeamId
    ? await requireRematchTeam(database, team, input.nudgeTeamId, locale)
    : null;

  return database.transaction(async (tx) => {
    // The Team row is the lock two requests sent at once wait on, so the cap holds.
    const [locked] = await tx
      .select({ id: teams.id })
      .from(teams)
      .where(eq(teams.id, team.id))
      .for("update");
    if (!locked) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: m.team.notFound.title,
      });
    }
    const live = (await loadLiveRequestCounts(tx, [team.id], now)).get(team.id);
    if ((live ?? 0) >= CHALLENGE_REQUEST_LIVE_CAP) {
      throw new TRPCError({
        code: "CONFLICT",
        message: m.challengeRequest.errors.capReached(
          CHALLENGE_REQUEST_LIVE_CAP,
        ),
      });
    }
    const [created] = await tx
      .insert(challengeRequests)
      .values({
        teamId: team.id,
        sport: team.sport,
        requestedBy: args.userId,
        sideSize,
        levelMinTenths,
        levelMaxTenths,
        venueId: input.venueId,
        startsAt: input.startsAt,
        durationMinutes: CHALLENGE_DEFAULT_DURATION_MINUTES[team.sport],
        note: note.length > 0 ? note : null,
        nudgeTeamId,
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    if (!created) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
    }
    await enqueueAt(
      tx,
      challengeRequestExpireJob(created.id),
      challengeRequestDeadline(created),
    );
    await notifyRequestReceived(tx, {
      requestId: created.id,
      teamId: team.id,
      actorUserId: args.userId,
    });
    return { id: created.id };
  });
}

export const createProcedure = protectedProcedure
  .input(createChallengeRequestInput)
  .mutation(async ({ ctx, input }) => {
    const appUser = await resolveAppUser(ctx.userId);
    return createChallengeRequest(ctx.db, {
      ...input,
      userId: appUser.id,
      locale: ctx.locale,
    });
  });
