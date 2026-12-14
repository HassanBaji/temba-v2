"use client";

import type { MaidanTeamView as MaidanTeamViewModel } from "@repo/domain/maidan-team";
import type { Sport } from "@repo/domain/sport";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useId, type ReactNode } from "react";

import { EntityMonogram } from "~/components/common/entity-monogram";
import { useMessages } from "~/components/locale-provider";
import { TeamTile } from "~/components/teams/team-detail-tile";
import { ResultMark } from "~/components/temba/result-mark";
import { Button } from "~/components/ui/button";
import { Hatch } from "~/components/ui/hatch";
import { playerProfilePath } from "~/lib/dashboard-paths";
import { maidanTargetHref } from "~/lib/maidan-target-href";
import { cn } from "~/lib/utils";

import { SectionHead, SectionPage } from "./section-page";
import { TargetButtons } from "./target-buttons";

type Team = NonNullable<MaidanTeamViewModel["team"]>;
type RosterRow = Team["roster"]["rows"][number];

const LIST =
  "border-rule divide-rule bg-paper rounded-card divide-y overflow-hidden border";

const ROW_LINK =
  "hover:bg-wash focus-visible:ring-ring/50 outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-inset";

const OPEN_ROW =
  "text-body flex items-center justify-between gap-3 px-4 py-[13px] font-semibold";

const TILE_COLUMNS: Record<number, string> = {
  3: "grid-cols-3",
  4: "grid-cols-4",
};

function OpenArrow() {
  return (
    <ArrowRight
      aria-hidden="true"
      className="size-4 shrink-0 rtl:-scale-x-100"
    />
  );
}

/** The record in tiles over the last five results (design 3a). The tiles are read as one sentence. */
function RecordCard({ team }: { team: Team }) {
  const lastFiveId = useId();
  return (
    <div
      data-slot="maidan-team-record"
      className="border-rule bg-paper rounded-card overflow-hidden border"
    >
      <p className="sr-only">{team.recordSpoken}</p>
      <dl
        aria-hidden="true"
        className={cn(
          "grid p-4",
          TILE_COLUMNS[team.tiles.length] ?? "grid-cols-3",
        )}
      >
        {team.tiles.map((tile, index) => (
          <div
            key={tile.key}
            className={cn(
              "flex min-w-0 flex-col-reverse justify-end",
              index > 0 && "border-rule border-s ps-3.5",
            )}
          >
            <dt className="text-eyebrow text-muted-foreground mt-[5px]">
              {tile.label}
            </dt>
            <dd className="font-expanded text-h2 tabular-nums leading-none">
              {tile.value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="border-rule flex items-center justify-between gap-3.5 border-t px-4 py-[11px]">
        <p id={lastFiveId} className="text-meta text-muted-foreground shrink-0">
          {team.lastFive.label}
        </p>
        <ol aria-labelledby={lastFiveId} className="flex gap-[3px]">
          {team.lastFive.slots.map((slot) => (
            <li key={slot.key}>
              <ResultMark variant={slot.variant} className="size-[15px]" />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** A Roster row as the Team's own page draws it, without the Captain's controls. */
function RosterRowBody({ row }: { row: RosterRow }) {
  return (
    <>
      <TeamTile
        text={row.initials}
        tone={row.isViewer ? "ink" : "paper"}
        size="member"
      />
      <span aria-hidden="true" className="min-w-0 flex-1">
        <span className="text-body block truncate font-semibold">
          {row.name}
        </span>
        {row.line ? (
          <span className="text-eyebrow text-muted-foreground block">
            {row.line}
          </span>
        ) : null}
        {row.note ? (
          <span className="text-eyebrow text-muted-foreground block">
            {row.note}
          </span>
        ) : null}
      </span>
      {row.level ? (
        <span
          aria-hidden="true"
          dir="ltr"
          className="text-meta text-muted-foreground shrink-0"
        >
          {row.level}
        </span>
      ) : null}
    </>
  );
}

/** The first of the Roster, then the row that opens the Team's own page. */
function RosterPreview({ roster }: { roster: Team["roster"] }) {
  const headId = useId();
  const row = "flex items-center gap-3 px-4 py-[11px]";
  return (
    <section aria-labelledby={headId} data-slot="maidan-team-roster">
      <SectionHead id={headId} title={roster.title} count={roster.count} />
      <ul className={LIST}>
        {roster.rows.map((member) => (
          <li key={member.id}>
            {member.profileUserId ? (
              <Link
                href={playerProfilePath(member.profileUserId)}
                aria-label={member.accessibilityLabel}
                className={cn(row, ROW_LINK)}
              >
                <RosterRowBody row={member} />
              </Link>
            ) : (
              <div
                role="group"
                aria-label={member.accessibilityLabel}
                className={row}
              >
                <RosterRowBody row={member} />
              </div>
            )}
          </li>
        ))}
        <li>
          <Link
            href={maidanTargetHref(roster.open.target)}
            className={cn(OPEN_ROW, ROW_LINK)}
          >
            {roster.open.label}
            <OpenArrow />
          </Link>
        </li>
      </ul>
    </section>
  );
}

function OtherTeams({
  others,
}: {
  others: NonNullable<MaidanTeamViewModel["others"]>;
}) {
  const headId = useId();
  return (
    <section aria-labelledby={headId} data-slot="maidan-team-others">
      <SectionHead id={headId} title={others.title} count={others.count} />
      <ul className={LIST}>
        {others.rows.map((team) => (
          <li key={team.id}>
            <Link
              href={maidanTargetHref(team.target)}
              aria-label={team.accessibilityLabel}
              className={cn("flex items-center gap-3 px-4 py-[13px]", ROW_LINK)}
            >
              <EntityMonogram
                name={team.title}
                image={team.imageUrl}
                size="xl"
                tone="control"
              />
              <span className="min-w-0 flex-1">
                <span className="text-body block font-semibold">
                  {team.title}
                </span>
                <span className="text-eyebrow text-muted-foreground block">
                  {team.line}
                </span>
              </span>
              <span aria-hidden="true" className="shrink-0 text-end">
                <span className="font-expanded text-lead block">
                  {team.record.value}
                </span>
                <span className="text-eyebrow text-muted-foreground block">
                  {team.record.label}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** No Team of the sport yet: a hatched row where it will stand, and what to do. */
function NoTeam({
  empty,
}: {
  empty: NonNullable<MaidanTeamViewModel["empty"]>;
}) {
  return (
    <div
      data-slot="maidan-team-empty"
      className="border-rule p-4.5 rounded-card space-y-4 border"
    >
      <div className="flex items-center gap-3">
        <Hatch radius="md" className="block size-10 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Hatch radius="sm" className="block h-3 w-full" />
          <Hatch radius="sm" className="block h-3 w-3/5" />
        </div>
      </div>
      <div className="space-y-1">
        <h2 className="text-title font-semibold">{empty.title}</h2>
        <p className="text-body text-muted-foreground">{empty.line}</p>
      </div>
    </div>
  );
}

/**
 * Maidan › My team (design 3a, 7c): the viewer's primary Team cut down to its
 * record, its last five and the first of its Roster, then their other Teams,
 * the invites to answer and the way to another Team. `invites` is the page's
 * `TeamInvites`, so this view reads nothing itself.
 */
export function MaidanTeamView({
  view,
  sport,
  invites,
}: {
  view: MaidanTeamViewModel;
  sport: Sport;
  invites?: ReactNode;
}) {
  const m = useMessages();
  const createHref = maidanTargetHref(view.create.target);
  const hasTeam = view.team != null || view.others != null;

  return (
    <SectionPage
      section="team"
      sport={sport}
      title={view.title}
      lead={view.lead}
      pictureLabel={m.maidan.sections.team.picture[sport]}
    >
      {view.team ? (
        <>
          <RecordCard team={view.team} />
          <TargetButtons buttons={view.team.buttons} />
          <RosterPreview roster={view.team.roster} />
        </>
      ) : null}
      {view.empty ? <NoTeam empty={view.empty} /> : null}
      {view.others ? <OtherTeams others={view.others} /> : null}
      {invites}
      {hasTeam ? (
        <Link
          href={createHref}
          data-slot="maidan-team-create"
          className={cn(
            OPEN_ROW,
            "border-rule bg-paper rounded-card hover:bg-wash focus-visible:ring-ring/50 border outline-none transition-colors focus-visible:ring-[3px]",
          )}
        >
          {view.create.label}
          <OpenArrow />
        </Link>
      ) : (
        <Button
          asChild
          className="h-11.5 min-h-11.5 text-meta w-full rounded-lg font-semibold"
        >
          <Link href={createHref}>{view.create.label}</Link>
        </Button>
      )}
    </SectionPage>
  );
}
