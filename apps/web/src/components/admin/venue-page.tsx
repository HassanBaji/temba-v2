"use client";

import { EmptyState } from "~/components/common/empty-state";
import { formatHour, plural } from "~/lib/admin/format";
import { SPORT_NAMES, WEEKDAYS } from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { GamesTable, useGamesTableState } from "./games-table";
import { PageHeader, Section, Stat } from "./layout-parts";
import { QueryState } from "./query-state";
import { shade } from "./shade";
import { useAdminParams } from "./use-admin-params";

type Venue = RouterOutputs["admin"]["venue"];

const FIRST_HOUR = 6;

export function VenuePage({ id }: { id: string }) {
  const { sport, href } = useAdminParams();
  const query = api.admin.venue.useQuery({ id, sport });
  return (
    <QueryState
      query={query}
      backHref={href("/admin/venues")}
      backLabel="Back to Venues"
    >
      {(venue) => <VenueDetail venue={venue} />}
    </QueryState>
  );
}

function VenueDetail({ venue }: { venue: Venue }) {
  const { sport } = useAdminParams();
  const games = useGamesTableState("games_");
  return (
    <>
      <PageHeader
        title={venue.name}
        detail={[
          venue.city,
          venue.sports.map((item) => SPORT_NAMES[item]).join(" and "),
        ]
          .filter(Boolean)
          .join(", ")}
      />
      <div className="border-rule bg-rule grid grid-cols-3 gap-px overflow-hidden rounded-xl border">
        <Stat label="Games hosted" value={venue.hosted} />
        <Stat label="Upcoming" value={venue.upcoming} />
        <Stat label="Cancelled" value={venue.cancelled} />
      </div>
      <Section
        title="Busiest days and hours"
        detail="Games played here, by the hour they started."
      >
        <HourGrid hours={venue.hours} />
      </Section>
      <Section title="Games">
        <GamesTable
          filters={{ sport, venueId: venue.id }}
          state={games}
          hide={["Venue"]}
          empty={{ title: "No Games here yet" }}
        />
      </Section>
    </>
  );
}

/** The hours in a day's order from 06:00, since a night out runs past midnight. */
function HourGrid({ hours }: { hours: Venue["hours"] }) {
  if (hours.length === 0) {
    return (
      <div className="border-rule rounded-xl border">
        <EmptyState title="No Game played here yet" />
      </div>
    );
  }
  const most = Math.max(...hours.map((cell) => cell.count));
  const columns = Array.from({ length: 24 }, (_, at) => (at + FIRST_HOUR) % 24);
  const countAt = (day: number, hour: number) =>
    hours.find((cell) => cell.day === day && cell.hour === hour)?.count ?? 0;
  return (
    <div className="border-rule overflow-hidden rounded-xl border p-5">
      <table className="text-eyebrow w-full table-fixed border-separate border-spacing-0.5">
        <thead>
          <tr>
            <td className="w-11" />
            {columns.map((hour) => (
              <th
                key={hour}
                scope="col"
                aria-label={formatHour(hour)}
                className="text-muted-foreground font-normal"
              >
                {hour % 3 === 0 ? String(hour).padStart(2, "0") : null}
              </th>
            ))}
            <th
              scope="col"
              className="text-muted-foreground w-12 text-end font-normal"
            >
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {WEEKDAYS.map((name, day) => (
            <tr key={name}>
              <th
                scope="row"
                className="text-muted-foreground text-start font-normal"
              >
                {name}
              </th>
              {columns.map((hour) => {
                const count = countAt(day, hour);
                return (
                  <td
                    key={hour}
                    title={`${name} ${formatHour(hour)}, ${plural(count, "Game")}`}
                    style={shade(count / most)}
                    className="bg-wash h-7 rounded-[3px] text-center font-semibold"
                  >
                    {count || null}
                  </td>
                );
              })}
              <td className="text-end font-semibold">
                {columns.reduce((sum, hour) => sum + countAt(day, hour), 0)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
