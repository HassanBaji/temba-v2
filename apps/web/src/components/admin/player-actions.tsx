"use client";

import { useState } from "react";

import { OVR_MAX, OVR_MIN } from "@repo/domain/football-ovr";
import {
  LEVEL_OVERRIDE_REASONS,
  levelOverrideReasonLabel,
  type LevelOverrideReason,
} from "@repo/domain/level-slider";
import { LEVEL_TENTHS_MAX, LEVEL_TENTHS_MIN } from "@repo/domain/level-range";
import type { Sport } from "@repo/domain/sport";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { SPORT_NAMES } from "~/lib/admin/labels";
import { OWN_ERROR_UI } from "~/trpc/query-client";
import { api, type RouterOutputs } from "~/trpc/react";

import { ActionDialog } from "./action-dialog";
import { useCanAct } from "./admin-context";
import { FilterSelect } from "./filters";
import { useActionOptions } from "./use-admin-action";

type Player = RouterOutputs["admin"]["player"];

export function SuspendAction({ player }: { player: Player }) {
  const options = useActionOptions();
  const suspend = api.admin.setSuspended.useMutation(
    options(`${player.name} is suspended`),
  );
  const restore = api.admin.setSuspended.useMutation(
    options(`${player.name} is restored`),
  );
  if (!useCanAct()) {
    return null;
  }
  if (player.status === "active") {
    return (
      <ActionDialog
        trigger={{ label: "Suspend" }}
        title={`Suspend ${player.name}?`}
        description="They can sign in but see only that the account is suspended, on the web and on their phone. Their seats, Groups and history stay."
        confirmLabel="Suspend player"
        onConfirm={(reason) =>
          suspend.mutateAsync({ id: player.id, suspended: true, reason })
        }
      />
    );
  }
  if (player.status === "suspended") {
    return (
      <ActionDialog
        trigger={{ label: "Restore" }}
        title={`Restore ${player.name}?`}
        description="They can use Temba again straight away."
        confirmLabel="Restore player"
        onConfirm={(reason) =>
          restore.mutateAsync({ id: player.id, suspended: false, reason })
        }
      />
    );
  }
  return null;
}

const OVERRIDE_REASONS = Object.fromEntries(
  LEVEL_OVERRIDE_REASONS.map((reason) => [
    reason,
    levelOverrideReasonLabel(reason, "en"),
  ]),
) as Record<LevelOverrideReason, string>;

const SCALES: Record<Sport, { min: number; max: number; step: number }> = {
  football: { min: OVR_MIN, max: OVR_MAX, step: 1 },
  padel: { min: LEVEL_TENTHS_MIN / 10, max: LEVEL_TENTHS_MAX / 10, step: 0.1 },
};

/** Reads the typed rating, or null when it is not a step on the sport's scale. */
export function readRating(sport: Sport, text: string): number | null {
  const pattern = sport === "football" ? /^\d{2}$/ : /^\d(?:\.\d)?$/;
  const { min, max } = SCALES[sport];
  const value = pattern.test(text.trim()) ? Number(text) : Number.NaN;
  return value >= min && value <= max ? value : null;
}

export function SetRatingAction({
  player,
  sport,
}: {
  player: Player;
  sport: Sport;
}) {
  const options = useActionOptions();
  const [text, setText] = useState("");
  const [overrideReason, setOverrideReason] = useState<LevelOverrideReason>(
    "correcting_a_mistake",
  );
  const setRating = api.admin.setRating.useMutation(
    options(`${player.name} has a new ${SPORT_NAMES[sport]} rating`),
  );
  const canAct = useCanAct();
  if (
    !canAct ||
    (player.status !== "active" && player.status !== "suspended")
  ) {
    return null;
  }
  const { min, max, step } = SCALES[sport];
  const value = readRating(sport, text);
  const name = sport === "football" ? "Football OVR" : "Padel Level";
  const current = player.ratings[sport]?.text;
  return (
    <ActionDialog
      trigger={{ label: current ? "Change" : "Set" }}
      title={`Set ${player.name}'s ${name}`}
      description={`${current ? `It is ${current} now. ` : ""}This moves the ${SPORT_NAMES[sport]} rating alone. The player is told the new number, never who set it or why.`}
      confirmLabel="Set rating"
      ready={value !== null}
      onOpen={() => setText("")}
      onConfirm={(reason) => {
        const shared = { id: player.id, overrideReason, reason };
        return setRating.mutateAsync(
          sport === "football"
            ? { ...shared, sport, ovr: value! }
            : { ...shared, sport, levelTenths: Math.round(value! * 10) },
        );
      }}
    >
      <div className="grid grid-cols-2 gap-4">
        <label className="text-meta font-semibold">
          New {name}
          <Input
            type="number"
            inputMode="decimal"
            min={min}
            max={max}
            step={step}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="mt-1.5 font-normal shadow-none"
            aria-invalid={text !== "" && value === null}
          />
          <span className="text-eyebrow text-muted-foreground mt-1 block font-normal">
            {sport === "football" ? `${min} to ${max}` : "0.0 to 7.0"}
          </span>
        </label>
        <div className="text-meta font-semibold">
          Kind of change
          <FilterSelect
            label="Kind of change"
            value={overrideReason}
            options={OVERRIDE_REASONS}
            onChange={(next) => next && setOverrideReason(next)}
            className="mt-1.5 w-full font-normal data-[size=default]:h-11"
          />
        </div>
      </div>
    </ActionDialog>
  );
}

/** The masked number, and for a system admin a way to read it, which is logged. */
export function PhoneNumber({ player }: { player: Player }) {
  const canAct = useCanAct();
  const utils = api.useUtils();
  const reveal = api.admin.revealPhone.useMutation({
    meta: OWN_ERROR_UI,
    onSuccess: () => utils.admin.auditLog.invalidate(),
  });
  if (!player.phoneMasked) {
    return "–";
  }
  if (reveal.data) {
    return <span className="select-all">{reveal.data.phoneNumber}</span>;
  }
  return (
    <span className="flex items-center gap-3">
      <span>{player.phoneMasked}</span>
      {canAct ? (
        <Button
          variant="link"
          size="xs"
          className="text-meta px-0"
          disabled={reveal.isPending}
          title="Revealing a number is recorded in the audit log"
          onClick={() => reveal.mutate({ id: player.id })}
        >
          {reveal.isError ? "Try again" : "Reveal"}
        </Button>
      ) : null}
    </span>
  );
}
