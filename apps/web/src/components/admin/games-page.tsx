"use client";

import { GAME_STATUS_LABELS, type GameStatus } from "~/lib/admin/labels";

import { ExportButton } from "./export-button";
import { DayRangeFilter, FilterBar, SearchFilter, UrlSelect } from "./filters";
import { GamesTable, useGamesTableState } from "./games-table";
import { PageHeader } from "./layout-parts";
import { useAdminParams } from "./use-admin-params";

const KINDS = { friendly: "Friendly games", social: "Socials" };

export function GamesPage() {
  const { sport, get, oneOf, day } = useAdminParams();
  const state = useGamesTableState();
  const filters = {
    sport,
    q: get("q"),
    status: oneOf("status", Object.keys(GAME_STATUS_LABELS) as GameStatus[]),
    kind: oneOf("kind", ["friendly", "social"] as const),
    from: day("from"),
    to: day("to"),
  };
  return (
    <>
      <PageHeader
        title="Games"
        actions={
          <ExportButton
            input={{
              table: "games",
              ...filters,
              sort: state.sort,
              dir: state.dir,
            }}
          />
        }
      />
      <FilterBar>
        <SearchFilter label="Game, Venue, Group or Organizer" />
        <UrlSelect
          name="status"
          label="Status"
          any="Any status"
          options={GAME_STATUS_LABELS}
        />
        <UrlSelect name="kind" label="Kind" any="Any kind" options={KINDS} />
        <DayRangeFilter label="Start day" />
      </FilterBar>
      <GamesTable
        filters={filters}
        state={state}
        empty={{
          title: "No Game found",
          description: "No Game matches these filters.",
        }}
      />
    </>
  );
}
