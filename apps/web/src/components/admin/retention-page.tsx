"use client";

import { keepPreviousData } from "@tanstack/react-query";

import {
  formatAgo,
  formatDay,
  formatDayKey,
  formatNumber,
  formatPercent,
  plural,
} from "~/lib/admin/format";
import { api, type RouterOutputs } from "~/trpc/react";

import { AdminTable } from "./admin-table";
import { ExportButton } from "./export-button";
import { PageHeader, Section, TextLink } from "./layout-parts";
import { QueryState } from "./query-state";
import { shade } from "./shade";
import { useAdminParams, useTableState } from "./use-admin-params";

type Retention = RouterOutputs["admin"]["retention"];

export function RetentionPage() {
  const { sport } = useAdminParams();
  const query = api.admin.retention.useQuery({ sport });
  return (
    <>
      <PageHeader
        title="Retention"
        detail="Players who signed up in the last 12 weeks, this week included. A week starts on Sunday."
      />
      <QueryState query={query}>
        {(retention) => (
          <>
            <Funnel funnel={retention.funnel} />
            <Cohorts retention={retention} />
          </>
        )}
      </QueryState>
      <Inactive />
    </>
  );
}

const days = (value: number | null) =>
  value === null ? null : value < 1 ? "a day" : plural(value, "day");

function Funnel({ funnel }: { funnel: Retention["funnel"] }) {
  const toFirst = days(funnel.daysToFirst);
  const toThird = days(funnel.daysFirstToThird);
  const steps = [
    {
      label: "Signed up",
      count: funnel.signups,
      detail: "In the last 12 weeks",
    },
    {
      label: "Played a first Game",
      count: funnel.firstGame,
      detail: toFirst
        ? `Half of them within ${toFirst} of signing up`
        : "No one yet",
    },
    {
      label: "Played a third Game",
      count: funnel.thirdGame,
      detail: toThird
        ? `Half of them within ${toThird} of the first`
        : "No one yet",
    },
  ];
  return (
    <div className="border-rule bg-rule grid grid-cols-3 gap-px overflow-hidden rounded-xl border">
      {steps.map(({ label, count, detail }, index) => (
        <div key={label} className="bg-paper p-5">
          <p className="text-meta text-muted-foreground">{label}</p>
          <p className="mt-1 flex items-baseline gap-3">
            <span className="text-display font-expanded font-bold">
              {formatNumber(count)}
            </span>
            {index > 0 ? (
              <span className="text-body text-muted-foreground">
                {formatPercent(count, funnel.signups)} of signups
              </span>
            ) : null}
          </p>
          <div aria-hidden="true" className="bg-wash mt-3 h-2 rounded-[2px]">
            <div
              className="bg-ink h-full rounded-[2px]"
              style={{
                width: `${funnel.signups === 0 ? 0 : (count / funnel.signups) * 100}%`,
              }}
            />
          </div>
          <p className="text-eyebrow text-muted-foreground mt-2">{detail}</p>
        </div>
      ))}
    </div>
  );
}

function Cohorts({ retention }: { retention: Retention }) {
  const { cohorts, opensSince } = retention;
  return (
    <Section
      title="Weekly signups and who stayed"
      detail={
        <>
          The share of each week&apos;s signups active in each week after.
          Hatched cells are this week, still under way.{" "}
          {opensSince
            ? `App opens count from ${formatDay(opensSince)}; before that, active means played a Game.`
            : "App opens are not tracked yet, so active means played a Game."}
        </>
      }
    >
      <div className="border-rule overflow-hidden rounded-xl border p-5">
        <table className="text-meta w-full table-fixed border-separate border-spacing-0.5">
          <thead>
            <tr className="text-muted-foreground text-end">
              <th scope="col" className="w-24 text-start font-normal">
                Week of
              </th>
              <th scope="col" className="w-16 pe-2 font-normal">
                Signups
              </th>
              <th scope="col" className="w-20 pe-2 font-normal">
                1st Game
              </th>
              <th scope="col" className="w-20 pe-3 font-normal">
                3rd Game
              </th>
              {cohorts.map((_, offset) => (
                <th
                  key={offset}
                  scope="col"
                  aria-label={`Week ${offset}`}
                  className="text-center font-normal"
                >
                  {offset}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cohorts.map((cohort) => (
              <tr key={cohort.week} className="text-end">
                <th scope="row" className="text-start font-normal">
                  {formatDayKey(cohort.week)}
                </th>
                <td className="pe-2 font-semibold">{cohort.signups}</td>
                <td className="pe-2">
                  {formatPercent(cohort.firstGame, cohort.signups)}
                </td>
                <td className="pe-3">
                  {formatPercent(cohort.thirdGame, cohort.signups)}
                </td>
                {cohorts.map((_, offset) => {
                  const active = cohort.activeByWeek[offset];
                  if (active === undefined) {
                    return <td key={offset} />;
                  }
                  const thisWeek = offset === cohort.activeByWeek.length - 1;
                  return (
                    <td
                      key={offset}
                      title={`${active} of ${cohort.signups} active in week ${offset}${thisWeek ? ", so far" : ""}`}
                      style={
                        thisWeek || cohort.signups === 0
                          ? undefined
                          : shade(active / cohort.signups)
                      }
                      className={`h-8 rounded-[3px] text-center ${thisWeek ? "hatch" : "bg-wash"}`}
                    >
                      {cohort.signups === 0 ? null : thisWeek ? (
                        <span className="bg-paper rounded-[2px] px-0.5">
                          {formatPercent(active, cohort.signups)}
                        </span>
                      ) : (
                        formatPercent(active, cohort.signups)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function Inactive() {
  const { sport, href } = useAdminParams();
  const state = useTableState({
    sorts: ["lastActive", "games", "joined"] as const,
    defaultSort: "lastActive",
  });
  const filters = { sport, sort: state.sort, dir: state.dir };
  const query = api.admin.inactivePlayers.useQuery(
    { ...filters, page: state.page },
    { placeholderData: keepPreviousData },
  );
  return (
    <Section
      title="Players who went inactive"
      detail="Played at least once, and last active 30 to 90 days ago."
      action={<ExportButton input={{ table: "inactive", ...filters }} />}
    >
      <AdminTable
        label="Players who went inactive"
        query={query}
        state={state}
        rowHref={(row) => href(`/admin/players/${row.id}`)}
        empty={{
          title: "No one went quiet",
          description:
            "No player who has played was last active 30 to 90 days ago.",
        }}
        columns={[
          {
            label: "Name",
            cell: (row) => (
              <TextLink
                href={href(`/admin/players/${row.id}`)}
                className="font-semibold"
              >
                {row.name}
              </TextLink>
            ),
          },
          {
            label: "Last active",
            sort: "lastActive",
            cell: (row) => formatAgo(row.lastActiveAt),
          },
          {
            label: "Games",
            sort: "games",
            align: "end",
            cell: (row) => row.gamesPlayed,
          },
          {
            label: "Joined",
            sort: "joined",
            align: "end",
            cell: (row) => formatDay(row.joinedAt),
          },
        ]}
      />
    </Section>
  );
}
