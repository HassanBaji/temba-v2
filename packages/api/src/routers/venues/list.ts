import { operatorProcedure } from "#src/trpc";
import { type db } from "#src/db";

type DbClient = typeof db;

export async function listVenues(database: DbClient) {
  const rows = await database.query.venues.findMany({
    columns: {
      id: true,
      name: true,
      city: true,
      country: true,
      latitude: true,
      longitude: true,
      sports: true,
      archivedAt: true,
      partnerAt: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: (table, { asc }) => [
      asc(table.name),
      asc(table.city),
      asc(table.country),
    ],
  });
  return rows.map(({ partnerAt, ...venue }) => ({
    ...venue,
    isPartner: partnerAt !== null,
  }));
}

export const list = operatorProcedure.query(async ({ ctx }) => {
  return listVenues(ctx.db);
});
