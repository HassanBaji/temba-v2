"use client";

import * as React from "react";
import { toast } from "sonner";

import {
  gameEditChangeNote,
  gameEditChangedSections,
  gameEditDraftFrom,
  gameEditPlan,
  gameEditSeasonFix,
  gameEditVenueChoices,
  type GameEditDraft,
  type GameEditSections,
  type GameEditSource,
  type GameEditStep,
} from "@repo/domain/game-edit-form";
import type { GroupSeasonData } from "@repo/domain/group-season";
import type { MvpMode } from "@repo/domain/marks";
import { sportOrDefault } from "@repo/domain/sport";
import type { Messages } from "@repo/i18n/messages";
import {
  gameEditMvp,
  gameEditMvpChanged,
} from "~/components/games/game-edit-mvp";
import { useLocale, useMessages } from "~/components/locale-provider";
import { api } from "~/trpc/react";
import { OWN_ERROR_UI } from "~/trpc/query-client";

export type GameEditField = GameEditStep["kind"] | "mvp";

export type GameEditError = { field: GameEditField | null; message: string };

export function movedToWaitlistToast(count: number, messages: Messages) {
  return messages.webGame.edit.movedToWaitlist(count);
}

/**
 * The Edit game sheet's state: one draft, one Save that sends the changed
 * sections in order. A step that fails stops the run; the Game reloads with
 * what did save, the draft keeps the rest, and the error names the section.
 * The MVP mode saves last, through `marks.setMvpMode`, and only while the
 * Match is not completed (the marks window has not opened).
 */
export function useGameEdit({
  gameId,
  game,
  sections,
  seasons,
  open,
  mvpEnabled,
  onSaved,
  onClose,
}: {
  gameId: string;
  game: GameEditSource;
  sections: GameEditSections;
  seasons: readonly GroupSeasonData[];
  open: boolean;
  /** An Organizer on a Friendly game, the only Game with an MVP. */
  mvpEnabled: boolean;
  onSaved: () => Promise<unknown>;
  onClose: () => void;
}) {
  const locale = useLocale();
  const m = useMessages();
  const utils = api.useUtils();
  const [now] = React.useState(() => new Date());
  const saved = React.useMemo(() => gameEditDraftFrom(game), [game]);
  const [draft, setDraft] = React.useState<GameEditDraft>(saved);
  const [error, setError] = React.useState<GameEditError | null>(null);
  const [pending, setPending] = React.useState(false);
  const [mvpPick, setMvpPick] = React.useState<MvpMode | null>(null);
  const marks = api.marks.forGame.useQuery({ gameId }, { enabled: mvpEnabled });
  const mvp = gameEditMvp(mvpEnabled ? marks.data : undefined, mvpPick);
  const mvpChanged = gameEditMvpChanged(mvp);

  React.useEffect(() => {
    if (!open) {
      setDraft(saved);
      setMvpPick(null);
      setError(null);
    }
  }, [open, saved]);

  const updateName = api.games.updateName.useMutation({ meta: OWN_ERROR_UI });
  const updateWindow = api.games.updateWindow.useMutation({
    meta: OWN_ERROR_UI,
  });
  const updatePlace = api.games.updatePlace.useMutation({
    meta: OWN_ERROR_UI,
  });
  const catalog = api.games.listCreateVenues.useQuery(
    { groupId: game.groupId ?? undefined },
    { enabled: open && (sections.place || sections.courts) },
  );
  const updateCaps = api.games.updateCaps.useMutation({ meta: OWN_ERROR_UI });
  const updateCourts = api.games.updateCourts.useMutation({
    meta: OWN_ERROR_UI,
  });
  const updatePrice = api.games.updatePricePerPlayer.useMutation({
    meta: OWN_ERROR_UI,
  });
  const updateLevel = api.games.updateLevelRange.useMutation({
    meta: OWN_ERROR_UI,
  });
  const updateGenderTag = api.games.updateGenderTag.useMutation({
    meta: OWN_ERROR_UI,
  });
  const updateJoinSettings = api.games.updateJoinSettings.useMutation({
    meta: OWN_ERROR_UI,
  });
  const updateRounds = api.games.updateRoundCount.useMutation({
    meta: OWN_ERROR_UI,
  });
  const updateMatchMinutes = api.games.updateMatchMinutes.useMutation({
    meta: OWN_ERROR_UI,
  });
  const updateSeason = api.games.updateSeason.useMutation({
    meta: OWN_ERROR_UI,
  });
  const updateSeries = api.games.updateSeries.useMutation({
    meta: OWN_ERROR_UI,
  });
  const setMvpMode = api.marks.setMvpMode.useMutation({ meta: OWN_ERROR_UI });

  async function runStep(step: GameEditStep): Promise<number> {
    switch (step.kind) {
      case "name":
        await updateName.mutateAsync({ gameId, customName: step.customName });
        return 0;
      case "window":
        await updateWindow.mutateAsync({
          gameId,
          name: step.name,
          windowStart: step.windowStart,
          windowEnd: step.windowEnd,
          ...(step.seasonId !== undefined ? { seasonId: step.seasonId } : {}),
        });
        return 0;
      case "place":
        await updatePlace.mutateAsync({
          gameId,
          venueId: step.venueId,
          courtId: step.courtId,
          ...(step.courtIds ? { courtIds: step.courtIds } : {}),
        });
        return 0;
      case "caps": {
        const result = await updateCaps.mutateAsync({
          gameId,
          playersAllowed: step.playersAllowed,
          sideSize: step.sideSize,
        });
        return result.movedToWaitlist.length;
      }
      case "teams": {
        const result = await updateCaps.mutateAsync({
          gameId,
          teamsAllowed: step.teamCount,
        });
        return result.movedToWaitlist.length;
      }
      case "players": {
        const result = await updateCaps.mutateAsync({
          gameId,
          playersAllowed: step.playersAllowed,
        });
        return result.movedToWaitlist.length;
      }
      case "courts":
        await updateCourts.mutateAsync({ gameId, courtIds: step.courtIds });
        return 0;
      case "matchLength":
        await updateMatchMinutes.mutateAsync({
          gameId,
          matchMinutes: step.matchMinutes,
        });
        return 0;
      case "price":
        await updatePrice.mutateAsync({
          gameId,
          pricePerPlayerFils: step.pricePerPlayerFils,
        });
        return 0;
      case "level":
        await updateLevel.mutateAsync({
          gameId,
          levelMinTenths: step.levelMinTenths,
          levelMaxTenths: step.levelMaxTenths,
        });
        return 0;
      case "genderTag":
        await updateGenderTag.mutateAsync({
          gameId,
          genderTag: step.genderTag,
        });
        return 0;
      case "joinSettings":
        await updateJoinSettings.mutateAsync({
          gameId,
          requiresApproval: step.requiresApproval,
          isHidden: step.isHidden,
        });
        return 0;
      case "rounds":
        await updateRounds.mutateAsync({ gameId, roundCount: step.roundCount });
        return 0;
      case "season":
        await updateSeason.mutateAsync({ gameId, seasonId: step.seasonId });
        return 0;
      case "series":
        await updateSeries.mutateAsync({ gameId, seriesId: step.seriesId });
        return 0;
    }
  }

  const seasonFix = sections.season
    ? gameEditSeasonFix(draft, seasons, now, locale)
    : null;
  const changed = gameEditChangedSections(saved, draft, sections);
  const note = gameEditChangeNote(saved, draft, sections, locale, {
    seasonNeedsFix: seasonFix != null,
    extraPhrases: mvpChanged ? [m.createGame.edit.change.mvp] : [],
  });
  const canSave =
    (changed.length > 0 || mvpChanged) && seasonFix == null && !pending;

  const update = React.useCallback((patch: Partial<GameEditDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setError(null);
  }, []);

  function pickMvpMode(mode: MvpMode) {
    setMvpPick(mode);
    setError(null);
  }

  async function save() {
    if (!canSave) {
      return;
    }
    const plan = gameEditPlan(saved, draft, sections, locale);
    if (!plan.ok) {
      setError({ field: plan.field, message: plan.message });
      return;
    }
    setPending(true);
    setError(null);
    let moved = 0;
    let failed: GameEditError | null = null;
    for (const step of plan.steps) {
      try {
        moved += await runStep(step);
      } catch (caught) {
        const message =
          caught instanceof Error
            ? caught.message
            : m.common.somethingWentWrong;
        failed = { field: step.kind, message };
        break;
      }
    }
    if (!failed && mvpChanged && mvp) {
      try {
        await setMvpMode.mutateAsync({ gameId, mode: mvp.picked });
      } catch (caught) {
        failed = {
          field: "mvp",
          message:
            caught instanceof Error
              ? caught.message
              : m.common.somethingWentWrong,
        };
      }
    }
    const seriesStepRan = plan.steps.some((step) => step.kind === "series");
    await Promise.all([
      onSaved(),
      mvpChanged ? utils.marks.forGame.invalidate({ gameId }) : null,
      seriesStepRan ? utils.series.invalidate() : null,
    ]);
    setPending(false);
    if (failed) {
      setError(failed);
      toast.error(
        m.webGame.edit.stepFailed(
          m.webGame.edit.stepLabel[failed.field ?? "name"],
          failed.message,
        ),
      );
      return;
    }
    toast.success(m.createGame.edit.changesSaved);
    if (moved > 0) {
      toast.success(movedToWaitlistToast(moved, m));
    }
    onClose();
  }

  const venueChoices = gameEditVenueChoices(
    catalog.data?.venues ?? [],
    sportOrDefault(game.sport),
    { id: saved.venueId, name: game.venue?.name ?? null },
  );

  return {
    now,
    saved,
    draft,
    update,
    mvp,
    pickMvpMode,
    place: {
      loading: catalog.isLoading,
      error: catalog.error?.message ?? null,
      locked: catalog.data?.locked ?? false,
      venues: venueChoices,
    },
    courts: {
      loading: catalog.isLoading,
      error: catalog.error?.message ?? null,
      choices:
        venueChoices.find((venue) => venue.id === draft.venueId)?.courts ?? [],
    },
    changed,
    note,
    seasonFix,
    error,
    pending,
    canSave,
    save,
  };
}

export type GameEditController = ReturnType<typeof useGameEdit>;
