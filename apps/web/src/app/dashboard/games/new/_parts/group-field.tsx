"use client";

import { Check, Search, Users } from "lucide-react";
import * as React from "react";

import { LockedRow } from "~/app/dashboard/games/new/_parts/locked-row";
import { SectionHeading } from "~/app/dashboard/games/new/_parts/section-heading";
import { useLocale, useMessages } from "~/components/locale-provider";
import { ChoiceChip } from "~/components/temba/choice-chip";
import { FieldError } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import { SelectCard } from "~/components/ui/select-card";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet";
import {
  publicGameSportOptions,
  visibleCreateGroups,
  VISIBLE_GROUP_CHIP_COUNT,
  type CreateGroupOption,
} from "@repo/domain/create-game-flow";
import { createGroupMeta } from "@repo/domain/game-audience";
import type { Sport } from "@repo/domain/sport";
import type { Messages } from "@repo/i18n/messages";

export type CreateGroup = CreateGroupOption;

function groupOptionLabel(group: CreateGroup, m: Messages) {
  const name = group.name ?? m.group.untitled;
  if (!group.venueName) {
    return name;
  }
  return `${name} · ${group.venueName}`;
}

/** A Public Game has no Group to take its sport from, so the creator picks it. */
export function PublicGameSportField({
  sport,
  onSport,
}: {
  sport: Sport;
  onSport: (sport: Sport) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  return (
    <section className="flex flex-col gap-3">
      <SectionHeading
        id="game-public-sport-label"
        title={m.rating.publicGame.sport}
        meta={m.common.required}
      />
      <RovingRadioGroup
        id="game-public-sport"
        aria-labelledby="game-public-sport-label"
        className="flex flex-wrap gap-2"
      >
        {publicGameSportOptions(sport, locale).map((option) => (
          <ChoiceChip
            key={option.sport}
            role="radio"
            selected={option.selected}
            onClick={() => {
              onSport(option.sport);
            }}
          >
            {option.selected ? (
              <Check aria-hidden="true" className="size-3.5" />
            ) : null}
            {option.label}
          </ChoiceChip>
        ))}
      </RovingRadioGroup>
    </section>
  );
}

function GroupChips({
  groups,
  selectedGroupId,
  onSelect,
}: {
  groups: readonly CreateGroup[];
  selectedGroupId: string;
  onSelect: (groupId: string) => void;
}) {
  const m = useMessages();
  return (
    <RovingRadioGroup
      aria-labelledby="game-group-label"
      className="flex flex-wrap gap-2"
    >
      {groups.map((group) => {
        const selected = group.id === selectedGroupId;
        return (
          <ChoiceChip
            key={group.id}
            role="radio"
            selected={selected}
            onClick={() => {
              onSelect(group.id);
            }}
          >
            {selected ? (
              <Check aria-hidden="true" className="size-3.5" />
            ) : null}
            {groupOptionLabel(group, m)}
          </ChoiceChip>
        );
      })}
    </RovingRadioGroup>
  );
}

/** Every Group the creator may pick, each with how many members it has. */
function GroupRows({
  groups,
  selectedGroupId,
  onSelect,
}: {
  groups: readonly CreateGroup[];
  selectedGroupId: string;
  onSelect: (groupId: string) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  return (
    <RovingRadioGroup
      aria-label={m.invite.kind.group}
      className="border-rule rounded-card overflow-hidden border"
    >
      {groups.map((group) => (
        <SelectCard
          key={group.id}
          role="radio"
          layout="row"
          selected={group.id === selectedGroupId}
          title={group.name ?? m.group.untitled}
          description={createGroupMeta(group, locale)}
          trailing="check"
          onClick={() => {
            onSelect(group.id);
          }}
        />
      ))}
    </RovingRadioGroup>
  );
}

/** The Group a Game was started from: named, and not to be changed (ADR-0122). */
function FromGroupRow({ group }: { group: CreateGroup }) {
  const m = useMessages();
  const locale = useLocale();
  const name = group.name ?? m.group.untitled;
  const meta = createGroupMeta(group, locale);
  return (
    <LockedRow
      id="game-group"
      icon={Users}
      title={name}
      meta={meta}
      label={m.publicGames.group.lockedA11y(name, meta)}
    />
  );
}

export function GroupField({
  groups,
  selectedGroupId,
  groupError,
  fromGroup = false,
  onGroupId,
  children,
}: {
  groups: readonly CreateGroup[];
  selectedGroupId: string;
  groupError?: string;
  /** The flow was started inside this Group, so it is shown and not picked. */
  fromGroup?: boolean;
  onGroupId: (groupId: string) => void;
  /** Sits under the Group, such as Show it in Public too. */
  children?: React.ReactNode;
}) {
  const m = useMessages();
  const c = m.webDashboard.createGame;
  const [groupsOpen, setGroupsOpen] = React.useState(false);
  const [groupQuery, setGroupQuery] = React.useState("");
  const selectedGroup = groups.find((group) => group.id === selectedGroupId);

  if (fromGroup && selectedGroup) {
    return (
      <section className="flex flex-col gap-3">
        <SectionHeading
          id="game-group-label"
          title={m.invite.kind.group}
          meta={m.publicGames.group.fromGroup}
        />
        <FromGroupRow group={selectedGroup} />
        {children}
        <FieldError id="game-group-error">{groupError}</FieldError>
      </section>
    );
  }

  const visibleGroups = visibleCreateGroups(groups, selectedGroupId);
  const filteredGroups = groups.filter((group) =>
    groupOptionLabel(group, m)
      .toLowerCase()
      .includes(groupQuery.trim().toLowerCase()),
  );

  return (
    <section className="flex flex-col gap-3">
      <SectionHeading
        id="game-group-label"
        title={m.invite.kind.group}
        meta={m.common.required}
      />
      <div
        id="game-group"
        tabIndex={-1}
        aria-invalid={groupError ? true : undefined}
        aria-describedby={groupError ? "game-group-error" : undefined}
        className="outline-none"
      >
        <GroupChips
          groups={visibleGroups}
          selectedGroupId={selectedGroupId}
          onSelect={onGroupId}
        />
      </div>
      {groups.length > VISIBLE_GROUP_CHIP_COUNT ? (
        <ChoiceChip
          dashed
          onClick={() => {
            setGroupQuery("");
            setGroupsOpen(true);
          }}
        >
          <Search aria-hidden="true" className="size-3.5" />
          {c.allGroups(groups.length)}
        </ChoiceChip>
      ) : null}
      {children}
      <FieldError id="game-group-error">{groupError}</FieldError>
      <Sheet open={groupsOpen} onOpenChange={setGroupsOpen}>
        <SheetContent side="bottom" className="max-h-[85svh] overflow-hidden">
          <SheetHeader>
            <SheetTitle>{c.allGroups(groups.length)}</SheetTitle>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-4">
            <Input
              value={groupQuery}
              onChange={(event) => {
                setGroupQuery(event.target.value);
              }}
              placeholder={c.searchGroups}
              aria-label={c.searchGroups}
            />
            {filteredGroups.length === 0 ? (
              <p className="text-muted-foreground text-body">
                {c.noGroupsMatch}
              </p>
            ) : (
              <GroupRows
                groups={filteredGroups}
                selectedGroupId={selectedGroupId}
                onSelect={(groupId) => {
                  onGroupId(groupId);
                  setGroupsOpen(false);
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}
