"use client";

import { Check, Globe, Users, type LucideIcon } from "lucide-react";

import { ReviewRow } from "~/app/dashboard/games/new/_parts/review-row";
import { SectionHeading } from "~/app/dashboard/games/new/_parts/section-heading";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ChoiceChip } from "~/components/temba/choice-chip";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import { Switch } from "~/components/ui/switch";
import { cn } from "~/lib/utils";
import {
  gameAudienceFacts,
  type GameAudience,
} from "@repo/domain/game-audience";

function AudienceCard({
  icon: Icon,
  title,
  note,
  selected,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  note: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      data-selected={selected}
      className={cn(
        "focus-visible:ring-ring/50 rounded-card flex min-h-11 min-w-0 flex-col gap-3 border p-3.5 text-start outline-none transition-colors focus-visible:ring-[3px]",
        selected
          ? "border-ink bg-control text-on-control"
          : "border-rule bg-paper text-ink hover:bg-wash",
      )}
      onClick={onClick}
    >
      <span className="flex min-h-[18px] w-full items-center justify-between">
        <Icon aria-hidden="true" className="size-[18px]" />
        {selected ? <Check aria-hidden="true" className="size-[18px]" /> : null}
      </span>
      <span className="min-w-0">
        <span className="text-lead block font-semibold">{title}</span>
        <span
          className={cn(
            "text-eyebrow mt-0.5 block",
            selected ? "text-on-control-muted" : "text-muted-foreground",
          )}
        >
          {note}
        </span>
      </span>
    </button>
  );
}

/** What the audience picked means: who can join, where the Game is shown and what it counts toward. */
export function AudienceFacts({
  audience,
  partnerVenue,
}: {
  audience: GameAudience;
  /** Known once a Public Game's Venue is picked. */
  partnerVenue?: boolean | null;
}) {
  const locale = useLocale();
  const copy = useMessages().publicGames.facts;
  return (
    <div
      role="group"
      aria-label={copy.label}
      data-slot="audience-facts"
      className="border-rule rounded-card overflow-hidden border"
    >
      {gameAudienceFacts(audience, locale, { partnerVenue }).map((fact) => (
        <ReviewRow key={fact.label} label={fact.label} value={fact.value} />
      ))}
    </div>
  );
}

/** Step 2's first choice, offered to an Operator: a Game for a Group, or a Public Game with none. */
export function AudienceField({
  audience,
  partnerVenue,
  onGroup,
  onPublic,
}: {
  audience: GameAudience;
  partnerVenue?: boolean | null;
  onGroup: () => void;
  onPublic: () => void;
}) {
  const m = useMessages();
  const copy = m.publicGames.who;
  const publicGame = audience === "public";
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading
        id="game-audience-label"
        title={copy.title}
        meta={m.common.required}
      />
      <RovingRadioGroup
        id="game-audience"
        aria-labelledby="game-audience-label"
        className="grid grid-cols-2 gap-2"
      >
        <AudienceCard
          icon={Users}
          title={copy.withGroup}
          note={copy.withGroupNote}
          selected={!publicGame}
          onClick={onGroup}
        />
        <AudienceCard
          icon={Globe}
          title={copy.noGroup}
          note={copy.noGroupNote}
          selected={publicGame}
          onClick={onPublic}
        />
      </RovingRadioGroup>
      <AudienceFacts audience={audience} partnerVenue={partnerVenue} />
    </section>
  );
}

/**
 * A Verified Group's Game may be shown in Public too. Switched on, it asks
 * how a new player gets in: the Organizers approve them first, or they join
 * the Group straight away.
 */
export function ShowInPublicCard({
  shown,
  newPlayersAsk,
  onShown,
  onNewPlayersAsk,
}: {
  shown: boolean;
  newPlayersAsk: boolean;
  onShown: (shown: boolean) => void;
  onNewPlayersAsk: (asks: boolean) => void;
}) {
  const copy = useMessages().publicGames;
  return (
    <div
      data-slot="show-in-public"
      className="border-rule bg-paper rounded-card overflow-hidden border"
    >
      <div className="flex items-center gap-3 px-[18px] py-3.5">
        <span className="min-w-0 flex-1">
          <span
            id="game-show-in-public-title"
            className="text-body block font-semibold"
          >
            {copy.show.title}
          </span>
          <span
            id="game-show-in-public-note"
            className="text-eyebrow text-muted-foreground block"
          >
            {copy.show.note}
          </span>
        </span>
        <Switch
          id="game-show-in-public"
          checked={shown}
          onCheckedChange={onShown}
          aria-labelledby="game-show-in-public-title"
          aria-describedby="game-show-in-public-note"
        />
      </div>
      {shown ? (
        <div className="border-rule flex flex-col gap-2.5 border-t px-[18px] py-3.5">
          <p
            id="game-new-players-label"
            className="text-eyebrow text-muted-foreground"
          >
            {copy.newPlayers.title}
          </p>
          <RovingRadioGroup
            id="game-new-players"
            aria-labelledby="game-new-players-label"
            className="flex flex-wrap gap-1.5"
          >
            {[true, false].map((asks) => {
              const selected = newPlayersAsk === asks;
              return (
                <ChoiceChip
                  key={String(asks)}
                  role="radio"
                  selected={selected}
                  onClick={() => {
                    onNewPlayersAsk(asks);
                  }}
                >
                  {selected ? (
                    <Check aria-hidden="true" className="size-3.5" />
                  ) : null}
                  {asks ? copy.newPlayers.ask : copy.newPlayers.open}
                </ChoiceChip>
              );
            })}
          </RovingRadioGroup>
        </div>
      ) : null}
    </div>
  );
}
