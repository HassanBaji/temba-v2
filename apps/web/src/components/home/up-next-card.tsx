"use client";

import {
  Activity,
  CalendarCheck,
  Clock,
  CreditCard,
  ListOrdered,
  MapPin,
  Navigation,
  PenLine,
  Plus,
  Shirt,
  Shuffle,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Fragment } from "react";

import { useLocale, useMessages } from "~/components/locale-provider";
import { Hatch } from "~/components/ui/hatch";
import { Surface } from "~/components/ui/surface";
import { bibColors } from "@repo/design-tokens";
import {
  gameCardView,
  type CardAction,
  type CardActionIcon,
  type CardPerson,
  type CardSeat,
  type CardStepIcon,
  type CardTarget,
  type CardWho,
  type UpNextCardView as CardViewModel,
} from "@repo/domain/home-up-next-card";
import { pitchHalf, type PitchPoint } from "@repo/domain/home-who-diagram";
import { initials } from "@repo/domain/initials";
import { useNow } from "~/hooks/use-now";
import { cn } from "~/lib/utils";

import { directionsHref, gameHref } from "./home-model";
import type { UpNextItem } from "./up-next-model";

const FOCUS_RING =
  "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]";

const PITCH_CHIP_PX = 26;
/** The pitch's height per row of chips in its fullest column. */
const PITCH_ROW_PX = 50;
const PITCH_MIN_ROWS = 3;

const STEP_ICONS: Record<CardStepIcon, LucideIcon> = {
  invite: UserPlus,
  shirt: Shirt,
  teams: Users,
  clock: Clock,
  live: Activity,
  score: PenLine,
  rounds: ListOrdered,
  pay: CreditCard,
  court: CalendarCheck,
};

const ACTION_ICONS: Record<CardActionIcon, LucideIcon> = {
  invite: UserPlus,
  directions: Navigation,
  teams: Shuffle,
  score: PenLine,
};

function Rule() {
  return <hr aria-hidden="true" className="border-dimrule my-3.5 border-t" />;
}

function PersonChip({
  person,
  onPitch = false,
}: {
  person: CardPerson;
  onPitch?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "text-eyebrow flex shrink-0 items-center justify-center rounded-sm font-semibold",
        onPitch ? "size-[26px]" : "size-7",
        person.isViewer
          ? "bg-ink text-paper"
          : "border-dimrule bg-raised text-on-focus border",
      )}
    >
      {initials(person.name)}
    </span>
  );
}

function OpenChip({ onPitch = false }: { onPitch?: boolean }) {
  if (onPitch) {
    return (
      <Hatch tone="ink" radius="sm" className="block size-[26px] shrink-0" />
    );
  }
  return (
    <span className="relative flex size-7 shrink-0 items-center justify-center">
      <Hatch tone="ink" radius="sm" className="absolute inset-0" />
      <Plus aria-hidden="true" className="text-dim relative size-3.5" />
    </span>
  );
}

function SeatRow({ seat }: { seat: CardSeat }) {
  const m = useMessages();
  const name = seat.filled
    ? seat.isViewer
      ? m.common.you
      : seat.name
    : m.home.upNextCard.open;
  return (
    <li className="flex min-w-0 items-center gap-2 p-3">
      {seat.filled ? <PersonChip person={seat} /> : <OpenChip />}
      <span className="min-w-0">
        <span
          className={cn(
            "text-meta block truncate",
            seat.filled ? "font-semibold" : "text-dim",
          )}
        >
          {name}
        </span>
        <span className="text-eyebrow text-dim block truncate">
          {seat.sideLabel}
        </span>
      </span>
    </li>
  );
}

function WhoHeader({
  header,
  scope,
}: {
  header: string;
  scope: string | null;
}) {
  return (
    <div className="mb-2.5 flex items-baseline justify-between gap-3">
      <p className="text-meta truncate font-semibold">{header}</p>
      {scope ? (
        <p className="text-meta text-dim min-w-0 truncate">{scope}</p>
      ) : null}
    </div>
  );
}

function BibSwatch({ bib }: { bib: string }) {
  const fill =
    bib in bibColors ? bibColors[bib as keyof typeof bibColors].fill : null;
  return (
    <span
      aria-hidden="true"
      className="border-input bg-raised size-3 shrink-0 rounded-[3px] border"
      style={fill ? { backgroundColor: fill } : undefined}
    />
  );
}

/** The padel court: a side either side of the net, its two seats stacked. */
function Court({ sides }: { sides: readonly CardSeat[][] }) {
  return (
    <div className="border-dimrule flex overflow-hidden rounded-md border">
      {sides.map((seats, side) => (
        <Fragment key={side}>
          {side === 0 ? null : (
            <span aria-hidden="true" className="bg-ink w-0.5 shrink-0" />
          )}
          <ul className="divide-dimrule min-w-0 flex-1 divide-y">
            {seats.map((seat) => (
              <SeatRow key={seat.key} seat={seat} />
            ))}
          </ul>
        </Fragment>
      ))}
    </div>
  );
}

/** The pitch's markings: the halfway line, the centre circle and a goal box at each end. */
function PitchLines() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0">
      <span className="bg-dimrule absolute inset-y-0 start-1/2 w-px" />
      <span className="border-dimrule absolute start-1/2 top-1/2 -ms-[17px] -mt-[17px] size-[34px] rounded-full border" />
      <span className="border-dimrule absolute inset-y-1/4 start-0 w-6 border-y border-e" />
      <span className="border-dimrule absolute inset-y-1/4 end-0 w-6 border-y border-s" />
    </span>
  );
}

/**
 * A seat's place in its team's half: the first team counts from the start
 * edge and the second from the end edge, so the halves mirror, in RTL too.
 */
function seatPosition(
  point: PitchPoint,
  atStart: boolean,
): React.CSSProperties {
  const across = `${point.x * 100}%`;
  const offset = -PITCH_CHIP_PX / 2;
  return {
    top: `${point.y * 100}%`,
    marginTop: offset,
    ...(atStart
      ? { insetInlineStart: across, marginInlineStart: offset }
      : { insetInlineEnd: across, marginInlineEnd: offset }),
  };
}

type CardTeam = Extract<CardWho, { kind: "teams" }>["teams"][number];

/**
 * The football pitch once teams are made: a half a team, the first at the
 * start side, a chip per player and a hatched one per seat still open. Home
 * does not know who plays where, so the chips are spread evenly.
 */
function Pitch({
  teams,
  sideSize,
}: {
  teams: readonly CardTeam[];
  sideSize: number | null;
}) {
  const m = useMessages();
  const halves = teams.map((team, index) => ({
    team,
    atStart: index === 0,
    half: pitchHalf(team.members, sideSize),
  }));
  const rows = Math.max(PITCH_MIN_ROWS, ...halves.map(({ half }) => half.rows));
  return (
    <div className="flex flex-col gap-2.5">
      <div
        className="border-dimrule relative flex overflow-hidden rounded-md border"
        style={{ height: rows * PITCH_ROW_PX }}
      >
        <PitchLines />
        {halves.map(({ team, atStart, half }) => (
          <ul
            key={team.key}
            aria-label={m.home.upNextCard.teamSpoken(
              team.label,
              team.members.map((member) =>
                member.isViewer ? m.common.you : member.name,
              ),
            )}
            className="relative min-w-0 flex-1"
          >
            {half.seats.map((seat) => (
              <li
                key={seat.kind === "member" ? seat.member.key : seat.key}
                className="absolute"
                style={seatPosition(seat, atStart)}
              >
                {seat.kind === "member" ? (
                  <PersonChip person={seat.member} onPitch />
                ) : (
                  <OpenChip onPitch />
                )}
              </li>
            ))}
          </ul>
        ))}
      </div>
      <div className="flex justify-between gap-3">
        {halves.map(({ team, atStart, half }) => (
          <p
            key={team.key}
            className={cn(
              "text-meta flex min-w-0 items-center gap-1.5",
              !atStart && "flex-row-reverse",
            )}
          >
            <BibSwatch bib={team.bib} />
            <span className="truncate font-semibold">{team.label}</span>
            <span className="text-dim shrink-0">
              {half.size == null
                ? m.sportContext.home.teamPlayers(half.filled)
                : m.sportContext.home.teamFilled(half.filled, half.size)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

function Who({ who, sideSize }: { who: CardWho; sideSize: number | null }) {
  if (who.kind === "line") {
    return <WhoHeader header={who.header} scope={who.scope} />;
  }

  if (who.kind === "sides") {
    return (
      <div>
        <WhoHeader header={who.header} scope={who.scope} />
        <Court sides={who.sides} />
      </div>
    );
  }

  if (who.kind === "pool") {
    return (
      <div className="flex flex-col gap-3">
        <div>
          <WhoHeader header={who.header} scope={who.scope} />
          <div aria-hidden="true" className="flex h-2 gap-[3px]">
            {who.bar.map((seat, index) =>
              seat === "taken" ? (
                <span key={index} className="bg-ink flex-1 rounded-[2px]" />
              ) : (
                <Hatch
                  key={index}
                  tone="ink"
                  className="flex-1 rounded-[2px]"
                />
              ),
            )}
          </div>
        </div>
        {who.positions.length > 0 ? (
          <p className="text-eyebrow text-dim flex flex-wrap gap-x-3 gap-y-1">
            {who.positions.map((count) => (
              <span key={count.label}>
                <span className="text-on-focus font-semibold">
                  {count.value}
                </span>{" "}
                {count.label}
              </span>
            ))}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <WhoHeader header={who.header} scope={who.scope} />
      <Pitch teams={who.teams} sideSize={sideSize} />
    </div>
  );
}

function actionHref(target: CardTarget, item: UpNextItem): string {
  if (target.kind === "directions") {
    return item.game.venue
      ? directionsHref(item.game.venue)
      : gameHref({ kind: "game", gameId: item.game.id });
  }
  return gameHref(target);
}

function ActionLink({
  action,
  href,
  primary,
}: {
  action: CardAction;
  href: string;
  primary: boolean;
}) {
  const Icon = action.icon ? ACTION_ICONS[action.icon] : null;
  const external = action.target.kind === "directions";
  return (
    <Link
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className={cn(
        "flex h-12 min-w-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 font-semibold transition-opacity hover:opacity-85",
        FOCUS_RING,
        primary
          ? "bg-ink text-paper flex-1"
          : "border-dimrule bg-raised text-on-focus min-w-24 border",
      )}
    >
      {Icon ? <Icon aria-hidden="true" className="size-4" /> : null}
      {action.label}
    </Link>
  );
}

/** The Up next card: the lifted focus surface, with one solid button. */
export function UpNextCardView({
  view,
  sideSize,
  hrefFor,
}: {
  view: CardViewModel;
  /** How many play a side on a football Game, for the pitch's open seats. */
  sideSize: number | null;
  hrefFor: (target: CardTarget) => string;
}) {
  const StepIcon = STEP_ICONS[view.step.icon];

  return (
    <Surface as="article" tone="ink" radius="surface" className="p-[18px]">
      <Link
        href={hrefFor(view.open)}
        aria-label={view.spoken}
        className={cn("-m-1 block rounded-lg p-1", FOCUS_RING)}
      >
        <div className="flex items-center gap-1.5">
          <p className="text-meta min-w-0 flex-1 truncate font-semibold">
            {view.title ?? view.sportName}
          </p>
          {view.countdown ? (
            <p className="text-meta shrink-0 font-semibold">{view.countdown}</p>
          ) : null}
        </div>
        <p className="text-meta text-dim mt-3">{view.dateLine}</p>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="font-expanded text-[52px] tabular-nums leading-none">
            {view.kickoff.time}
          </span>
          {view.kickoff.meridiem ? (
            <span className="font-expanded text-title leading-none">
              {view.kickoff.meridiem}
            </span>
          ) : null}
          {view.until ? (
            <span className="text-meta text-dim">{view.until}</span>
          ) : null}
        </p>
        {view.place ? (
          <p className="mt-1.5 flex min-w-0 items-center gap-1.5">
            <MapPin
              aria-hidden="true"
              className="text-dim size-[15px] shrink-0"
            />
            <span dir="auto" className="min-w-0 truncate">
              {view.place}
            </span>
          </p>
        ) : null}
        {view.who ? (
          <>
            <Rule />
            <Who who={view.who} sideSize={sideSize} />
          </>
        ) : null}
        <Rule />
        <div className="flex gap-3">
          <span className="border-dimrule bg-raised flex size-8 shrink-0 items-center justify-center rounded-sm border">
            <StepIcon aria-hidden="true" className="size-4" />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-semibold">{view.step.title}</span>
            <span className="text-meta text-dim">{view.step.body}</span>
          </span>
        </div>
      </Link>
      <div className="mt-4 flex gap-2">
        {view.secondary ? (
          <ActionLink
            action={view.secondary}
            href={hrefFor(view.secondary.target)}
            primary={false}
          />
        ) : null}
        <ActionLink
          action={view.primary}
          href={hrefFor(view.primary.target)}
          primary
        />
      </div>
      {view.footnote ? (
        <p className="text-eyebrow text-dim border-dimrule -mx-[18px] -mb-[18px] mt-3.5 flex gap-2 border-t px-[18px] pb-[13px] pt-[11px] leading-[1.45]">
          <Clock aria-hidden="true" className="mt-0.5 size-[13px] shrink-0" />
          {view.footnote}
        </p>
      ) : null}
    </Surface>
  );
}

export function UpNextCard({ item }: { item: UpNextItem }) {
  const locale = useLocale();
  const now = useNow();
  return (
    <UpNextCardView
      view={gameCardView(item, now, locale)}
      sideSize={item.game.football?.sideSize ?? null}
      hrefFor={(target) => actionHref(target, item)}
    />
  );
}
