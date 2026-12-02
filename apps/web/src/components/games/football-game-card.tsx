"use client";

import {
  formatGameDay,
  formatGameCardDay,
} from "@repo/domain/format-game-start";
import { footballSection } from "@repo/domain/football-hub";
import {
  footballBibName,
  footballSlotCode,
  isFootballBib,
  type FootballBib,
} from "@repo/domain/football-lineup";
import { gameCustomName } from "@repo/domain/game-custom-name";
import {
  joinActionLabel,
  joinRequestIsPending,
} from "@repo/domain/game-join-settings";
import { gameCardRatingTag } from "@repo/domain/game-rating-impact";
import { isPublicGame } from "@repo/domain/game-rating-scope";
import { sideSizeLabel } from "@repo/domain/game-shape";
import { formatHomeKickoff } from "@repo/domain/home-countdown";
import type { PublicListing } from "@repo/domain/game-audience";
import type {
  HubGameFootballSide,
  HubGameRow,
} from "@repo/domain/hub-game-row";
import { formatLevelRangeLabel } from "@repo/domain/level-range";
import { formatPricePerPlayerFils } from "@repo/domain/price-per-player";
import Link from "next/link";

import { useLocale, useMessages } from "~/components/locale-provider";
import { ScoreText } from "~/components/temba/score-text";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";

import { BibChip, bibStyle } from "./football-bibs";
import { JoinSettingsBadges } from "./join-settings-tags";
import { GenderTagBadge } from "./gender-tag";
import { SeatBar } from "./football-pool-grid";
import { PublicListingLines, PublicOriginLine } from "./public-listing";
import {
  SUMMARY_CARD_ACTION_CLASS,
  SummaryCardBody,
  SummaryCardFooter,
  SummaryCardShell,
} from "./summary-card-shell";

function bibOf(side: HubGameFootballSide): FootballBib {
  if (isFootballBib(side.bib)) {
    return side.bib;
  }
  return side.sideIndex === 1 ? "black" : "white";
}

function SizeTag({ sideSize }: { sideSize: number | null }) {
  const locale = useLocale();
  return sideSize ? (
    <span className="text-muted-foreground shrink-0 font-mono text-[11px]">
      {sideSizeLabel(sideSize, locale).toUpperCase()}
    </span>
  ) : null;
}

function ChallengeMarker() {
  const m = useMessages();
  return (
    <span className="shrink-0 font-mono text-[11px] font-semibold uppercase">
      {m.challenge.marker}
    </span>
  );
}

function Kickoff({ game }: { game: HubGameRow }) {
  const m = useMessages();
  const locale = useLocale();
  const kickoff = formatHomeKickoff(game.startTime, locale);
  const customName = gameCustomName(game);
  const place = [game.venue?.name, game.courtName]
    .filter(Boolean)
    .join(m.tournament.listSeparator);
  const day = formatGameCardDay(game.startTime, locale);
  return (
    <div className="flex items-start gap-4">
      <p className="flex items-baseline gap-1">
        <span className="font-expanded text-h2 tabular-nums leading-none">
          {kickoff.time}
        </span>
        <span className="text-muted-foreground text-meta">
          {kickoff.meridiem}
        </span>
      </p>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-semibold">
          {customName ?? (place.length > 0 ? place : m.common.football)}
        </p>
        <p className="text-muted-foreground text-meta">
          {customName && place.length > 0
            ? [place, day].join(m.tournament.listSeparator)
            : day}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5">
        {game.challenge ? <ChallengeMarker /> : null}
        <SizeTag sideSize={game.football?.sideSize ?? null} />
      </div>
    </div>
  );
}

function SideLine({ side }: { side: HubGameFootballSide }) {
  const m = useMessages();
  const locale = useLocale();
  const bib = bibOf(side);
  return (
    <div className="flex items-center gap-2">
      <span className="text-meta flex w-20 shrink-0 items-center gap-1.5 font-semibold">
        <BibChip bib={bib} />
        <span className="truncate">
          {footballBibName(bib, side.sideIndex, locale)}
        </span>
      </span>
      <span
        aria-label={side.members
          .map((member) => member.name)
          .join(m.tournament.listSeparator)}
        className="flex min-w-0 flex-1 -space-x-1 overflow-hidden"
      >
        {side.members.map((member) => (
          <span
            key={member.userId}
            aria-hidden="true"
            className="ring-paper size-[22px] shrink-0 rounded-full border ring-2"
            style={bibStyle(bib)}
          />
        ))}
      </span>
      <span className="text-muted-foreground text-meta">
        {side.members.length}
      </span>
    </div>
  );
}

function ResultBody({ game }: { game: HubGameRow }) {
  const m = useMessages();
  const locale = useLocale();
  const football = game.football!;
  const sides = football.sides ?? [];
  const viewerSide = football.viewer.sideIndex;
  const side = (index: 1 | 2) => sides.find((row) => row.sideIndex === index);
  const name = (index: 1 | 2) => {
    const row = side(index);
    return row
      ? footballBibName(bibOf(row), index, locale)
      : index === 1
        ? m.football.lineup.bibs.black
        : m.football.lineup.bibs.white;
  };
  const chip = (index: 1 | 2) => {
    const row = side(index);
    return row ? (
      <BibChip bib={bibOf(row)} className="size-6 rounded-md" />
    ) : null;
  };
  return (
    <div className="space-y-3">
      <div className="text-muted-foreground text-meta flex justify-between">
        <span>
          {[
            formatGameDay(game.startTime, locale, { weekday: "short" }),
            game.venue?.name,
          ]
            .filter(Boolean)
            .join(m.tournament.listSeparator)}
        </span>
        <SizeTag sideSize={football.sideSize} />
      </div>
      <div className="flex items-center gap-2.5">
        {chip(1)}
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{name(1)}</p>
          {viewerSide === 1 ? (
            <p className="text-muted-foreground text-meta">
              {m.webTournament.footballCard.youPlayed}
            </p>
          ) : null}
        </div>
        <ScoreText className="font-expanded text-h1">
          {football.score
            ? `${football.score.slot1} – ${football.score.slot2}`
            : "– –"}
        </ScoreText>
        <div className="min-w-0 flex-1 text-end">
          <p className="font-semibold">{name(2)}</p>
          {viewerSide === 2 ? (
            <p className="text-muted-foreground text-meta">
              {m.webTournament.footballCard.youPlayed}
            </p>
          ) : null}
        </div>
        {chip(2)}
      </div>
    </div>
  );
}

/**
 * A Public Game says it counts for Temba Level; any Game says who it is for
 * and who may join. On the Public tab the listing lines say what it counts
 * toward and its range, so the line gives the price instead.
 */
function ScopeLine({
  game,
  listing,
}: {
  game: HubGameRow;
  listing: PublicListing | null;
}) {
  const m = useMessages();
  const locale = useLocale();
  const tag =
    !listing && isPublicGame(game)
      ? gameCardRatingTag({ ...game, publicGame: true }, locale)
      : null;
  const price = formatPricePerPlayerFils(game.pricePerPlayerFils, locale);
  const range = listing
    ? price && price !== m.createGame.price.free
      ? m.game.partner.priceEach(price)
      : price
    : formatLevelRangeLabel(
        game.levelMinTenths,
        game.levelMaxTenths,
        locale,
        game.sport,
      );
  if (
    !tag &&
    !range &&
    !game.genderTag &&
    !game.requiresApproval &&
    !game.isHidden
  ) {
    return null;
  }
  return (
    <div className="text-meta flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <span className="flex flex-wrap items-center gap-1.5">
        {tag ? (
          <Badge variant="outline" data-slot="game-card-rating-scope">
            {tag}
          </Badge>
        ) : null}
        <GenderTagBadge genderTag={game.genderTag} />
        <JoinSettingsBadges game={game} />
      </span>
      {range ? (
        <span className="text-muted-foreground tabular-nums">{range}</span>
      ) : null}
    </div>
  );
}

function OpenBody({ game }: { game: HubGameRow }) {
  const m = useMessages();
  const seats = game.playersAllowed ?? (game.football?.sideSize ?? 5) * 2;
  const taken = game.registeredUserCount;
  const open = Math.max(0, seats - taken);
  return (
    <div className="space-y-4">
      <Kickoff game={game} />
      <SeatBar seats={seats} filled={taken} />
      <div className="text-meta flex justify-between">
        <span>
          <span className="font-semibold tabular-nums">
            {m.football.hub.card.playersOf(Math.min(taken, seats), seats)}
          </span>
          {open > 0 ? (
            <span className="text-muted-foreground">
              {m.football.hub.card.openSpots(open)}
            </span>
          ) : null}
        </span>
        <span className="text-muted-foreground">
          {m.football.hub.card.waitingForPlayers}
        </span>
      </div>
    </div>
  );
}

function TeamsBody({ game }: { game: HubGameRow }) {
  const m = useMessages();
  const locale = useLocale();
  const football = game.football!;
  const viewerSide = football.sides?.find(
    (side) => side.sideIndex === football.viewer.sideIndex,
  );
  const code = footballSlotCode(
    football.viewer.role,
    football.viewer.position,
    locale,
  );
  return (
    <div className="space-y-4">
      <Kickoff game={game} />
      <div className="space-y-1.5">
        {football.sides?.map((side) => (
          <SideLine key={side.sideIndex} side={side} />
        ))}
      </div>
      {viewerSide ? (
        <p className="text-meta">
          <span className="font-semibold">
            {m.webTournament.footballCard.youPlayIn(
              footballBibName(bibOf(viewerSide), viewerSide.sideIndex, locale),
            )}
          </span>
          {code ? (
            <span className="text-muted-foreground">
              {" "}
              {m.webTournament.footballCard.asCode(code)}
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

export function FootballGameCard({
  game,
  listing = null,
  pending,
  onJoinWaitlist,
  onConfirm,
}: {
  game: HubGameRow;
  /** On the Public tab: where the Game comes from and how a new player gets in. */
  listing?: PublicListing | null;
  pending: boolean;
  onJoinWaitlist: () => void;
  onConfirm: (matchId: string) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const football = game.football!;
  const section = footballSection(game, new Date());
  const href = `/dashboard/games/${game.id}`;
  const price = formatPricePerPlayerFils(game.pricePerPlayerFils, locale);
  const kickoff = formatHomeKickoff(game.startTime, locale);
  const label = m.webTournament.footballCard.linkLabel(
    game.venue?.name ?? m.common.football,
    formatGameCardDay(game.startTime, locale),
    kickoff.time,
    kickoff.meridiem,
  );

  let footer: React.ReactNode;
  if (section === "result") {
    const matchId = football.matchId;
    footer = (
      <SummaryCardFooter>
        <span className="text-muted-foreground text-meta truncate">
          {football.score
            ? football.enteredByName
              ? m.game.played.enteredBy(football.enteredByName)
              : m.webTournament.footballCard.scoreIn
            : m.webTournament.footballCard.scoreMissing}
        </span>
        {football.score && matchId ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={`${SUMMARY_CARD_ACTION_CLASS} pointer-events-auto`}
            pending={pending}
            onClick={() => onConfirm(matchId)}
          >
            {m.common.confirm}
          </Button>
        ) : (
          <Button
            size="sm"
            className={`${SUMMARY_CARD_ACTION_CLASS} pointer-events-auto`}
            asChild
          >
            <Link href={`${href}/score`}>
              {m.webTournament.footballScore.enterScore}
            </Link>
          </Button>
        )}
      </SummaryCardFooter>
    );
  } else if (section === "teams") {
    footer = (
      <SummaryCardFooter>
        <span className="text-muted-foreground text-meta">
          {football.sideSize
            ? m.webTournament.footballCard.startCaptainsPick(football.sideSize)
            : m.webTournament.footballCard.captainsPickStarters}
        </span>
        <span className={`${SUMMARY_CARD_ACTION_CLASS} text-meta`}>
          {m.common.open}
        </span>
      </SummaryCardFooter>
    );
  } else {
    footer = (
      <SummaryCardFooter>
        {listing ? (
          <PublicListingLines listing={listing} />
        ) : (
          <span className="text-muted-foreground text-meta">
            {price ? (
              <>
                <span className="text-ink font-semibold">{price}</span>
                {price === m.createGame.price.free
                  ? ""
                  : ` ${m.webTournament.footballCard.each}`}
              </>
            ) : (
              game.groupName
            )}
          </span>
        )}
        {game.canRegister ? (
          <Button
            size="sm"
            className={`${SUMMARY_CARD_ACTION_CLASS} pointer-events-auto`}
            asChild
          >
            <Link href={`${href}?intent=join`}>
              {joinActionLabel(game, m.game.cta.join, locale)}
            </Link>
          </Button>
        ) : game.canWaitlist ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className={`${SUMMARY_CARD_ACTION_CLASS} pointer-events-auto`}
            pending={pending}
            onClick={onJoinWaitlist}
          >
            {joinActionLabel(game, m.game.cta.joinWaitlist, locale)}
          </Button>
        ) : joinRequestIsPending(game) ? (
          <span className={`${SUMMARY_CARD_ACTION_CLASS} text-meta`}>
            {m.game.joinApproval.requested}
          </span>
        ) : game.isRegistered ? (
          <span className={`${SUMMARY_CARD_ACTION_CLASS} text-meta`}>
            {m.game.cta.youreIn}
          </span>
        ) : game.isWaitlisted ? (
          <span className={`${SUMMARY_CARD_ACTION_CLASS} text-meta`}>
            {m.game.partner.onTheWaitlist}
          </span>
        ) : null}
      </SummaryCardFooter>
    );
  }

  return (
    <li>
      <SummaryCardShell href={href} linkLabel={label}>
        <SummaryCardBody className="space-y-4">
          {listing ? <PublicOriginLine origin={listing.origin} /> : null}
          {section === "result" ? (
            <ResultBody game={game} />
          ) : section === "teams" ? (
            <TeamsBody game={game} />
          ) : (
            <OpenBody game={game} />
          )}
          {section === "result" ? null : (
            <ScopeLine game={game} listing={listing} />
          )}
        </SummaryCardBody>
        {footer}
      </SummaryCardShell>
    </li>
  );
}
