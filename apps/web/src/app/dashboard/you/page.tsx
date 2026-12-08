"use client";

import { useUser } from "@clerk/nextjs";
import { useState } from "react";

import { ErrorState } from "~/components/common/error-state";
import { DashboardShell } from "~/components/dashboard-shell";
import { MyNotesLink } from "~/components/game-album/my-notes-link";
import { useLocale, useMessages } from "~/components/locale-provider";
import { playerCabinetRowModel } from "~/components/marks/cabinet-model";
import { CabinetRow } from "~/components/marks/cabinet-row";
import { ProfileSeriesCard } from "~/components/series/profile-series-card";
import { useSportContext } from "~/components/sport-context/sport-context-provider";
import { SportSegments } from "~/components/temba/sport-segments";
import { FootballTab } from "~/components/you/football-tab";
import { PadelTab } from "~/components/you/padel-tab";
import { SetUpSportCard } from "~/components/you/set-up-sport-card";
import { MatchesToStamp } from "~/components/you/matches-to-stamp";
import { AddSportChips } from "~/components/you/you-chips";
import {
  YouHeader,
  YouIdentity,
  YouIdentitySkeleton,
} from "~/components/you/you-header";
import { youSportControl } from "~/components/you/you-sport-model";
import { usePendingInviteCount } from "~/hooks/use-pending-invite-count";
import { type Sport } from "@repo/domain/sport";
import { playerMarksPath } from "~/lib/dashboard-paths";
import { api } from "~/trpc/react";

export default function YouPage() {
  const m = useMessages();
  const locale = useLocale();
  const { user } = useUser();
  const invites = usePendingInviteCount();
  const details = api.users.profileDetails.useQuery();
  const context = useSportContext();
  const [chosen, setChosen] = useState<Sport | null>(null);

  const { sports, addable, sport, segmented } = youSportControl({
    setUp: details.data?.sports ?? [],
    active: context.sport,
    chosen,
  });
  const userId = details.data?.id;
  const cabinet = api.marks.cabinet.useQuery(
    { userId: userId ?? "" },
    { enabled: userId !== undefined && sport !== null },
  );
  const cabinetRow = sport ? playerCabinetRowModel(cabinet.data, locale) : null;
  const name =
    user?.fullName ?? details.data?.name ?? user?.username ?? m.common.you;
  const image = user
    ? user.hasImage
      ? user.imageUrl
      : null
    : (details.data?.image ?? null);

  return (
    <DashboardShell width="content" hidePageHeader hideMobileTopBar>
      <div className="mx-auto mt-6 flex w-full min-w-0 max-w-[1000px] flex-col gap-[22px] pb-10 lg:mt-2">
        <YouHeader pendingInviteCount={invites.showCount ? invites.count : 0} />
        {details.error ? (
          <ErrorState
            variant="inline"
            className="rounded-card px-5"
            error={details.error}
            onRetry={() => {
              void details.refetch();
            }}
          />
        ) : !details.data || !context.ready ? (
          <YouIdentitySkeleton />
        ) : (
          <>
            <YouIdentity
              name={name}
              image={image}
              homeArea={details.data.homeArea}
              memberSince={details.data.createdAt}
            />
            <MatchesToStamp />
            <MyNotesLink />
            <ProfileSeriesCard userId={details.data.id} />
            {sport === null ? (
              <SetUpSportCard />
            ) : (
              <>
                {cabinetRow ? (
                  <CabinetRow
                    row={cabinetRow}
                    href={playerMarksPath(details.data.id, sport)}
                  />
                ) : null}
                <section
                  aria-label={m.common[sport]}
                  className="flex flex-col gap-[18px]"
                >
                  {segmented ? (
                    <SportSegments
                      sports={sports}
                      value={sport}
                      onSelect={setChosen}
                    />
                  ) : null}
                  {sport === "padel" ? (
                    <PadelTab />
                  ) : (
                    <FootballTab userId={details.data.id} />
                  )}
                  <AddSportChips sports={addable} />
                </section>
              </>
            )}
          </>
        )}
      </div>
    </DashboardShell>
  );
}
