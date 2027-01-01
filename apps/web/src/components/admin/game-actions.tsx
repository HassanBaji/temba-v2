"use client";

import { useState } from "react";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { formatScore } from "~/lib/admin/format";
import { api, type RouterOutputs } from "~/trpc/react";

import { ActionDialog } from "./action-dialog";
import { useCanAct } from "./admin-context";
import { useActionOptions } from "./use-admin-action";

type Game = RouterOutputs["admin"]["game"];
type Match = Game["matches"][number];

const MOST_SETS = 5;

export function CloseGameAction({ game }: { game: Game }) {
  const options = useActionOptions();
  const close = api.admin.setClosedWithoutScore.useMutation(
    options("The Game is closed without a score"),
  );
  const undo = api.admin.setClosedWithoutScore.useMutation(
    options("The Game waits for its score again"),
  );
  if (!useCanAct()) {
    return null;
  }
  if (game.status === "needs_score") {
    return (
      <ActionDialog
        trigger={{ label: "Close without a score" }}
        title="Close this Game without a score?"
        description="It counts as played for everyone in it, moves no rating, and its Score reminders stop. A score entered later takes its place."
        confirmLabel="Close Game"
        onConfirm={(reason) =>
          close.mutateAsync({ id: game.id, closed: true, reason })
        }
      />
    );
  }
  if (game.status === "played_without_score") {
    return (
      <ActionDialog
        trigger={{ label: "Undo the close" }}
        title="Ask for this Game's score again?"
        description="It goes back to needing a score, and its Score reminders come back."
        confirmLabel="Undo the close"
        onConfirm={(reason) =>
          undo.mutateAsync({ id: game.id, closed: false, reason })
        }
      />
    );
  }
  return null;
}

/** The typed sets as numbers, or null while any box is empty or out of range. */
export function readSets(
  sets: [string, string][],
  most: number,
): [number, number][] | null {
  const read = sets.map((set) =>
    set.map((text) => (/^\d{1,2}$/.test(text) ? Number(text) : Number.NaN)),
  );
  return read.every((set) => set.every((value) => value <= most))
    ? (read as [number, number][])
    : null;
}

export function CorrectScoreAction({
  game,
  match,
}: {
  game: Game;
  match: Match;
}) {
  const options = useActionOptions();
  const [sets, setSets] = useState<[string, string][]>([]);
  const correct = api.admin.correctScore.useMutation(
    options("The score is corrected"),
  );
  const canAct = useCanAct();
  if (
    !canAct ||
    match.sets.length === 0 ||
    match.status === "cancelled" ||
    game.cancelledAt
  ) {
    return null;
  }
  const football = game.sport === "football";
  const read = readSets(sets, 99);
  const write = (index: number, side: 0 | 1, text: string) =>
    setSets((current) =>
      current.map((set, at): [string, string] =>
        at !== index ? set : side === 0 ? [text, set[1]] : [set[0], text],
      ),
    );
  return (
    <ActionDialog
      trigger={{ label: "Correct", variant: "ghost" }}
      title="Correct this score"
      description={
        <>
          {match.side1} against {match.side2}. The score now is{" "}
          {formatScore(match.sets)}. Ratings are worked out again from the new
          one.
          {football
            ? " Named scorers stay only where they still fit the new score."
            : " It is refused when one of the players has a later Rated Match."}
        </>
      }
      confirmLabel="Correct score"
      ready={read !== null}
      onOpen={() =>
        setSets(
          match.sets.map(([one, two]): [string, string] => [
            String(one),
            String(two),
          ]),
        )
      }
      onConfirm={(reason) =>
        correct.mutateAsync({
          gameId: game.id,
          matchId: match.id,
          sets: read!,
          reason,
        })
      }
    >
      <fieldset className="text-meta">
        <legend className="sr-only">New score</legend>
        <div className="grid grid-cols-[56px_1fr_1fr_72px] items-center gap-2">
          <span />
          <span className="truncate font-semibold">{match.side1}</span>
          <span className="truncate font-semibold">{match.side2}</span>
          <span />
          {sets.map((set, index) => (
            <div key={index} className="contents">
              <span className="text-muted-foreground">
                {football ? "Goals" : `Set ${index + 1}`}
              </span>
              {([0, 1] as const).map((side) => (
                <Input
                  key={side}
                  inputMode="numeric"
                  maxLength={2}
                  aria-label={`${side === 0 ? match.side1 : match.side2}, ${football ? "goals" : `set ${index + 1}`}`}
                  value={set[side]}
                  onChange={(event) => write(index, side, event.target.value)}
                  className="shadow-none"
                />
              ))}
              {!football && sets.length > 1 && index === sets.length - 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-meta"
                  onClick={() => setSets((current) => current.slice(0, -1))}
                >
                  Remove
                </Button>
              ) : (
                <span />
              )}
            </div>
          ))}
        </div>
        {!football && sets.length < MOST_SETS ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="text-meta mt-2 shadow-none"
            onClick={() => setSets((current) => [...current, ["", ""]])}
          >
            Add a set
          </Button>
        ) : null}
      </fieldset>
    </ActionDialog>
  );
}
