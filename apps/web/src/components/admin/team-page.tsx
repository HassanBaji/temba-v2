"use client";

import { formatDay } from "~/lib/admin/format";
import { api, type RouterOutputs } from "~/trpc/react";

import { AdminTable, wholeList } from "./admin-table";
import { PageHeader, Section, Stat, TextLink } from "./layout-parts";
import { QueryState } from "./query-state";
import { useAdminParams } from "./use-admin-params";

type Team = RouterOutputs["admin"]["team"];

const RESULTS: Record<string, string> = {
  win: "Won",
  draw: "Drew",
  loss: "Lost",
};

export function TeamPage({ id }: { id: string }) {
  const { href } = useAdminParams();
  const query = api.admin.team.useQuery({ id });
  return (
    <QueryState
      query={query}
      backHref={href("/admin/teams")}
      backLabel="Back to Teams"
    >
      {(team) => <TeamDetail team={team} />}
    </QueryState>
  );
}

function TeamDetail({ team }: { team: Team }) {
  const { href } = useAdminParams();
  return (
    <>
      <PageHeader
        title={team.name}
        detail={
          <>
            Captain{" "}
            <TextLink href={href(`/admin/players/${team.captainId}`)}>
              {team.captainName}
            </TextLink>
            {team.groupId ? (
              <>
                , in{" "}
                <TextLink href={href(`/admin/groups/${team.groupId}`)}>
                  {team.groupName}
                </TextLink>
              </>
            ) : null}
            , created {formatDay(team.createdAt)}
          </>
        }
      />
      <div className="border-rule bg-rule grid grid-cols-5 gap-px overflow-hidden rounded-xl border">
        <Stat label="Players" value={team.roster.length} />
        <Stat label="Played" value={team.record.gamesPlayed} />
        <Stat label="Won" value={team.record.wins} />
        <Stat label="Drawn" value={team.record.draws} />
        <Stat label="Lost" value={team.record.losses} />
      </div>
      <div className="grid grid-cols-2 gap-6">
        <Section title="Roster">
          <AdminTable
            label="Roster"
            query={wholeList(team.roster)}
            empty={{ title: "No players" }}
            columns={[
              {
                label: "Name",
                cell: (member) => (
                  <>
                    <TextLink href={href(`/admin/players/${member.id}`)}>
                      {member.name}
                    </TextLink>
                    {member.isCaptain ? (
                      <span className="text-muted-foreground"> Captain</span>
                    ) : null}
                  </>
                ),
              },
              {
                label: "Position",
                className: "text-muted-foreground",
                cell: (member) => member.position ?? "–",
              },
              {
                label: "Football OVR",
                align: "end",
                cell: (member) => member.rating ?? "–",
              },
              {
                label: "Joined",
                align: "end",
                className: "whitespace-nowrap",
                cell: (member) => formatDay(member.joinedAt),
              },
            ]}
          />
        </Section>
        <Section title="Latest Matches">
          <AdminTable
            label="Latest Matches"
            query={wholeList(team.matches)}
            empty={{
              title: "No Match yet",
              description: "A Match counts once the Team plays as a Team.",
            }}
            columns={[
              {
                label: "Day",
                className: "whitespace-nowrap",
                cell: (match) => (
                  <TextLink href={href(`/admin/games/${match.gameId}`)}>
                    {formatDay(match.playedAt)}
                  </TextLink>
                ),
              },
              { label: "Against", cell: (match) => match.opponentName },
              {
                label: "Result",
                cell: (match) => (match.result ? RESULTS[match.result] : "–"),
              },
              {
                label: "Score",
                align: "end",
                className: "font-semibold",
                cell: (match) => `${match.goalsFor}–${match.goalsAgainst}`,
              },
            ]}
          />
        </Section>
      </div>
    </>
  );
}
