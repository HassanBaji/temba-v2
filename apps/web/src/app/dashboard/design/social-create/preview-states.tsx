"use client";

import Link from "next/link";
import * as React from "react";

import { CreateFlowShell } from "~/app/dashboard/games/new/create-flow-shell";
import { FriendlyTournamentSteps } from "~/app/dashboard/games/new/friendly-tournament-steps";
import type { CreateGroup } from "~/app/dashboard/games/new/_parts/group-field";
import { SocialCreateHeader } from "~/app/dashboard/games/new/_parts/social-create-header";
import type { CreateVenue } from "~/app/dashboard/games/new/_parts/venue-field";
import { TypeStep } from "~/app/dashboard/games/new/type-step";
import { PageTitle } from "~/components/layout/page-title";
import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import {
  changeCreateDay,
  changeCreateVenue,
  createFlowDayOptions,
  createFlowLaterSteps,
  createSizeValue,
  createTeamCountOfSize,
  dayChipValue,
  keepNamedCourts,
  showGroupGameInPublic,
  validateFriendlyGameWhen,
  type CreateFlowStep,
  type CreateTournamentShape,
} from "@repo/domain/create-game-flow";
import {
  initialCreateGameDraft,
  type CreateGameDraft,
} from "@repo/domain/create-game-draft";
import {
  applyTeamCountChange,
  reclampQualifiersPerPool,
} from "@repo/domain/create-game-submit";
import { createDraftAudience } from "@repo/domain/game-audience";
import { socialCourtCount, toggleNamedCourt } from "@repo/domain/social-courts";

const GROUPS: CreateGroup[] = [
  {
    id: "group-tuesday",
    name: "Tuesday Night Padel",
    venueName: null,
    sport: "padel",
    verified: true,
  },
  {
    id: "group-seef",
    name: "Seef Padel Club",
    venueName: null,
    sport: "padel",
    verified: false,
  },
];

function courts(venueId: string, count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `${venueId}-court-${index + 1}`,
    name: `Court ${index + 1}`,
  }));
}

const VENUES: CreateVenue[] = [
  {
    id: "venue-academy",
    name: "World Padel Academy",
    city: "Seef",
    courts: courts("venue-academy", 8),
  },
  {
    id: "venue-point",
    name: "Padel Point",
    city: "Saar",
    courts: courts("venue-point", 4),
  },
  { id: "venue-courtside", name: "Courtside", city: "Riffa", courts: [] },
];

const STEPS: readonly CreateFlowStep[] = [1, 2, 3, 4];

/** The first Group and Venue on tomorrow afternoon, as the design draws it. */
function previewDraft(now: Date, locale: "en" | "ar"): CreateGameDraft {
  const tomorrow = createFlowDayOptions(now)[1] ?? now;
  return {
    ...changeCreateDay(
      initialCreateGameDraft(now, locale),
      dayChipValue(tomorrow),
      locale,
    ),
    groupId: GROUPS[0]?.id ?? "",
    venueId: VENUES[0]?.id ?? "",
    startTime: "15:30",
    finishTime: "19:00",
    matchMinutes: "30",
  };
}

/**
 * The Social create flow on fixture Groups and Venues, so each step can be
 * checked without the API. `?step=` opens a step; nothing is created.
 */
export function SocialCreatePreview() {
  const m = useMessages();
  const locale = useLocale();
  const [now] = React.useState(() => new Date());
  const [draft, setDraft] = React.useState(() => previewDraft(now, locale));
  const [step, setStep] = React.useState<CreateFlowStep>(3);
  React.useEffect(() => {
    const requested = Number(
      new URLSearchParams(window.location.search).get("step"),
    );
    const found = STEPS.find((candidate) => candidate === requested);
    if (found) {
      setStep(found);
    }
  }, []);

  const update = (patch: Partial<CreateGameDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  const venue = VENUES.find((candidate) => candidate.id === draft.venueId);
  const venueCourtCount = venue?.courts.length ?? 0;
  const group = GROUPS.find((candidate) => candidate.id === draft.groupId);
  const when = validateFriendlyGameWhen(
    draft.day,
    draft.startTime,
    draft.finishTime,
    locale,
    now,
  );
  const socialWindow = when.ok
    ? { windowStart: when.windowStart, windowEnd: when.windowEnd }
    : null;

  function changeSize(tournamentShape: CreateTournamentShape, size: number) {
    setDraft((current) => {
      const sized = applyTeamCountChange(
        current,
        createTeamCountOfSize(tournamentShape, size),
      );
      return keepNamedCourts(
        { ...current, ...sized, tournamentShape },
        socialCourtCount({
          tournamentShape,
          teamCount: sized.teamCount,
          venueCourtCount,
        }),
      );
    });
  }

  const nextTitle = createFlowLaterSteps("friendly_tournament", locale).find(
    (item) => item.step === step + 1,
  )?.title;

  return (
    <CreateFlowShell
      step={step}
      cancelHref="/dashboard/design/social-create"
      onCancel={(event) => event.preventDefault()}
      onBack={() => setStep((current) => (current - 1) as CreateFlowStep)}
      preview={
        step > 2 ? (
          <SocialCreateHeader
            tournamentShape={draft.tournamentShape}
            teamCount={draft.teamCount}
            venueCourtCount={venueCourtCount}
            day={draft.day}
            socialWindow={socialWindow}
            venueName={venue?.name ?? null}
          />
        ) : (
          <>
            <PageTitle variant="hero">
              {step === 1 ? (
                <>
                  {m.webDashboard.createGame.hero.titleLead}
                  <br />
                  {m.webDashboard.createGame.hero.titleTrail}
                </>
              ) : (
                m.createGame.typeCards.friendlyTournament.title
              )}
            </PageTitle>
            <p className="text-dim text-meta mt-2.5 leading-normal">
              {step === 1
                ? m.socialCreate.type.hint
                : m.socialCreate.where.subtitle}
            </p>
          </>
        )
      }
      footer={
        step === 1 ? null : (
          <div className="flex items-center gap-2.5">
            {step < 4 ? (
              <div className="min-w-0 flex-1">
                <p className="text-muted-foreground text-meta">
                  {m.common.next}
                </p>
                <p className="text-body font-semibold">{nextTitle}</p>
              </div>
            ) : null}
            <Button
              type="button"
              size="lg"
              className={step === 4 ? "flex-1" : "shrink-0"}
              onClick={() => {
                if (step < 4) {
                  setStep((step + 1) as CreateFlowStep);
                }
              }}
            >
              {step === 4
                ? m.webDashboard.createGame.createTournament
                : m.common.continue}
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/dashboard/design/social-create">
                {m.common.cancel}
              </Link>
            </Button>
          </div>
        )
      }
    >
      {step === 1 ? (
        <TypeStep
          selectedType="friendly_tournament"
          onSelect={() => setStep(2)}
        />
      ) : (
        <FriendlyTournamentSteps
          step={step}
          now={now}
          groups={GROUPS}
          selectedGroupId={draft.groupId}
          onGroupId={(groupId) => update({ groupId })}
          audience={createDraftAudience({
            groupId: draft.groupId,
            isPublic: draft.isPublic && group?.verified === true,
          })}
          fromGroup={false}
          showInPublic={
            group?.verified
              ? {
                  newPlayersAsk: draft.newPlayersAsk,
                  onShown: (shown) =>
                    setDraft((current) =>
                      showGroupGameInPublic(current, shown),
                    ),
                  onNewPlayersAsk: (newPlayersAsk) => update({ newPlayersAsk }),
                }
              : undefined
          }
          venueCopy={m.createGame.venue.pick(m.createGame.venue.courtsOptional)}
          venues={VENUES}
          venuesLocked={false}
          venuesPending={false}
          venueId={draft.venueId}
          onVenueId={(venueId) =>
            setDraft((current) => changeCreateVenue(current, venueId))
          }
          emptyCatalog={false}
          courtIds={draft.courtIds}
          onToggleCourt={(courtId) =>
            update({
              courtIds: toggleNamedCourt(
                draft.courtIds,
                courtId,
                socialCourtCount({ ...draft, venueCourtCount }),
              ),
            })
          }
          teamCount={draft.teamCount}
          onSize={(size) => changeSize(draft.tournamentShape, size)}
          tournamentShape={draft.tournamentShape}
          onTournamentShape={(next) =>
            changeSize(next, createSizeValue(next, draft.teamCount))
          }
          poolCount={draft.poolCount}
          onPoolCount={(poolCount) =>
            update({
              poolCount,
              qualifiersPerPool: reclampQualifiersPerPool(
                draft.teamCount,
                poolCount,
                draft.qualifiersPerPool,
              ),
            })
          }
          qualifiersPerPool={draft.qualifiersPerPool}
          onQualifiersPerPool={(qualifiersPerPool) =>
            update({ qualifiersPerPool })
          }
          day={draft.day}
          onDay={(day) =>
            setDraft((current) => changeCreateDay(current, day, locale))
          }
          startTime={draft.startTime}
          onStartTime={(startTime) => update({ startTime })}
          finishTime={draft.finishTime}
          onFinishTime={(finishTime) => update({ finishTime })}
          socialWindow={socialWindow}
          matchMinutes={draft.matchMinutes}
          onMatchMinutes={(matchMinutes) => update({ matchMinutes })}
          name={draft.name}
          onName={(name) => update({ name, nameTouched: true })}
          showLevelRange={draft.preferLevelRange}
          onEntryMode={(mode) => update({ preferLevelRange: mode === "range" })}
          levelMin={draft.levelMin}
          levelMax={draft.levelMax}
          onLevelRange={(range) =>
            update({
              preferLevelRange: true,
              levelMin: range.min,
              levelMax: range.max,
            })
          }
          price={draft.pricePerPlayer}
          onPrice={(pricePerPlayer) => update({ pricePerPlayer })}
          trackPayments={draft.trackPayments}
          onTrackPayments={(trackPayments) => update({ trackPayments })}
          genderTag={draft.genderTag}
          onGenderTag={(genderTag) => update({ genderTag })}
          requiresApproval={draft.requiresApproval}
          onRequiresApproval={(requiresApproval) =>
            update({ requiresApproval })
          }
          isHidden={draft.isHidden}
          onIsHidden={(isHidden) => update({ isHidden })}
          allowSoloRegister={draft.allowSoloRegister}
          onAllowSoloRegister={(allowSoloRegister) =>
            update({ allowSoloRegister })
          }
          organizerMakesTeams={draft.organizerMakesTeams}
          onOrganizerMakesTeams={(organizerMakesTeams) =>
            update({ organizerMakesTeams })
          }
          groupName={group?.name ?? m.invite.kind.group}
          groupVerified={group?.verified ?? false}
          rated={draft.rated}
          onRated={(rated) => update({ rated })}
          series={null}
          seriesReview={null}
        />
      )}
    </CreateFlowShell>
  );
}
