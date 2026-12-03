"use client";

import { Plus, Trophy } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { UserAvatar } from "~/components/common/user-avatar";
import { FriendlyGameJoinSheet } from "~/components/games/friendly-game-join-sheet";
import { AloneJoinSheet } from "~/components/games/tournament-alone-parts";
import {
  SUMMARY_CARD_ACTION_CLASS,
  SUMMARY_CARD_INSET,
  SummaryCardBody,
  SummaryCardFooter,
  SummaryCardShell,
} from "~/components/games/summary-card-shell";
import { JoinSettingsBadges } from "~/components/games/join-settings-tags";
import {
  PublicListingLines,
  PublicOriginLine,
} from "~/components/games/public-listing";
import { GenderTagBadge } from "~/components/games/gender-tag";
import { SeriesHeroLine } from "~/components/series/series-hero-line";
import { GameStatusBadge } from "~/components/temba/game-status-badge";
import { HatchFlag } from "~/components/temba/seat";
import { Badge } from "~/components/ui/badge";
import { Button, buttonVariants } from "~/components/ui/button";
import { useLocale, useMessages } from "~/components/locale-provider";
import {
  formatGameCardDay,
  formatRelativeDay,
} from "@repo/domain/format-game-start";
import {
  formatHomeCountdown,
  formatHomeKickoff,
} from "@repo/domain/home-countdown";
import type { PublicListing } from "@repo/domain/game-audience";
import { gameCardRatingTag } from "@repo/domain/game-rating-impact";
import {
  joinActionLabel,
  joinRequestIsPending,
} from "@repo/domain/game-join-settings";
import { formatLevelRangeLabel } from "@repo/domain/level-range";
import { formatPricePerPlayerFils } from "@repo/domain/price-per-player";
import { isAmericano } from "@repo/domain/tournament-americano";
import {
  showsTournamentOpenFlag,
  tournamentCardAction,
  tournamentCardActionLabel,
  tournamentCardAlonePlayers,
  tournamentCardAloneSeats,
  tournamentCardBandMeta,
  tournamentCardDateLine,
  tournamentCardKnockoutLine,
  tournamentCardOpenCount,
  tournamentCardPairs,
  homeTournamentMatchActionLabel,
  tournamentMatchAction,
  tournamentMatchActionLabel,
  tournamentMatchGroupLabel,
  tournamentMatchGroupStanding,
  tournamentMatchHeadline,
  tournamentMatchKickoffLine,
  tournamentMatchLastResultLine,
  tournamentMatchRoundLabel,
  tournamentMatchRoundLine,
  tournamentMatchRoundsLeftLine,
  tournamentMatchStandingLine,
  tournamentMatchStatus,
  tournamentMatchup,
  tournamentMatchupName,
  tournamentMatchVenueLine,
  tournamentOccupantLabel,
  tournamentOpenFlagLabel,
  tournamentTeamPairLabel,
  tournamentTeamsLine,
  type TournamentMatchPhase,
} from "@repo/domain/tournament-card";
import { hasKnockout } from "@repo/domain/tournament-rounds";
import type { Locale } from "@repo/i18n/locale";
import { registerResultToast } from "~/lib/register-result-toast";
import { cn } from "~/lib/utils";
import { api, type RouterOutputs } from "~/trpc/react";

type TournamentCardGame = RouterOutputs["games"]["listMyGames"][number];
type TournamentCardTeam = NonNullable<
  TournamentCardGame["tournament"]
>["teams"][number];
type TeamOccupant = TournamentCardTeam["left"];
type AlonePlayer = NonNullable<
  NonNullable<TournamentCardGame["tournament"]>["alonePlayers"]
>[number];

function CardBand({ label, meta }: { label: string; meta: string | null }) {
  return (
    <div
      className={cn(
        "surface-focus pointer-events-none relative z-10 flex items-center justify-between gap-2.5 py-3",
        SUMMARY_CARD_INSET,
      )}
    >
      <span className="flex min-w-0 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.04em]">
        <Trophy aria-hidden="true" className="size-3.5 shrink-0" />
        {label}
      </span>
      {meta ? (
        <span className="text-dim shrink-0 font-mono text-[10px] uppercase">
          {meta}
        </span>
      ) : null}
    </div>
  );
}

function RatingScopeBadge({ game }: { game: TournamentCardGame }) {
  const locale = useLocale();
  const tag = gameCardRatingTag(game, locale);
  return tag ? (
    <Badge variant="outline" data-slot="game-card-rating-scope">
      {tag}
    </Badge>
  ) : null;
}

function OpenFlag({ openTeams }: { openTeams: number }) {
  const locale = useLocale();
  const label = tournamentOpenFlagLabel(openTeams, locale);
  if (openTeams <= 0) {
    return <span className="text-muted-foreground shrink-0">{label}</span>;
  }
  return <HatchFlag className="shrink-0 font-semibold">{label}</HatchFlag>;
}

function PairSquare({
  occupant,
  onInk,
  overlap,
  large = false,
}: {
  occupant: TeamOccupant;
  onInk: boolean;
  overlap: boolean;
  large?: boolean;
}) {
  const shape = cn(
    large ? "size-9 rounded-md" : "size-8 rounded-sm",
    "shrink-0",
    overlap ? "-ms-2" : null,
    overlap && onInk && occupant ? "ring-paper ring-2" : null,
  );
  if (!occupant) {
    return <span aria-hidden="true" className={cn("hatch", shape)} />;
  }
  return (
    <UserAvatar
      name={occupant.name}
      image={occupant.image}
      className={cn(
        shape,
        "*:data-[slot=avatar-fallback]:rounded-none",
        large
          ? "*:data-[slot=avatar-fallback]:text-eyebrow"
          : "*:data-[slot=avatar-fallback]:text-[11px]",
        onInk
          ? "*:data-[slot=avatar-fallback]:bg-control *:data-[slot=avatar-fallback]:text-on-control"
          : "border-rule *:data-[slot=avatar-fallback]:bg-paper *:data-[slot=avatar-fallback]:text-ink border",
      )}
    />
  );
}

function TeamPair({ team }: { team: TournamentCardTeam }) {
  const locale = useLocale();
  return (
    <span className="flex flex-none items-center">
      <PairSquare
        occupant={team.left}
        onInk={team.isViewerTeam}
        overlap={false}
      />
      <PairSquare occupant={team.right} onInk={team.isViewerTeam} overlap />
      <span className="sr-only">{tournamentTeamPairLabel(team, locale)}</span>
    </span>
  );
}

function PlaceholderSquare({ overlap }: { overlap: boolean }) {
  return (
    <span
      className={cn(
        "border-muted-foreground/50 bg-paper text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-sm border border-dashed",
        overlap ? "-ms-2" : null,
      )}
    >
      <Plus className="size-3.5" strokeWidth={1.5} />
    </span>
  );
}

function PlaceholderPair() {
  return (
    <span aria-hidden="true" className="flex flex-none items-center">
      <PlaceholderSquare overlap={false} />
      <PlaceholderSquare overlap />
    </span>
  );
}

function TeamPairs({
  teams,
  teamsAllowed,
  registrationOpen,
}: {
  teams: readonly TournamentCardTeam[];
  teamsAllowed: number | null;
  registrationOpen: boolean;
}) {
  const m = useMessages();
  const { shown, remaining, placeholders } = tournamentCardPairs(teams, {
    teamsAllowed,
    registrationOpen,
  });
  if (shown.length === 0 && placeholders === 0) {
    return (
      <p className="text-muted-foreground text-meta">
        {m.tournament.card.noTeamsYet}
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {shown.map((team) => (
        <TeamPair key={team.gameTeamId} team={team} />
      ))}
      {Array.from({ length: placeholders }, (_, index) => (
        <PlaceholderPair key={index} />
      ))}
      {remaining > 0 ? (
        <span className="text-muted-foreground text-meta">
          <bdi dir="ltr">+{remaining}</bdi>
        </span>
      ) : null}
    </div>
  );
}

function AlonePlayerSquares({
  players,
  cap,
  registrationOpen,
}: {
  players: readonly AlonePlayer[];
  cap: number;
  registrationOpen: boolean;
}) {
  const m = useMessages();
  const locale = useLocale();
  const { shown, remaining, placeholders } = tournamentCardAlonePlayers(
    players,
    { cap, registrationOpen },
  );
  if (shown.length === 0 && placeholders === 0) {
    return (
      <p className="text-muted-foreground text-meta">
        {m.aloneTeams.card.noPlayersYet}
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {shown.map((player) => (
        <span key={player.userId} className="flex flex-none">
          <PairSquare
            occupant={player}
            onInk={player.isViewer}
            overlap={false}
          />
          <span className="sr-only">
            {tournamentOccupantLabel(player, locale)}
          </span>
        </span>
      ))}
      {Array.from({ length: placeholders }, (_, index) => (
        <span key={index} aria-hidden="true" className="flex flex-none">
          <PlaceholderSquare overlap={false} />
        </span>
      ))}
      {remaining > 0 ? (
        <span className="text-muted-foreground text-meta ms-1.5">
          <bdi dir="ltr">+{remaining}</bdi>
        </span>
      ) : null}
    </div>
  );
}

function PriceLine({ fils }: { fils: number | null }) {
  const m = useMessages();
  const locale = useLocale();
  const amount = formatPricePerPlayerFils(fils, locale);
  if (!amount) {
    return <span className="min-w-0 flex-1" />;
  }
  return (
    <span className="flex min-w-0 flex-1 items-baseline gap-1.5 truncate">
      <b className="text-lead font-bold tracking-[-0.03em]">{amount}</b>
      {amount === m.createGame.price.free ? null : (
        <span className="text-muted-foreground text-meta truncate">
          {m.tournament.join.pricePerPlayer}
        </span>
      )}
    </span>
  );
}

export function TournamentSummaryCard({
  game,
  href,
  groupName,
  listing = null,
  actionPending = false,
  onJoinSeat,
  onJoinWaitlist,
  as: Element = "li",
}: {
  game: TournamentCardGame;
  href: string;
  groupName?: string | null;
  /** On the Public tab: where the Social comes from and how a new player gets in. */
  listing?: PublicListing | null;
  actionPending?: boolean;
  onJoinSeat: (sideIndex: number, position: "left" | "right") => void;
  onJoinWaitlist: () => void;
  as?: "li" | "article";
}) {
  const m = useMessages();
  const locale = useLocale();
  const utils = api.useUtils();
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const tournament = game.tournament;
  const teams = tournament?.teams ?? [];
  const alone = tournamentCardAloneSeats(game);
  // A Social that takes players has no seat to pick: players sign up through
  // `register` (ADR-0096). An Americano asks for no side either (ADR-0094).
  const asksSide =
    alone != null && !isAmericano(game.format, game.tournamentShape);
  const registerAlone = api.games.register.useMutation({
    onSuccess: async (result) => {
      toast.success(registerResultToast(result, locale));
      setSheetOpen(false);
      await Promise.all([
        utils.games.byId.invalidate({ id: game.id }),
        utils.games.listMyGames.invalidate(),
        utils.games.listPublicPickup.invalidate(),
        utils.users.home.invalidate(),
      ]);
    },
    onError: (error) => {
      if (!sheetOpen) {
        toast.error(error.message);
      }
    },
  });
  const pending = actionPending || registerAlone.isPending;
  const title =
    game.name ?? game.venue?.name ?? m.webTournament.card.untitledGame;
  const dateLine = tournamentCardDateLine(
    game.windowStart,
    game.windowEnd,
    locale,
  );
  const levelLabel = formatLevelRangeLabel(
    game.levelMinTenths,
    game.levelMaxTenths,
    locale,
  );
  const listedPrice = listing
    ? formatPricePerPlayerFils(game.pricePerPlayerFils, locale)
    : null;
  const subLine = [
    game.venue?.name,
    levelLabel ? m.webTournament.card.levelMeta(levelLabel) : null,
    listedPrice && listedPrice !== m.createGame.price.free
      ? m.game.partner.priceEach(listedPrice)
      : listedPrice,
  ]
    .filter(Boolean)
    .join(m.tournament.listSeparator);
  const cancelled = game.registrationStatus === "cancelled";
  const action = tournamentCardAction(game);
  const requested = joinRequestIsPending(game);
  const interactive =
    !requested && (action === "join" || action === "join_waitlist");
  const cardActionLabel = tournamentCardActionLabel(action, locale);
  const actionLabel = requested
    ? m.game.joinApproval.requested
    : interactive
      ? joinActionLabel(game, cardActionLabel, locale)
      : cardActionLabel;
  const knockoutLine = tournamentCardKnockoutLine(game, locale);

  return (
    <Element data-slot="tournament-summary-card">
      <SummaryCardShell
        emphasis
        href={href}
        linkLabel={[title, m.tournament.card.bandLabel, dateLine]
          .filter(Boolean)
          .join(m.tournament.listSeparator)}
      >
        <CardBand
          label={m.tournament.card.bandLabel}
          meta={tournamentCardBandMeta(tournament?.roundCount, locale, game)}
        />

        <SummaryCardBody>
          {listing ? (
            <PublicOriginLine origin={listing.origin} className="mb-3" />
          ) : null}
          <div className="text-body flex items-center justify-between gap-2.5">
            <span className="text-muted-foreground min-w-0 truncate">
              {game.windowStart
                ? m.tournament.home.starts(
                    formatGameCardDay(game.windowStart, locale),
                  )
                : null}
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <RatingScopeBadge game={game} />
              {cancelled ? (
                <GameStatusBadge status="cancelled" />
              ) : showsTournamentOpenFlag(game) ? (
                <OpenFlag openTeams={tournamentCardOpenCount(game)} />
              ) : null}
            </span>
          </div>

          <h3 className="font-expanded text-h1-lg mt-4 line-clamp-2 leading-none tracking-[-0.035em]">
            {title}
          </h3>
          {dateLine ||
          game.genderTag ||
          game.requiresApproval ||
          game.isHidden ? (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
              {dateLine ? <p className="text-body">{dateLine}</p> : null}
              <span className="flex flex-wrap items-center gap-1.5">
                <GenderTagBadge genderTag={game.genderTag} />
                <JoinSettingsBadges game={game} />
              </span>
            </div>
          ) : null}
          {subLine ? (
            <p className="text-muted-foreground text-meta mt-0.5 truncate">
              {subLine}
            </p>
          ) : null}
          {game.series ? (
            <SeriesHeroLine
              series={game.series}
              tone="paper"
              className="mt-2.5"
            />
          ) : null}
          {knockoutLine ? (
            <p className="text-body mt-2.5 truncate font-semibold">
              {knockoutLine}
            </p>
          ) : null}

          <div className="border-rule my-4 border-t" />

          <p className="text-muted-foreground text-meta pb-2.5">
            {tournamentTeamsLine(game, locale)}
          </p>
          {alone ? (
            <AlonePlayerSquares
              players={alone.players}
              cap={alone.cap}
              registrationOpen={showsTournamentOpenFlag(game)}
            />
          ) : (
            <TeamPairs
              teams={teams}
              teamsAllowed={game.teamsAllowed}
              registrationOpen={showsTournamentOpenFlag(game)}
            />
          )}
        </SummaryCardBody>

        <SummaryCardFooter>
          {listing ? (
            <PublicListingLines listing={listing} />
          ) : (
            <PriceLine fils={game.pricePerPlayerFils} />
          )}
          {interactive ? (
            <Button
              type="button"
              variant={"default"}
              className={cn(SUMMARY_CARD_ACTION_CLASS, "pointer-events-auto")}
              disabled={pending}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                if (action === "join" && (asksSide || !alone)) {
                  registerAlone.reset();
                  setSheetOpen(true);
                  return;
                }
                if (alone) {
                  registerAlone.mutate({ gameId: game.id });
                  return;
                }
                onJoinWaitlist();
              }}
            >
              {pending ? m.game.cta.joining : actionLabel}
            </Button>
          ) : (
            <span
              className={cn(
                buttonVariants({
                  variant: action === "invite_partner" ? "default" : "outline",
                }),
                SUMMARY_CARD_ACTION_CLASS,
              )}
            >
              {actionLabel}
            </span>
          )}
        </SummaryCardFooter>
      </SummaryCardShell>

      {action === "join" && asksSide ? (
        <AloneJoinSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          pending={registerAlone.isPending}
          error={registerAlone.error}
          viewerNeedsApproval={game.viewerNeedsApproval}
          onSubmit={(preferredSide) =>
            registerAlone.mutate({ gameId: game.id, preferredSide })
          }
        />
      ) : action === "join" && tournament && !alone ? (
        <FriendlyGameJoinSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          title={title}
          sides={tournament.joinSides}
          pending={actionPending}
          pricePerPlayerFils={game.pricePerPlayerFils}
          gameId={game.id}
          format={game.format}
          registrationMode={game.registrationMode}
          canRegister={game.canRegister}
          windowStart={game.windowStart}
          windowEnd={game.windowEnd}
          venueName={game.venue?.name ?? null}
          groupName={groupName ?? game.groupName}
          levelMinTenths={game.levelMinTenths}
          levelMaxTenths={game.levelMaxTenths}
          poolCount={game.poolCount}
          tournamentShape={game.tournamentShape}
          teamsAllowed={game.teamsAllowed}
          storedRoundCount={tournament.roundCount}
          allowSoloRegister={tournament.allowSoloRegister}
          viewerNeedsApproval={game.viewerNeedsApproval}
          onPickSeat={(sideIndex, position) => {
            if (position !== "either") {
              onJoinSeat(sideIndex, position);
            }
          }}
        />
      ) : null}
    </Element>
  );
}

function MatchupColumn({
  side,
  isViewerSide,
}: {
  side: TournamentCardGame["sides"][number] | null;
  isViewerSide: boolean;
}) {
  const locale = useLocale();
  const name = tournamentMatchupName(side, locale);
  return (
    <div
      className={cn(
        "flex min-w-0 flex-1 flex-col gap-2",
        isViewerSide ? "items-start" : "items-end",
      )}
    >
      <span className="flex flex-none items-center">
        <PairSquare
          occupant={side?.left ?? null}
          onInk={isViewerSide}
          overlap={false}
          large
        />
        <PairSquare
          occupant={side?.right ?? null}
          onInk={isViewerSide}
          overlap
          large
        />
      </span>
      {name ? (
        <span
          className={cn(
            "text-meta max-w-full truncate",
            isViewerSide ? "font-semibold" : "text-muted-foreground text-end",
          )}
        >
          {name}
        </span>
      ) : null}
    </div>
  );
}

function useMatchStatus(
  startsAt: Date,
  locale: Locale,
  phase?: TournamentMatchPhase,
) {
  const [now, setNow] = React.useState(() => new Date());

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  return tournamentMatchStatus(
    phase,
    formatHomeCountdown(startsAt, now, locale),
    locale,
  );
}

function Matchup({ sides }: { sides: TournamentCardGame["sides"] }) {
  const m = useMessages();
  const { viewer, opponent } = tournamentMatchup(sides);
  return (
    <div className="flex items-center gap-2.5">
      <MatchupColumn side={viewer} isViewerSide={viewer != null} />
      <span className="text-muted-foreground text-eyebrow flex-none">
        {m.webTournament.vs}
      </span>
      <MatchupColumn side={opponent} isViewerSide={false} />
    </div>
  );
}

export function TournamentMatchCard({
  game,
  href,
}: {
  game: TournamentCardGame;
  href: string;
}) {
  const m = useMessages();
  const locale = useLocale();
  const startsAt = new Date(game.startTime);
  const kickoff = formatHomeKickoff(startsAt, locale);
  const day = formatRelativeDay(startsAt, locale, { sameDayLabel: "Tonight" });
  const status = useMatchStatus(startsAt, locale);
  const title =
    game.name ?? game.venue?.name ?? m.webTournament.card.untitledGame;
  const roundLine = tournamentMatchRoundLine(
    game.roundNumber,
    game.poolMatch,
    locale,
    game.knockoutMatch,
  );
  const venueLine = tournamentMatchVenueLine(
    game.venue?.name,
    game.courtName,
    locale,
  );
  const standingLine = tournamentMatchStandingLine(game.poolMatch, locale);
  const lastResultLine = tournamentMatchLastResultLine(
    game.poolMatch?.lastResult,
    locale,
  );

  return (
    <li data-slot="tournament-match-card">
      <SummaryCardShell
        emphasis
        href={href}
        linkLabel={[
          title,
          roundLine,
          `${kickoff.time} ${kickoff.meridiem}`,
          day,
        ]
          .filter(Boolean)
          .join(m.tournament.listSeparator)}
      >
        <CardBand
          label={m.tournament.card.matchBandLabel}
          meta={tournamentMatchRoundLabel(game, locale)}
        />

        <SummaryCardBody>
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-px">
              <h3 className="text-body truncate font-semibold">{title}</h3>
              {roundLine ? (
                <p className="text-muted-foreground text-eyebrow truncate">
                  {roundLine}
                </p>
              ) : null}
            </div>
            <span className="flex shrink-0 items-center gap-2">
              <RatingScopeBadge game={game} />
              {status ? (
                <span className="text-muted-foreground text-meta tabular-nums">
                  {status}
                </span>
              ) : null}
            </span>
          </div>

          <p className="mt-3.5 flex flex-wrap items-baseline gap-x-[9px]">
            <span className="font-expanded text-[46px] tabular-nums leading-none tracking-[-0.045em]">
              {kickoff.time}
            </span>
            {kickoff.meridiem ? (
              <span className="text-muted-foreground text-title font-medium leading-none">
                {kickoff.meridiem}
              </span>
            ) : null}
            <span className="text-body font-medium">{day}</span>
          </p>
          {venueLine ? (
            <p className="text-muted-foreground text-meta mt-2 truncate">
              {venueLine}
            </p>
          ) : null}

          <div className="border-rule my-4 border-t" />

          <Matchup sides={game.sides} />

          {standingLine ? (
            <>
              <div className="border-rule my-4 border-t" />
              <p className="text-muted-foreground text-meta">{standingLine}</p>
            </>
          ) : null}
        </SummaryCardBody>

        <SummaryCardFooter>
          <span className="text-muted-foreground text-meta min-w-0 flex-1 truncate">
            {lastResultLine}
          </span>
          <span
            className={cn(
              buttonVariants({ variant: "outline" }),
              SUMMARY_CARD_ACTION_CLASS,
            )}
          >
            {tournamentMatchActionLabel("view", locale)}
          </span>
        </SummaryCardFooter>
      </SummaryCardShell>
    </li>
  );
}

export function HomeTournamentMatchCard({
  game,
  href,
  phase,
  canAddResults = false,
}: {
  game: TournamentCardGame;
  href: string;
  phase: TournamentMatchPhase;
  canAddResults?: boolean;
}) {
  const m = useMessages();
  const locale = useLocale();
  const startsAt = new Date(game.startTime);
  const kickoff = formatHomeKickoff(startsAt, locale);
  const status = useMatchStatus(startsAt, locale, phase);
  const action = tournamentMatchAction(phase, canAddResults);
  const title =
    game.name ?? game.venue?.name ?? m.webTournament.card.untitledGame;
  const headline = tournamentMatchHeadline(
    game.roundNumber,
    kickoff.relativeDay,
    locale,
    game.knockoutMatch,
  );
  const kickoffLine = tournamentMatchKickoffLine(
    kickoff,
    game.venue?.name,
    locale,
  );
  const groupLabel = tournamentMatchGroupLabel(game.poolMatch, locale);
  const groupStanding = tournamentMatchGroupStanding(game.poolMatch, locale);
  const roundsLeftLine = tournamentMatchRoundsLeftLine(
    game.roundNumber,
    game.roundCount,
    locale,
    {
      knockoutMatch: game.knockoutMatch,
      thenKnockout: hasKnockout(game.format, game.tournamentShape),
    },
  );

  return (
    <article data-slot="tournament-match-card">
      <SummaryCardShell
        emphasis
        href={href}
        linkLabel={[title, headline, kickoffLine]
          .filter(Boolean)
          .join(m.tournament.listSeparator)}
      >
        <CardBand
          label={m.tournament.card.matchBandLabel}
          meta={tournamentMatchRoundLabel(game, locale)}
        />

        <SummaryCardBody>
          <div className="text-muted-foreground text-meta flex items-center justify-between gap-3">
            <h3 className="min-w-0 truncate">{title}</h3>
            <span className="flex shrink-0 items-center gap-2">
              <RatingScopeBadge game={game} />
              {status ? <span className="tabular-nums">{status}</span> : null}
            </span>
          </div>

          <p className="font-expanded mt-2.5 text-[30px] leading-none tracking-[-0.035em]">
            {headline}
          </p>
          <p className="text-body mt-2 truncate">{kickoffLine}</p>
          {game.courtName ? (
            <p className="text-muted-foreground text-meta truncate">
              {game.courtName}
            </p>
          ) : null}

          <div className="border-rule my-4 border-t" />

          <Matchup sides={game.sides} />

          {groupLabel ? (
            <>
              <div className="border-rule my-4 border-t" />
              <div className="text-meta flex items-center justify-between gap-2.5">
                <span className="text-muted-foreground shrink-0">
                  {groupLabel}
                </span>
                <span className="min-w-0 truncate font-semibold">
                  {groupStanding}
                </span>
              </div>
            </>
          ) : null}
        </SummaryCardBody>

        <SummaryCardFooter>
          <span className="text-muted-foreground text-meta min-w-0 flex-1 truncate">
            {roundsLeftLine}
          </span>
          <span
            className={cn(
              buttonVariants({
                variant: action === "add_results" ? "default" : "outline",
              }),
              SUMMARY_CARD_ACTION_CLASS,
              "px-[18px]",
              action !== "add_results" && "border-ink",
            )}
          >
            {homeTournamentMatchActionLabel(action, locale, game.knockoutMatch)}
          </span>
        </SummaryCardFooter>
      </SummaryCardShell>
    </article>
  );
}
