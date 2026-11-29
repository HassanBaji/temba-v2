import { and, count, eq, inArray } from "drizzle-orm";

import {
  courts,
  gameCourts,
  games,
  venues,
  type DbClient as RepoDbClient,
} from "@repo/db";

import {
  resolveSocialCourtCount,
  roundCourtNumbers,
  socialCourtCount,
  socialMatchCourtLabel,
} from "@repo/domain/social-courts";
import { sportOrDefault } from "@repo/domain/sport";
import type { Locale } from "@repo/i18n/locale";

import { type db } from "#src/db";
import { type GameRow } from "#src/games/access";

type DbClient =
  | typeof db
  | Parameters<Parameters<typeof db.transaction>[0]>[0]
  | RepoDbClient;

export type SocialCourts = {
  /** How many Courts the Social plays on, named or not (ADR-0116). */
  courtCount: number;
  /** The named Courts in name order: they take Court numbers from 1. */
  named: { id: string; name: string }[];
  /** False on a Social from before Court numbers, whose Matches carry none. */
  numbersCourts: boolean;
};

type SocialGame = Pick<GameRow, "id" | "courtCount" | "teamsAllowed">;

function byName(
  left: { id: string; name: string },
  right: { id: string; name: string },
) {
  return left.name.localeCompare(right.name) || left.id.localeCompare(right.id);
}

export function socialCourtsOf(
  game: Pick<GameRow, "courtCount" | "teamsAllowed">,
  recorded: readonly { id: string; name: string }[],
): SocialCourts {
  const named = [...recorded].sort(byName);
  return {
    courtCount: resolveSocialCourtCount({
      courtCount: game.courtCount,
      teamsAllowed: game.teamsAllowed,
      recordedCourtCount: named.length,
    }),
    named,
    numbersCourts: game.courtCount != null,
  };
}

export async function loadSocialCourts(
  database: DbClient,
  game: SocialGame,
): Promise<SocialCourts> {
  const rows = await database.query.gameCourts.findMany({
    where: eq(gameCourts.gameId, game.id),
    with: { court: { columns: { id: true, name: true } } },
  });
  return socialCourtsOf(
    game,
    rows.flatMap((row) => (row.court ? [row.court] : [])),
  );
}

export type RoundCourtPlace = {
  courtNumber: number | null;
  courtId: string | null;
};

/** The Court of each Match position in a Round: its number, and the named Court at that number. */
export function roundCourtPlaces(
  social: SocialCourts,
  matchCount: number,
): RoundCourtPlace[] {
  return roundCourtNumbers(matchCount, social.courtCount).map(
    (courtNumber) => ({
      courtNumber,
      courtId:
        courtNumber == null
          ? null
          : (social.named[courtNumber - 1]?.id ?? null),
    }),
  );
}

/** Reads a Social Match's Court as its screens print it. */
export function socialCourtNamer(social: SocialCourts, locale: Locale) {
  return (match: { courtName: string | null; courtNumber: number | null }) =>
    socialMatchCourtLabel(
      match,
      {
        namedCourtCount: social.named.length,
        numbersCourts: social.numbersCourts,
      },
      locale,
    );
}

/**
 * The Courts a Venue has on record in a sport: what caps a Social's Court
 * count. An archived Venue offers none to pick, so it caps nothing.
 */
export async function venueCourtCount(
  database: DbClient,
  venueId: string,
  sport: string | null | undefined,
) {
  const venue = await database.query.venues.findFirst({
    where: eq(venues.id, venueId),
    columns: { archivedAt: true },
  });
  if (!venue || venue.archivedAt) {
    return 0;
  }
  const [row] = await database
    .select({ value: count() })
    .from(courts)
    .where(
      and(eq(courts.venueId, venueId), eq(courts.sport, sportOrDefault(sport))),
    );
  return row?.value ?? 0;
}

/**
 * Works a Social's Court count out again for a new size or Venue and stores
 * it. The Courts named past the new count are dropped, last in name order
 * first.
 */
export async function restoreSocialCourtCount(
  database: DbClient,
  game: Pick<GameRow, "id" | "tournamentShape" | "sport" | "teamsAllowed">,
  change: { teamCount: number; venueId: string },
) {
  const courtCount = socialCourtCount({
    tournamentShape: game.tournamentShape,
    teamCount: change.teamCount,
    venueCourtCount: await venueCourtCount(
      database,
      change.venueId,
      game.sport,
    ),
  });
  await database
    .update(games)
    .set({ courtCount, updatedAt: new Date() })
    .where(eq(games.id, game.id));
  const { named } = await loadSocialCourts(database, {
    id: game.id,
    courtCount,
    teamsAllowed: change.teamCount,
  });
  const dropped = named.slice(courtCount).map((court) => court.id);
  if (dropped.length > 0) {
    await database
      .delete(gameCourts)
      .where(
        and(
          eq(gameCourts.gameId, game.id),
          inArray(gameCourts.courtId, dropped),
        ),
      );
  }
  return courtCount;
}
