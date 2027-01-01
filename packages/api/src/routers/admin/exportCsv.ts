import { z } from "zod";

import { csvText, csvTime, type CsvValue } from "#src/admin/csv";
import { type db } from "#src/db";
import { ADMIN_EXPORT_ROWS } from "#src/admin/sql";
import { adminProcedure } from "#src/trpc";

import { activityInput, listActivity } from "./activity";
import { auditLogInput, listAuditLog } from "./auditLog";
import { gamesInput, listAdminGames } from "./games";
import { groupsInput, listAdminGroups } from "./groups";
import { inactivePlayersInput, listInactivePlayers } from "./inactivePlayers";
import { listPlayers, playersInput } from "./players";
import { listSocials, socialsInput } from "./socials";
import { listAdminTeams, teamsInput } from "./teams";
import { listAdminVenues, venuesInput } from "./venues";

const exportInput = z.discriminatedUnion("table", [
  playersInput.extend({ table: z.literal("players") }),
  activityInput.extend({ table: z.literal("activity") }),
  gamesInput.extend({ table: z.literal("games") }),
  groupsInput.extend({ table: z.literal("groups") }),
  socialsInput.extend({ table: z.literal("socials") }),
  teamsInput.extend({ table: z.literal("teams") }),
  venuesInput.extend({ table: z.literal("venues") }),
  inactivePlayersInput.extend({ table: z.literal("inactive") }),
  auditLogInput.extend({ table: z.literal("audit") }),
]);

const all = { limit: ADMIN_EXPORT_ROWS, offset: 0 };
const score = (sets: readonly (readonly [number, number])[] | undefined) =>
  sets?.map((set) => set.join("–")).join(" ");

type Table = { columns: string[]; rows: CsvValue[][]; total: number };

async function tableFor(
  database: typeof db,
  input: z.infer<typeof exportInput>,
): Promise<Table> {
  switch (input.table) {
    case "players": {
      const { rows, total } = await listPlayers(database, { ...input, ...all });
      return {
        total,
        columns: [
          "Id",
          "Name",
          "Status",
          "Sports",
          "Football OVR",
          "Padel Level",
          input.sport ? `Games played (${input.sport})` : "Games played",
          "Groups",
          "Last active",
          "Joined",
        ],
        rows: rows.map((row) => [
          row.id,
          row.name,
          row.status,
          row.sports?.join(" "),
          row.football,
          row.padel,
          row.gamesPlayed,
          row.groupCount,
          csvTime(row.lastActiveAt),
          csvTime(row.joinedAt),
        ]),
      };
    }
    case "activity": {
      const { items, nextCursor } = await listActivity(database, {
        ...input,
        limit: ADMIN_EXPORT_ROWS,
      });
      return {
        total: nextCursor ? ADMIN_EXPORT_ROWS + 1 : items.length,
        columns: [
          "Time",
          "Event",
          "Sport",
          "Player",
          "Game",
          "Venue",
          "Group",
          "Team",
          "Before",
          "After",
        ],
        rows: items.map((item) => [
          csvTime(item.createdAt),
          item.type,
          item.sport,
          item.userName,
          item.gameId,
          item.venueName,
          item.groupName,
          item.teamName,
          item.ratingBefore ?? score(item.data.before),
          item.ratingAfter ?? score(item.data.after) ?? item.data.update,
        ]),
      };
    }
    case "games": {
      const { rows, total } = await listAdminGames(database, {
        ...input,
        ...all,
      });
      return {
        total,
        columns: [
          "Id",
          "Name",
          "Sport",
          "Format",
          "Status",
          "Starts",
          "Ends",
          "Players",
          "Seats",
          "Score",
          "Venue",
          "Group",
          "Organizer",
          "Created",
        ],
        rows: rows.map((row) => [
          row.id,
          row.name,
          row.sport,
          row.format,
          row.status,
          csvTime(row.windowStart),
          csvTime(row.windowEnd),
          row.registered,
          row.playersAllowed,
          row.score,
          row.venueName,
          row.groupName,
          row.organizerName,
          csvTime(row.createdAt),
        ]),
      };
    }
    case "groups": {
      const { rows, total } = await listAdminGroups(database, {
        ...input,
        ...all,
      });
      return {
        total,
        columns: [
          "Id",
          "Name",
          "Sport",
          "Verified",
          "Members",
          "Games a week",
          "Last activity",
          "Last Game",
          "Owner",
          "Created",
        ],
        rows: rows.map((row) => [
          row.id,
          row.name,
          row.sport,
          row.verified ? "yes" : "no",
          row.members,
          row.gamesPerWeek,
          csvTime(row.lastActivityAt),
          csvTime(row.lastGameAt),
          row.ownerName,
          csvTime(row.createdAt),
        ]),
      };
    }
    case "socials": {
      const { rows, total } = await listSocials(database, { ...input, ...all });
      return {
        total,
        columns: [
          "Id",
          "Name",
          "Format",
          "Shape",
          "Status",
          "Starts",
          "Registered",
          "Seats",
          "Matches done",
          "Matches",
          "Venue",
          "Group",
          "Organizer",
        ],
        rows: rows.map((row) => [
          row.id,
          row.name,
          row.format,
          row.shape,
          row.status,
          csvTime(row.windowStart),
          row.registered,
          row.playersAllowed,
          row.matchesDone,
          row.matchesTotal,
          row.venueName,
          row.groupName,
          row.organizerName,
        ]),
      };
    }
    case "teams": {
      const { rows, total } = await listAdminTeams(database, {
        ...input,
        ...all,
      });
      return {
        total,
        columns: [
          "Id",
          "Name",
          "Captain",
          "Group",
          "Players",
          "Played",
          "Won",
          "Drawn",
          "Lost",
          "Created",
        ],
        rows: rows.map((row) => [
          row.id,
          row.name,
          row.captainName,
          row.groupName,
          row.roster,
          row.record.gamesPlayed,
          row.record.wins,
          row.record.draws,
          row.record.losses,
          csvTime(row.createdAt),
        ]),
      };
    }
    case "venues": {
      const { rows, total } = await listAdminVenues(database, {
        ...input,
        ...all,
      });
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      return {
        total,
        columns: [
          "Id",
          "Name",
          "City",
          "Sports",
          "Games hosted",
          "Last 30 days",
          "Upcoming",
          "Last Game",
          "Busiest day",
          "Busiest hour",
        ],
        rows: rows.map((row) => [
          row.id,
          row.name,
          row.city,
          row.sports.join(" "),
          row.hosted,
          row.recent,
          row.upcoming,
          csvTime(row.lastGameAt),
          row.busiestDay === null ? null : days[row.busiestDay],
          row.busiestHour,
        ]),
      };
    }
    case "inactive": {
      const { rows, total } = await listInactivePlayers(database, {
        ...input,
        ...all,
      });
      return {
        total,
        columns: ["Id", "Name", "Games played", "Last active", "Joined"],
        rows: rows.map((row) => [
          row.id,
          row.name,
          row.gamesPlayed,
          csvTime(row.lastActiveAt),
          csvTime(row.joinedAt),
        ]),
      };
    }
    case "audit": {
      const { rows, total } = await listAuditLog(database, {
        ...input,
        ...all,
      });
      return {
        total,
        columns: [
          "Time",
          "Who",
          "Role",
          "Action",
          "Target",
          "Target id",
          "Target name",
          "Before",
          "After",
          "Reason",
        ],
        rows: rows.map((row) => [
          csvTime(row.createdAt),
          row.actorName,
          row.actorRole,
          row.action,
          row.targetType,
          row.targetId,
          row.targetName,
          row.before && JSON.stringify(row.before),
          row.after && JSON.stringify(row.after),
          row.reason,
        ]),
      };
    }
  }
}

/**
 * Any admin table as CSV, with the filters and the order on screen. At most
 * 5,000 rows, and `total` says when there were more. No table carries a phone
 * number, masked or not.
 */
export const exportCsv = adminProcedure
  .input(exportInput)
  .mutation(async ({ ctx, input }) => {
    const { columns, rows, total } = await tableFor(ctx.db, input);
    return { csv: csvText(columns, rows), rows: rows.length, total };
  });
