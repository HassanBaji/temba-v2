"use client";

import { formatAgo, formatDateTime, formatDay } from "~/lib/admin/format";
import { SPORT_NAMES } from "~/lib/admin/labels";
import { api, type RouterOutputs } from "~/trpc/react";

import { ActionDialog } from "./action-dialog";
import { ActivityFeed } from "./activity-feed";
import { useCanAct } from "./admin-context";
import { AdminTable, wholeList } from "./admin-table";
import { GamesTable, useGamesTableState } from "./games-table";
import { Facts, PageHeader, Panel, Section, TextLink } from "./layout-parts";
import { TierText } from "./player-page";
import { QueryState } from "./query-state";
import { useActionOptions } from "./use-admin-action";
import { useAdminParams } from "./use-admin-params";

type Group = RouterOutputs["admin"]["group"];

export function GroupPage({ id }: { id: string }) {
  const { href } = useAdminParams();
  const query = api.admin.group.useQuery({ id });
  return (
    <QueryState
      query={query}
      backHref={href("/admin/groups")}
      backLabel="Back to Groups"
    >
      {(group) => <GroupDetail group={group} />}
    </QueryState>
  );
}

function VerifyAction({ group }: { group: Group }) {
  const options = useActionOptions();
  const name = group.name ?? "This Group";
  const verify = api.admin.setGroupVerified.useMutation(
    options(`${name} is verified`),
  );
  const unverify = api.admin.setGroupVerified.useMutation(
    options(`${name} is no longer verified`),
  );
  const canAct = useCanAct();
  if (!canAct || group.deletedAt || group.venue) {
    return null;
  }
  return group.verified ? (
    <ActionDialog
      trigger={{ label: "Unverify" }}
      title={`Unverify ${name}?`}
      description="Players stop seeing the verified check beside its name."
      confirmLabel="Unverify Group"
      onConfirm={(reason) =>
        unverify.mutateAsync({ id: group.id, verified: false, reason })
      }
    />
  ) : (
    <ActionDialog
      trigger={{ label: "Verify" }}
      title={`Verify ${name}?`}
      description="Players see the verified check beside its name."
      confirmLabel="Verify Group"
      onConfirm={(reason) =>
        verify.mutateAsync({ id: group.id, verified: true, reason })
      }
    />
  );
}

function GroupDetail({ group }: { group: Group }) {
  const { href } = useAdminParams();
  const games = useGamesTableState("games_");
  const organizers = group.members.filter((member) => member.role !== "member");
  const football = group.sport === "football";
  return (
    <>
      <PageHeader
        title={group.name ?? "Unnamed Group"}
        status={
          group.deletedAt
            ? `Deleted ${formatDay(group.deletedAt)}`
            : group.verified
              ? "Verified"
              : "Not verified"
        }
        detail={group.description ?? undefined}
        actions={<VerifyAction group={group} />}
      />
      <Panel>
        <Facts
          facts={[
            { label: "Sport", value: SPORT_NAMES[group.sport] },
            { label: "Members", value: group.memberCount },
            { label: "Games a week", value: group.gamesPerWeek.toFixed(1) },
            {
              label: "Last activity",
              value: (
                <span title={formatDateTime(group.lastActivityAt)}>
                  {formatAgo(group.lastActivityAt)}
                </span>
              ),
            },
            {
              label: "Organizers",
              value: organizers.map((member, index) => (
                <span key={member.id}>
                  {index > 0 ? ", " : null}
                  <TextLink href={href(`/admin/players/${member.id}`)}>
                    {member.name}
                  </TextLink>
                </span>
              )),
            },
            {
              label: "Joining",
              value: `${group.type === "public" ? "Public" : "Private"}${group.requiresApproval ? ", by request" : ""}`,
            },
            { label: "Requests waiting", value: group.pendingRequests },
            {
              label: "Verified through",
              value: group.venue ? (
                <TextLink href={href(`/admin/venues/${group.venue.id}`)}>
                  {group.venue.name}
                </TextLink>
              ) : group.verifiedAt ? (
                `By hand, ${formatDay(group.verifiedAt)}`
              ) : (
                "–"
              ),
            },
          ]}
        />
      </Panel>

      <Section
        title="Members"
        detail="Group ratings belong to the Group's admin and are read only here."
      >
        <AdminTable
          label="Members"
          query={wholeList(group.members)}
          empty={{ title: "No members" }}
          columns={[
            {
              label: "Name",
              cell: (member) => (
                <TextLink href={href(`/admin/players/${member.id}`)}>
                  {member.name}
                </TextLink>
              ),
            },
            {
              label: "Role",
              className: "text-muted-foreground capitalize",
              cell: (member) => member.role,
            },
            {
              label: football ? "Football OVR" : "Padel Level",
              cell: (member) => member.rating ?? "–",
            },
            {
              label: "Group rating",
              cell: (member) => (
                <TierText points={member.tierPoints} band={member.tierBand} />
              ),
            },
            {
              label: "Games counted",
              align: "end",
              cell: (member) => member.tierGames ?? "–",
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

      <Section title="Games">
        <GamesTable
          filters={{ groupId: group.id }}
          state={games}
          hide={["Group"]}
          empty={{ title: "No Games yet" }}
        />
      </Section>

      <Section title="Activity">
        <ActivityFeed
          filters={{ groupId: group.id }}
          empty={{ title: "Nothing recorded yet" }}
        />
      </Section>
    </>
  );
}
