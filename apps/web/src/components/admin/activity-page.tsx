"use client";

import { ACTIVITY_LABELS, type ActivityType } from "~/lib/admin/labels";

import { ActivityFeed, FEED_REFRESH_MS } from "./activity-feed";
import { ExportButton } from "./export-button";
import { DayRangeFilter, FilterBar, LookupFilter, UrlSelect } from "./filters";
import { PageHeader } from "./layout-parts";
import { useAdminParams } from "./use-admin-params";

export function ActivityPage() {
  const { sport, get, oneOf, day } = useAdminParams();
  const type = oneOf("type", Object.keys(ACTIVITY_LABELS) as ActivityType[]);
  const filters = {
    sport,
    types: type ? [type] : undefined,
    userId: get("player"),
    groupId: get("group"),
    from: day("from"),
    to: day("to"),
  };
  return (
    <>
      <PageHeader
        title="Activity"
        detail={`Newest first, refreshed every ${FEED_REFRESH_MS / 1000} seconds`}
        actions={<ExportButton input={{ table: "activity", ...filters }} />}
      />
      <FilterBar>
        <UrlSelect
          name="type"
          label="Event"
          any="All events"
          options={ACTIVITY_LABELS}
        />
        <LookupFilter kind="player" name="player" label="Any player" />
        <LookupFilter kind="group" name="group" label="Any Group" />
        <DayRangeFilter label="Day" />
      </FilterBar>
      <ActivityFeed
        live
        filters={filters}
        empty={{
          title: "Nothing happened here",
          description: "No event matches these filters.",
        }}
      />
    </>
  );
}
