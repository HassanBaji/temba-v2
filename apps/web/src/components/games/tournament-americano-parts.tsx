"use client";

import { Link2Icon, PlusIcon, ShuffleIcon } from "lucide-react";
import * as React from "react";

import { initials } from "@repo/domain/initials";
import { shortPlayerName } from "@repo/domain/player-name";
import {
  roundCourtNumbers,
  socialMatchCourtLabel,
} from "@repo/domain/social-courts";
import {
  AMERICANO_PLAYER_MIN,
  AMERICANO_PLAYERS_PER_COURT,
  AMERICANO_ROUND_MIN,
  americanoFixedPairNumber,
  americanoFixedPairsFit,
  americanoFixedPartner,
  americanoMatchCount,
  americanoRotatingPlayers,
  americanoRoundMax,
  americanoRoundOf,
  americanoRounds,
  clampAmericanoRounds,
  isAmericanoFixedPair,
  swapInOrder,
  type AmericanoPair,
  type AmericanoTableRow,
} from "@repo/domain/tournament-americano";
import {
  americanoResultMark,
  signedDifference,
  viewerAmericanoMatches,
  type AmericanoViewMatch,
} from "@repo/domain/tournament-americano-view";
import { shuffledOrder } from "@repo/domain/tournament-king";

import { SeriesBadge } from "~/components/series/series-badge";
import type { SeriesTableBadges } from "~/components/series/series-edition-card-model";
import { ResultMark } from "~/components/temba/result-mark";
import { StepperField } from "~/components/games/stepper-field";
import { Button } from "~/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "~/components/ui/drawer";
import { FormErrorSummary } from "~/components/ui/form-error-summary";
import { CloseButton } from "~/components/ui/nav-icon-button";
import { useLocale, useMessages } from "~/components/locale-provider";
import { globalFormErrorMessage } from "~/lib/form-mutation-error";
import { cn } from "~/lib/utils";
import type { RouterOutputs } from "~/trpc/react";

import { InitialsMark, ROUND_CARD } from "./tournament-round-parts";

export type AmericanoBoard = RouterOutputs["games"]["americanoBoard"];
export type AmericanoPlayer = AmericanoBoard["players"][number];
export type AmericanoBoardRound = AmericanoBoard["rounds"][number];
export type AmericanoBoardMatch = AmericanoBoardRound["matches"][number];

export type MutationError = {
  message: string;
  data?: { zodError?: unknown } | null;
} | null;

export type AmericanoNames = ReadonlyMap<string, AmericanoPlayer>;

export function playerShortName(
  names: AmericanoNames,
  gamePlayerId: string,
  viewerGamePlayerId: string | null,
  you: string,
) {
  if (gamePlayerId === viewerGamePlayerId) {
    return you;
  }
  return shortPlayerName(names.get(gamePlayerId)?.name ?? "");
}

/** A player tile: photo or initials and a short name, solid for the viewer. */
export function AmericanoPlayerChip({
  name,
  image,
  isViewer,
  selected = false,
  onClick,
  label,
  place,
  pair,
}: {
  name: string;
  image?: string | null;
  isViewer: boolean;
  selected?: boolean;
  onClick?: () => void;
  label?: string;
  /** A Waitlist entry's place in line, shown at the end. */
  place?: number;
  /** The number of the fixed pair the player is in, shown at the end. */
  pair?: number;
}) {
  const m = useMessages();
  const content = (
    <>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a small avatar from the media host, as `AvatarImage` renders it
        <img
          src={image}
          alt=""
          aria-hidden="true"
          className="size-6 shrink-0 rounded-sm object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className={cn(
            "text-eyebrow w-6 shrink-0 font-semibold",
            isViewer || selected ? "text-paper" : "text-ink",
          )}
        >
          {initials(name)}
        </span>
      )}
      <span dir="auto" className="text-meta min-w-0 truncate">
        {isViewer ? m.common.you : shortPlayerName(name)}
      </span>
      {place != null ? (
        <span
          className={cn(
            "text-meta ms-auto shrink-0 tabular-nums",
            isViewer || selected ? "text-paper/70" : "text-muted-foreground",
          )}
        >
          {place}
        </span>
      ) : null}
      {pair != null ? (
        <span
          className={cn(
            "text-eyebrow ms-auto flex shrink-0 items-center gap-1",
            isViewer || selected ? "text-paper/70" : "text-muted-foreground",
          )}
        >
          <Link2Icon aria-hidden="true" className="size-3" />
          {m.tournamentAmericano.fixedPairs.pairTag(pair)}
        </span>
      ) : null}
    </>
  );
  const className = cn(
    "flex min-h-11 min-w-0 items-center gap-2 rounded-md border px-3 text-start",
    isViewer || selected
      ? "bg-ink text-paper border-ink"
      : "border-rule bg-paper text-ink",
  );
  if (onClick) {
    return (
      <button
        type="button"
        aria-pressed={selected}
        aria-label={label}
        onClick={onClick}
        className={cn(
          className,
          "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]",
        )}
      >
        {content}
      </button>
    );
  }
  return <div className={className}>{content}</div>;
}

export function OpenSeatChip({ onClick }: { onClick?: () => void }) {
  const m = useMessages().tournamentAmericano.players;
  const inner = (
    <>
      <span
        aria-hidden="true"
        className="hatch absolute inset-0 rounded-md opacity-60"
      />
      <span className="text-muted-foreground text-meta relative flex items-center gap-1.5">
        <PlusIcon aria-hidden="true" className="size-3.5" />
        {m.openSeat}
      </span>
    </>
  );
  const className =
    "border-rule relative flex min-h-11 items-center justify-center overflow-hidden rounded-md border border-dashed";
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        className,
        "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]",
      )}
    >
      {inner}
    </button>
  ) : (
    <div className={className}>{inner}</div>
  );
}

/** Every seat, two a row: the players in, then the open seats. */
export function AmericanoPlayersGrid({
  players,
  seatCount,
  viewerUserId,
  onOpenSeat,
  onPlayer,
  playerLabel,
  pairOf,
}: {
  players: readonly { userId: string; name: string; image?: string | null }[];
  seatCount: number;
  viewerUserId: string;
  onOpenSeat?: () => void;
  onPlayer?: (userId: string) => void;
  playerLabel?: (name: string) => string;
  /** The fixed pair number of a player, by User id. */
  pairOf?: (userId: string) => number | null;
}) {
  const open = Math.max(0, seatCount - players.length);
  return (
    <div className={cn(ROUND_CARD, "grid grid-cols-2 gap-1.5 p-2.5")}>
      {players.map((player) => (
        <AmericanoPlayerChip
          key={player.userId}
          name={player.name}
          image={player.image}
          isViewer={player.userId === viewerUserId}
          onClick={
            onPlayer && player.userId !== viewerUserId
              ? () => onPlayer(player.userId)
              : undefined
          }
          label={playerLabel?.(player.name)}
          pair={pairOf?.(player.userId) ?? undefined}
        />
      ))}
      {Array.from({ length: open }, (_, index) => (
        <OpenSeatChip key={`open-${index}`} onClick={onOpenSeat} />
      ))}
    </div>
  );
}

/** The Waitlist in line order, two a row, each with its place. */
export function AmericanoWaitlist({
  entries,
  viewerUserId,
}: {
  entries: readonly {
    id: string;
    userId: string | null;
    name: string;
    image: string | null;
  }[];
  viewerUserId: string;
}) {
  return (
    <ol className={cn(ROUND_CARD, "grid grid-cols-2 gap-1.5 p-2.5")}>
      {entries.map((entry, index) => (
        <li key={entry.id} className="min-w-0">
          <AmericanoPlayerChip
            name={entry.name}
            image={entry.image}
            isViewer={entry.userId === viewerUserId}
            place={index + 1}
          />
        </li>
      ))}
    </ol>
  );
}

function PairNames({
  ids,
  names,
  viewerGamePlayerId,
  align = "start",
  selected,
  onPick,
  fixed = false,
}: {
  ids: readonly string[];
  names: AmericanoNames;
  viewerGamePlayerId: string | null;
  align?: "start" | "end";
  selected?: ReadonlySet<string>;
  onPick?: (gamePlayerId: string) => void;
  /** The pair is a fixed pair: marked, and no swap may split it. */
  fixed?: boolean;
}) {
  const m = useMessages();
  return (
    <span
      className={cn(
        "flex min-w-0 flex-1 basis-0 flex-col overflow-hidden",
        !onPick && "gap-1",
        align === "end" ? "items-end text-end" : "items-start text-start",
      )}
    >
      {ids.map((id) => {
        const name =
          id === viewerGamePlayerId
            ? m.common.you
            : (names.get(id)?.name ?? "");
        if (onPick && !fixed) {
          const picked = selected?.has(id) ?? false;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={picked}
              onClick={() => onPick(id)}
              className={cn(
                "text-meta focus-visible:ring-ring/50 max-w-full break-words rounded-sm px-1.5 py-1 font-semibold leading-tight outline-none focus-visible:ring-[3px]",
                align === "end" ? "text-end" : "text-start",
                picked
                  ? "bg-ink text-paper"
                  : "underline-offset-2 hover:underline",
              )}
            >
              <span dir="auto">{name}</span>
            </button>
          );
        }
        return (
          <span
            key={id}
            dir="auto"
            className={cn(
              "text-meta block max-w-full break-words font-semibold leading-tight",
              id === viewerGamePlayerId && "underline underline-offset-2",
            )}
          >
            {name}
          </span>
        );
      })}
      {fixed ? (
        <span className="text-muted-foreground flex items-center gap-1 text-[11px] leading-none">
          <Link2Icon aria-hidden="true" className="size-3" />
          {m.tournamentAmericano.fixedPairs.fixed}
        </span>
      ) : null}
    </span>
  );
}

export function scoreLine(match: {
  slot1GamesWon: number | null;
  slot2GamesWon: number | null;
}) {
  return match.slot1GamesWon != null && match.slot2GamesWon != null
    ? `${match.slot1GamesWon}–${match.slot2GamesWon}`
    : null;
}

/** One court in a Round: the two pairs and what can happen to the score. */
export function AmericanoGameRow({
  match,
  names,
  viewerGamePlayerId,
  onEnter,
  onConfirm,
  swap,
  fixedPairs = [],
}: {
  match: AmericanoBoardMatch;
  names: AmericanoNames;
  viewerGamePlayerId: string | null;
  onEnter?: () => void;
  onConfirm?: () => void;
  swap?: { selected: ReadonlySet<string>; onPick: (id: string) => void };
  fixedPairs?: readonly AmericanoPair[];
}) {
  const m = useMessages().tournamentAmericano;
  const score = scoreLine(match);
  let trailing: React.ReactNode = null;
  if (!swap) {
    if (match.canConfirm && onConfirm) {
      trailing = (
        <Button type="button" size="sm" onClick={onConfirm}>
          {m.round.confirm}
        </Button>
      );
    } else if (
      match.canEnterScore &&
      onEnter &&
      match.state !== "confirmed" &&
      match.state !== "awaiting_confirmation"
    ) {
      trailing = (
        <Button type="button" size="sm" onClick={onEnter}>
          {m.round.enterScore}
        </Button>
      );
    } else if (score) {
      trailing = (
        <button
          type="button"
          disabled={!match.canEnterScore || !onEnter}
          onClick={onEnter}
          className="flex flex-col items-end disabled:cursor-default"
          aria-label={
            match.canEnterScore ? `${m.round.fixScore} ${score}` : undefined
          }
        >
          <span className="font-expanded text-[17px] tabular-nums leading-none">
            {score}
          </span>
          {match.state === "awaiting_confirmation" ? (
            <span className="text-muted-foreground text-[11px]">
              {m.round.toConfirm}
            </span>
          ) : null}
        </button>
      );
    } else if (match.state === "not_finished") {
      trailing = (
        <span className="text-muted-foreground text-meta">
          {m.round.notFinished}
        </span>
      );
    } else if (match.state === "on_court") {
      trailing = (
        <span className="text-muted-foreground text-meta">
          {m.round.onCourtNow}
        </span>
      );
    }
  }
  const mine = match.viewerSlot != null;
  return (
    <li
      className={cn(
        "flex min-h-14 flex-wrap items-center gap-x-2 gap-y-1.5 px-3 py-2.5 sm:gap-x-3 sm:px-4",
        mine && "bg-wash",
      )}
    >
      <span className="text-meta w-12 shrink-0 sm:w-14">{match.courtName}</span>
      <span className="flex min-w-[12.5rem] flex-1 items-center gap-2">
        <PairNames
          ids={match.slot1PlayerIds}
          names={names}
          viewerGamePlayerId={viewerGamePlayerId}
          selected={swap?.selected}
          onPick={swap?.onPick}
          fixed={isAmericanoFixedPair(fixedPairs, match.slot1PlayerIds)}
        />
        <span className="text-muted-foreground text-[11px]">{m.draw.vs}</span>
        <PairNames
          ids={match.slot2PlayerIds}
          names={names}
          viewerGamePlayerId={viewerGamePlayerId}
          align="end"
          selected={swap?.selected}
          onPick={swap?.onPick}
          fixed={isAmericanoFixedPair(fixedPairs, match.slot2PlayerIds)}
        />
      </span>
      {trailing ? (
        <span className="ms-auto flex shrink-0 justify-end">{trailing}</span>
      ) : null}
    </li>
  );
}

/** One table of players, ranked on games won. */
export function AmericanoTableCard({
  table,
  names,
  viewerGamePlayerId,
  final,
  seriesBadges = null,
  fixedPairs = [],
}: {
  table: readonly AmericanoTableRow[];
  names: AmericanoNames;
  viewerGamePlayerId: string | null;
  final: boolean;
  fixedPairs?: readonly AmericanoPair[];
  /** The Series winner's row and the note, when the Social is an Edition. */
  seriesBadges?: SeriesTableBadges | null;
}) {
  const messages = useMessages();
  const m = messages.tournamentAmericano.table;
  const pairCopy = messages.tournamentAmericano.fixedPairs;
  const anyPlayed = table.some((row) => row.played > 0);
  return (
    <div className="space-y-3">
      <div className={ROUND_CARD}>
        <table className="w-full table-fixed border-collapse">
          <thead>
            <tr className="text-muted-foreground border-rule border-b text-[11px]">
              <th
                scope="col"
                className="w-10 py-2.5 ps-4 text-start font-normal"
              >
                {m.place}
              </th>
              <th scope="col" className="py-2.5 text-start font-normal">
                {m.player}
              </th>
              <th scope="col" className="w-8 py-2.5 text-center font-normal">
                {m.played}
              </th>
              <th scope="col" className="w-10 py-2.5 text-center font-normal">
                {m.difference}
              </th>
              <th scope="col" className="w-11 py-2.5 pe-4 text-end font-normal">
                {m.gamesWon}
              </th>
            </tr>
          </thead>
          <tbody className="divide-rule divide-y">
            {table.map((row) => {
              const player = names.get(row.playerId);
              const isViewer = row.playerId === viewerGamePlayerId;
              const partner = americanoFixedPartner(fixedPairs, row.playerId);
              return (
                <tr key={row.playerId} className={cn(isViewer && "bg-wash")}>
                  <td className="text-muted-foreground text-meta py-2 ps-4 tabular-nums">
                    {final && row.place === 1 ? (
                      <span className="bg-ink text-paper text-eyebrow inline-flex size-6 items-center justify-center rounded-sm font-semibold">
                        1
                      </span>
                    ) : (
                      row.place
                    )}
                  </td>
                  <td className="py-2">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <InitialsMark
                        name={player?.name ?? ""}
                        isViewer={isViewer}
                        className="size-8"
                      />
                      <span className="min-w-0 flex-1">
                        <span
                          dir="auto"
                          className="text-meta block truncate font-semibold"
                        >
                          {player?.name}
                          {isViewer ? (
                            <span className="text-muted-foreground font-normal">
                              {" "}
                              {m.you}
                            </span>
                          ) : null}
                        </span>
                        {partner ? (
                          <span className="text-muted-foreground flex items-center gap-1 text-[11px] leading-tight">
                            <Link2Icon aria-hidden="true" className="size-3" />
                            <span dir="auto" className="truncate">
                              {partner === viewerGamePlayerId
                                ? pairCopy.withYou
                                : pairCopy.withPartner(
                                    shortPlayerName(
                                      names.get(partner)?.name ?? "",
                                    ),
                                  )}
                            </span>
                          </span>
                        ) : null}
                      </span>
                      {seriesBadges &&
                      player?.userId &&
                      seriesBadges.userIds.has(player.userId) ? (
                        <SeriesBadge
                          emblem={seriesBadges.emblem}
                          colour={seriesBadges.colour}
                          size="line"
                        />
                      ) : null}
                    </span>
                  </td>
                  <td className="text-meta py-2 text-center tabular-nums">
                    {row.played}
                  </td>
                  <td className="text-muted-foreground text-meta py-2 text-center tabular-nums">
                    {signedDifference(row.difference)}
                  </td>
                  <td className="font-expanded py-2 pe-4 text-end text-[17px] tabular-nums">
                    {row.gamesWon}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-muted-foreground text-meta leading-relaxed">
        {anyPlayed ? (final ? m.final : m.live) : m.empty}
      </p>
      {seriesBadges ? (
        <p className="text-muted-foreground text-meta leading-relaxed">
          {seriesBadges.note}
        </p>
      ) : null}
    </div>
  );
}

/** The viewer's Match in every Round: partner, opponents and the result. */
export function AmericanoYourRounds({
  matches,
  names,
  viewerGamePlayerId,
  finished,
  onEnter,
  fixedPairs = [],
}: {
  matches: readonly (AmericanoViewMatch & AmericanoBoardMatch)[];
  names: AmericanoNames;
  viewerGamePlayerId: string | null;
  fixedPairs?: readonly AmericanoPair[];
  finished: boolean;
  onEnter?: (match: AmericanoBoardMatch, roundNumber: number) => void;
}) {
  const m = useMessages();
  const a = m.tournamentAmericano.yourRounds;
  const played = viewerAmericanoMatches(matches, viewerGamePlayerId);
  if (played.length === 0) {
    return null;
  }
  const gamesFor = played.reduce(
    (sum, entry) => sum + (entry.outcome ? (entry.mine ?? 0) : 0),
    0,
  );
  const gamesAgainst = played.reduce(
    (sum, entry) => sum + (entry.outcome ? (entry.theirs ?? 0) : 0),
    0,
  );
  const fixedPartner = viewerGamePlayerId
    ? americanoFixedPartner(fixedPairs, viewerGamePlayerId)
    : null;
  const shortNames = (ids: readonly string[]) =>
    ids
      .map((id) => playerShortName(names, id, viewerGamePlayerId, m.common.you))
      .join(" & ");
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-expanded text-title tracking-[-0.03em]">
          {finished ? a.finishedTitle : a.title}
        </h2>
        <p className="text-muted-foreground text-meta">
          {finished
            ? a.finishedMeta(gamesFor, gamesAgainst)
            : fixedPartner
              ? a.metaFixed(
                  played.length,
                  shortPlayerName(names.get(fixedPartner)?.name ?? ""),
                )
              : a.meta(played.length)}
        </p>
      </div>
      <ol className={cn(ROUND_CARD, "divide-rule divide-y")}>
        {played.map((entry) => {
          const partner = entry.partnerId ? names.get(entry.partnerId) : null;
          const score =
            entry.mine != null && entry.theirs != null
              ? `${entry.mine}–${entry.theirs}`
              : null;
          const live =
            entry.match.state === "on_court" ||
            entry.match.state === "awaiting_confirmation";
          const line =
            entry.outcome === "won"
              ? a.won(entry.roundNumber)
              : entry.outcome === "drawn"
                ? a.drawn(entry.roundNumber)
                : entry.outcome === "lost"
                  ? a.lost(entry.roundNumber)
                  : live
                    ? a.onCourt(entry.roundNumber, entry.match.courtName ?? "")
                    : a.upcoming(entry.roundNumber);
          return (
            <li
              key={entry.match.matchId}
              className="flex min-h-16 items-center gap-3 px-4 py-3"
            >
              <ResultMark
                variant={americanoResultMark(entry.outcome)}
                className="size-4"
              />
              <InitialsMark name={partner?.name ?? ""} isViewer={false} />
              <div className="min-w-0 flex-1">
                <p dir="auto" className="text-meta truncate font-semibold">
                  {a.with(partner?.name ?? "")}
                </p>
                <p className="text-muted-foreground text-[12px] leading-snug">
                  {a.versus(shortNames(entry.opponentIds))}
                </p>
                <p className="text-muted-foreground text-[12px] leading-snug">
                  {line}
                </p>
              </div>
              {entry.match.canEnterScore &&
              live &&
              onEnter &&
              !entry.match.canConfirm &&
              entry.match.state === "on_court" ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onEnter(entry.match, entry.roundNumber)}
                >
                  {m.tournamentAmericano.round.enterScore}
                </Button>
              ) : score ? (
                <span className="font-expanded shrink-0 text-[17px] tabular-nums">
                  {score}
                </span>
              ) : entry.match.courtName ? (
                <span className="text-muted-foreground text-meta shrink-0">
                  {entry.match.courtName}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/**
 * 2c: Round 1 as it will be played, from a shuffled order. Tapping two
 * players swaps them in the order, which moves them in every Round, so the
 * no-repeat-partner rule holds whatever the Organizer swaps.
 */
export function AmericanoDrawSheet({
  open,
  onOpenChange,
  players,
  roundCount,
  roundCountPicked,
  onRoundCount,
  viewerGamePlayerId,
  courtCount,
  namedCourts,
  pending,
  error,
  onMake,
  fixedPairs = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  players: readonly AmericanoPlayer[];
  /** Kept together in every Round; their chips cannot be swapped. */
  fixedPairs?: readonly AmericanoPair[];
  /** The Rounds planned: the Organizer's pick, or the count worked out. */
  roundCount: number;
  roundCountPicked: boolean;
  /** Saves the Organizer's pick; rejects when it could not be saved. */
  onRoundCount: (roundCount: number) => Promise<unknown>;
  viewerGamePlayerId: string | null;
  /** The Social's Court count, and the Courts named for it in number order. */
  courtCount: number;
  namedCourts: readonly string[];
  pending: boolean;
  error: MutationError;
  onMake: (gamePlayerIds: string[]) => Promise<void>;
}) {
  const messages = useMessages();
  const m = messages.tournamentAmericano;
  const locale = useLocale();
  const ids = React.useMemo(
    () => players.map((player) => player.gamePlayerId),
    [players],
  );
  const [order, setOrder] = React.useState<string[]>(() => shuffledOrder(ids));
  const [picked, setPicked] = React.useState<string | null>(null);
  const [ownRounds, setOwnRounds] = React.useState<number | null>(null);
  const [roundSaves, setRoundSaves] = React.useState(0);
  React.useEffect(() => {
    if (open) {
      setOrder(shuffledOrder(ids));
      setPicked(null);
      setOwnRounds(null);
    }
  }, [open, ids]);

  const names: AmericanoNames = React.useMemo(
    () => new Map(players.map((player) => [player.gamePlayerId, player])),
    [players],
  );
  const enough = ids.length >= AMERICANO_PLAYER_MIN;
  const inFours = enough && ids.length % AMERICANO_PLAYERS_PER_COURT === 0;
  const planned = clampAmericanoRounds(ownRounds ?? roundCount, ids.length);
  const rotating = americanoRotatingPlayers(ids.length, fixedPairs.length);
  // A count nobody picked gives way to the fixed pairs (ADR-0116).
  const rounds =
    ownRounds == null && !roundCountPicked && fixedPairs.length > 0
      ? Math.max(AMERICANO_ROUND_MIN, Math.min(planned, rotating - 1))
      : planned;
  const roundMax = americanoRoundMax(ids.length);
  const pairsFit = americanoFixedPairsFit({
    players: ids.length,
    rounds,
    fixedPairs: fixedPairs.length,
  });
  const ready = inFours && pairsFit;
  const roundOne = ready
    ? americanoRoundOf(americanoRounds(order, rounds, fixedPairs), 1)
    : [];
  const courtNumbers = roundCourtNumbers(roundOne.length, courtCount);
  const errorMessage = globalFormErrorMessage(error);

  function changeRounds(next: number) {
    setOwnRounds(next);
    setRoundSaves((count) => count + 1);
    void onRoundCount(next)
      .catch(() => setOwnRounds(null))
      .finally(() => setRoundSaves((count) => count - 1));
  }

  function courtLabel(courtNumber: number | null) {
    return socialMatchCourtLabel(
      {
        courtName:
          courtNumber == null ? null : (namedCourts[courtNumber - 1] ?? null),
        courtNumber,
      },
      { namedCourtCount: namedCourts.length, numbersCourts: true },
      locale,
    );
  }

  function pick(id: string) {
    if (picked == null) {
      setPicked(id);
      return;
    }
    if (picked !== id) {
      setOrder((current) => swapInOrder(current, picked, id));
    }
    setPicked(null);
  }

  return (
    <Drawer open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DrawerContent className="px-[22px] pb-[max(22px,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-h-[85vh] w-full max-w-lg flex-col gap-4 overflow-y-auto pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <DrawerTitle className="text-h1">{m.draw.title}</DrawerTitle>
              <DrawerDescription className="text-meta mt-2 leading-relaxed">
                {m.draw.lead(
                  ids.length,
                  rounds,
                  americanoMatchCount(ids.length, rounds),
                  pairsFit ? fixedPairs.length : 0,
                )}
              </DrawerDescription>
            </div>
            <CloseButton
              variant="boxed"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            />
          </div>

          {inFours ? (
            <StepperField
              id="americano-round-count"
              label={m.draw.rounds}
              value={rounds}
              unit={m.draw.roundsUnit(rounds)}
              min={AMERICANO_ROUND_MIN}
              max={roundMax}
              step={1}
              onChange={changeRounds}
              decreaseLabel={m.draw.fewerRounds}
              increaseLabel={m.draw.moreRounds}
              description={
                <p className="text-muted-foreground text-meta leading-relaxed">
                  {m.draw.roundsHelp(rounds, roundMax)}
                </p>
              }
            />
          ) : null}

          <div className="flex items-baseline justify-between gap-3">
            <p className="font-expanded text-title tracking-[-0.03em]">
              {m.draw.round(1)}{" "}
              <span className="text-muted-foreground text-meta font-sans tracking-normal">
                {m.draw.of(rounds)}
              </span>
            </p>
            {ready ? (
              <p className="text-muted-foreground text-meta">
                {m.hero.courtsLine(Math.min(courtCount, roundOne.length))}
              </p>
            ) : null}
          </div>

          {ready ? (
            <ol className="flex flex-col gap-2">
              {roundOne.map((pairing) => (
                <li
                  key={pairing.position}
                  className={cn(ROUND_CARD, "flex items-center gap-3 p-3")}
                >
                  <span className="text-meta w-14 shrink-0 break-words leading-tight">
                    {courtLabel(courtNumbers[pairing.position - 1] ?? null)}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    {[pairing.slot1, pairing.slot2].map((pair, index) => (
                      <React.Fragment key={index}>
                        {index === 1 ? (
                          <span className="text-muted-foreground text-center text-[11px]">
                            {m.draw.vs}
                          </span>
                        ) : null}
                        <div className="grid grid-cols-2 gap-1.5">
                          {pair.map((id) => {
                            const player = names.get(id);
                            const pairNumber = americanoFixedPairNumber(
                              fixedPairs,
                              id,
                            );
                            return (
                              <AmericanoPlayerChip
                                key={id}
                                name={player?.name ?? ""}
                                isViewer={id === viewerGamePlayerId}
                                selected={picked === id}
                                pair={pairNumber ?? undefined}
                                label={
                                  picked === id
                                    ? m.draw.selected(player?.name ?? "")
                                    : player?.name
                                }
                                onClick={
                                  pending || pairNumber != null
                                    ? undefined
                                    : () => pick(id)
                                }
                              />
                            );
                          })}
                        </div>
                      </React.Fragment>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p role="alert" className="text-destructive text-meta">
              {!enough
                ? m.draw.belowMinimum(AMERICANO_PLAYER_MIN)
                : !inFours
                  ? m.draw.notInFours(ids.length)
                  : m.errors.fixedPairsTooMany(
                      americanoRotatingPlayers(ids.length, fixedPairs.length),
                      rounds,
                    )}
            </p>
          )}

          {errorMessage ? <FormErrorSummary message={errorMessage} /> : null}

          <Button
            type="button"
            size="lg"
            className="w-full font-semibold"
            disabled={pending || !ready || roundSaves > 0}
            aria-busy={pending}
            onClick={() => {
              void onMake(order).then(
                () => onOpenChange(false),
                () => undefined,
              );
            }}
          >
            {pending ? m.draw.making : m.draw.make(rounds)}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={pending || !ready}
            onClick={() => {
              setOrder(shuffledOrder(ids));
              setPicked(null);
            }}
          >
            <ShuffleIcon aria-hidden="true" />
            {m.draw.shuffle}
          </Button>
          <p className="text-muted-foreground text-meta text-center leading-relaxed">
            {m.draw.foot}
          </p>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
