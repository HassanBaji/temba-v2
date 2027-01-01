import { TRPCError } from "@trpc/server";
import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

import {
  gamePlayers,
  games,
  gameTeams,
  gameWaitlist,
  groups,
  matches,
  matchScoreEntries,
  trackingStarts,
  user,
  venues,
} from "@repo/db";
import { footballBibName } from "@repo/domain/football-lineup";
import { americanoTable, isAmericano } from "@repo/domain/tournament-americano";
import {
  isKingOfTheCourt,
  kingFinalOrderOf,
} from "@repo/domain/tournament-king";

import { gameStatus } from "#src/admin/sql";
import {
  americanoResults,
  loadAmericanoFixedPairs,
  loadAmericanoMatches,
  loadAmericanoPlayers,
} from "#src/games/americano-matches";
import { listPoolTables } from "#src/routers/games/poolTables";
import { type db } from "#src/db";
import { adminProcedure } from "#src/trpc";

type DbClient = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

type StandingRow = {
  id: string;
  place: number | null;
  name: string;
  played: number | null;
  won: number | null;
  drawn: number | null;
  lost: number | null;
  points: number | null;
};

export type Standing = { title: string | null; rows: StandingRow[] };

type GameRow = typeof games.$inferSelect;

async function loadStandings(
  database: DbClient,
  game: GameRow,
): Promise<Standing[]> {
  if (isAmericano(game.format, game.tournamentShape)) {
    const [players, rows, pairs] = await Promise.all([
      loadAmericanoPlayers(database, game.id),
      loadAmericanoMatches(database, game.id),
      loadAmericanoFixedPairs(database, game.id),
    ]);
    const nameOf = new Map(players.map((p) => [p.gamePlayerId, p.name]));
    return [
      {
        title: null,
        rows: americanoTable(
          players.map((p) => p.gamePlayerId),
          americanoResults(rows),
          pairs,
        ).map((row) => ({
          id: row.playerId,
          place: row.place,
          name: nameOf.get(row.playerId) ?? "",
          played: row.played,
          won: row.won,
          drawn: row.drawn,
          lost: row.lost,
          points: row.gamesWon,
        })),
      },
    ];
  }
  if (isKingOfTheCourt(game.format, game.tournamentShape)) {
    const teams = await database.query.gameTeams.findMany({
      where: eq(gameTeams.gameId, game.id),
      with: { players: { with: { gamePlayer: { with: { user: true } } } } },
    });
    return [
      {
        title: null,
        rows: kingFinalOrderOf(teams).placed.map((team) => ({
          id: team.id,
          place: team.finalPlace,
          name:
            team.players
              .flatMap((link) => link.gamePlayer.user?.name ?? [])
              .join(" / ") ||
            (team.name ?? ""),
          played: null,
          won: null,
          drawn: null,
          lost: null,
          points: null,
        })),
      },
    ];
  }
  // The Organizer may see every Game of theirs, so the table is read as them.
  const tables = await listPoolTables(database, {
    gameId: game.id,
    userId: game.createdBy,
  });
  const pools = tables?.pools ?? [];
  return pools.map((pool, index) => ({
    title: pools.length > 1 ? `Pool ${String.fromCharCode(65 + index)}` : null,
    rows: pool.rows.map((row) => ({
      id: row.gameTeamId,
      place: row.position,
      name: row.name,
      played: row.played,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      points: row.points,
    })),
  }));
}

/** One Game: who plays, where, who made it, each Match and every score it has held. */
export async function loadAdminGame(
  database: DbClient,
  args: { id: string; now?: Date },
) {
  const [row] = await database
    .select({
      game: games,
      status: gameStatus(args.now ?? new Date()),
      venueName: venues.name,
      groupName: groups.name,
      organizerName: user.name,
      waiting:
        sql<number>`(${sql`select count(*) from ${gameWaitlist} where ${gameWaitlist.gameId} = ${games.id}`})`.mapWith(
          Number,
        ),
    })
    .from(games)
    .innerJoin(venues, eq(venues.id, games.venueId))
    .innerJoin(user, eq(user.id, games.createdBy))
    .leftJoin(groups, eq(groups.id, games.groupId))
    .where(eq(games.id, args.id));
  if (!row) {
    throw new TRPCError({ code: "NOT_FOUND", message: "No such Game" });
  }
  const { game } = row;

  const [players, teams, matchRows, historyStart] = await Promise.all([
    database.query.gamePlayers.findMany({
      where: eq(gamePlayers.gameId, game.id),
      orderBy: [asc(gamePlayers.createdAt), asc(gamePlayers.id)],
      columns: { id: true, footballRole: true, createdAt: true },
      with: {
        user: { columns: { id: true, name: true } },
        gameTeamPlayers: { columns: { gameTeamId: true, position: true } },
      },
    }),
    database.query.gameTeams.findMany({
      where: eq(gameTeams.gameId, game.id),
      orderBy: asc(gameTeams.sideIndex),
      columns: { id: true, name: true, bib: true, sideIndex: true },
    }),
    database.query.matches.findMany({
      where: eq(matches.gameId, game.id),
      orderBy: [
        asc(matches.roundNumber),
        asc(matches.knockoutRound),
        asc(matches.knockoutPosition),
        asc(matches.courtNumber),
        asc(matches.createdAt),
      ],
      with: {
        sets: { orderBy: (set, { asc: up }) => up(set.setNumber) },
        americanoSeats: { columns: { gamePlayerId: true, slot: true } },
      },
    }),
    database.query.trackingStarts.findFirst({
      where: eq(trackingStarts.key, "score_history"),
    }),
  ]);
  const scoreHistory =
    matchRows.length === 0
      ? []
      : await database
          .select({
            id: matchScoreEntries.id,
            matchId: matchScoreEntries.matchId,
            sets: matchScoreEntries.sets,
            source: matchScoreEntries.source,
            createdAt: matchScoreEntries.createdAt,
            enteredById: user.id,
            enteredByName: user.name,
          })
          .from(matchScoreEntries)
          .leftJoin(user, eq(user.id, matchScoreEntries.enteredByUserId))
          .where(
            inArray(
              matchScoreEntries.matchId,
              matchRows.map((match) => match.id),
            ),
          )
          .orderBy(
            desc(matchScoreEntries.createdAt),
            desc(matchScoreEntries.id),
          );

  const registered = players.flatMap((seat) =>
    seat.user
      ? [
          {
            gamePlayerId: seat.id,
            id: seat.user.id,
            name: seat.user.name,
            footballRole: seat.footballRole,
            joinedAt: seat.createdAt,
            gameTeamId: seat.gameTeamPlayers[0]?.gameTeamId ?? null,
            position: seat.gameTeamPlayers[0]?.position ?? null,
          },
        ]
      : [],
  );
  const teamName = (gameTeamId: string | null) => {
    const team = teams.find((item) => item.id === gameTeamId);
    if (!team) {
      return null;
    }
    const names = registered
      .filter((seat) => seat.gameTeamId === team.id)
      .map((seat) => seat.name);
    return game.sport === "football"
      ? (team.name ??
          footballBibName(team.bib, team.sideIndex === 2 ? 2 : 1, "en"))
      : names.join(" / ") || team.name;
  };
  const sideName = (match: (typeof matchRows)[number], slot: 1 | 2) =>
    teamName(slot === 1 ? match.slot1GameTeamId : match.slot2GameTeamId) ??
    (match.americanoSeats
      .filter((seat) => seat.slot === slot)
      .flatMap(
        (seat) =>
          registered.find((item) => item.gamePlayerId === seat.gamePlayerId)
            ?.name ?? [],
      )
      .join(" / ") ||
      `Side ${slot}`);

  return {
    id: game.id,
    name: game.name,
    sport: game.sport,
    format: game.format,
    shape: game.tournamentShape,
    status: row.status,
    windowStart: game.windowStart,
    windowEnd: game.windowEnd,
    createdAt: game.createdAt,
    cancelledAt: game.cancelledAt,
    playedWithoutScoreAt: game.playedWithoutScoreAt,
    drawPostedAt: game.drawPostedAt,
    playersAllowed: game.playersAllowed,
    roundCount: game.roundCount,
    rated: game.rated,
    isPublic: game.isPublic,
    waiting: row.waiting,
    venue: { id: game.venueId, name: row.venueName },
    group: game.groupId ? { id: game.groupId, name: row.groupName } : null,
    organizer: { id: game.createdBy, name: row.organizerName },
    players: registered.map((seat) => ({
      ...seat,
      side: teamName(seat.gameTeamId),
    })),
    matches: matchRows.map((match) => ({
      id: match.id,
      status: match.status,
      roundNumber: match.roundNumber,
      knockoutRound: match.knockoutRound,
      notFinishedAt: match.notFinishedAt,
      side1: sideName(match, 1),
      side2: sideName(match, 2),
      sets: match.sets.flatMap((set): [number, number][] =>
        set.slot1GamesWon === null || set.slot2GamesWon === null
          ? []
          : [[set.slot1GamesWon, set.slot2GamesWon]],
      ),
    })),
    scoreHistory,
    scoreHistorySince: historyStart?.startedAt ?? null,
    standings:
      game.format === "friendly_game"
        ? []
        : await loadStandings(database, game),
  };
}

export const game = adminProcedure
  .input(z.object({ id: z.string().uuid() }))
  .query(({ ctx, input }) => loadAdminGame(ctx.db, input));
