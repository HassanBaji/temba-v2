"use client";

import { Lock } from "lucide-react";
import * as React from "react";
import { toast } from "sonner";

import { formatGameSideLabel } from "@repo/domain/game-side-label";
import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { formatAbsoluteDay } from "@repo/domain/format-game-start";
import {
  FRIENDLY_SET_GAMES_MAX,
  FRIENDLY_SET_GAMES_MIN,
  clampFriendlySetGames,
  friendlyGameResultsSaveSets,
} from "@repo/domain/friendly-game-results";
import {
  scoreDeciderNote,
  scoreGamesRangeNote,
  scoreLockedLine,
  scoreSetsMeta,
  scoreTeamFirstNames,
} from "@repo/domain/friendly-game-court";
import { setLabel } from "@repo/domain/game-copy";
import {
  organizerConfirmNote,
  scoreCanConfirm,
  scoreCanEnter,
  scoreConfirmWindowLine,
  scoreConfirmationRows,
  scoreFooterNote,
  scoreGamesWonForSide,
  scoreIncompleteMessage,
  scoreNameByUserId,
  scoreOrganizerCanConfirm,
  scoreOrganizerWaitingLines,
  scoreSetBoxAccessibleLabel,
  scoreSetBoxState,
  scoreSetNeverPlayed,
  scoreShowsConfirmations,
  scoreShownSets,
  scorePhaseFlags,
  type FriendlyScorePhase,
  type ScoreConfirmWindow,
  type SetBoxState,
} from "@repo/domain/friendly-game-score";
import {
  scoreChangeNote,
  scoreChangeReasonOptions,
  scoreEntryLine,
  scoreResultLine,
  scoreReviewBoxState,
} from "@repo/domain/score-review";
import { useNow } from "~/hooks/use-now";
import { cn } from "~/lib/utils";
import { type RouterOutputs } from "~/trpc/react";
import type { ScoreReview, ScoreSetsToSave } from "./use-score-review";

type GameScoreSectionSide = RouterOutputs["games"]["byId"]["sides"][number];
type GameScoreSectionMatch = RouterOutputs["games"]["byId"]["matches"][number];
type GameScoreSectionConfirmation = NonNullable<
  RouterOutputs["games"]["byId"]["matchResultConfirmation"]
>;

export type GameScoreSectionPhase = FriendlyScorePhase;

type SetDraft = { slot1: number | null; slot2: number | null };

/**
 * One 56×48 set box. Hatch always means "unentered" or "unplayed" here —
 * never anything else (spec: "Hatch in this section only ever means
 * 'unentered set' or 'unplayed set'"). Five visual states:
 * - `locked`: Upcoming — hatched, `aria-hidden`, no digit.
 * - `unplayed`: Final, but this Set never happened — hatched, `aria-hidden`.
 * - `enterable`: Needs a score, viewer may write — a plain `<input>` with a
 *   hairline while empty and an ink outline once it holds a number.
 * - `readonly`: Needs a score, viewer may not write — hatched, shows the
 *   entered digit (if any) as plain text.
 * - `solid` / `outline`: Final, this side won / lost this Set.
 */
function SetBox({
  state,
  value,
  label,
  saving,
  changed = false,
  onChange,
}: {
  state: SetBoxState;
  value: number | null;
  label: string;
  saving?: boolean;
  /** The viewer changed this box from the entered score. */
  changed?: boolean;
  onChange?: (value: number | null, capped: boolean) => void;
}) {
  const locale = useLocale();
  const m = useMessages();
  if (state === "locked" || state === "unplayed") {
    return (
      <span
        aria-hidden="true"
        className="hatch inline-block h-12 w-14 shrink-0 rounded-lg"
      />
    );
  }

  if (state === "solid") {
    return (
      <div className="bg-ink text-paper flex h-12 w-14 shrink-0 items-center justify-center rounded-lg text-xl font-bold tabular-nums">
        <span className="sr-only">
          {scoreSetBoxAccessibleLabel(state, label, value, locale)}
        </span>
        <span aria-hidden="true">{value}</span>
      </div>
    );
  }

  if (state === "outline") {
    return (
      <div className="border-ink bg-paper text-ink flex h-12 w-14 shrink-0 items-center justify-center rounded-lg border-[1.5px] text-base font-semibold tabular-nums">
        <span className="sr-only">
          {scoreSetBoxAccessibleLabel(state, label, value, locale)}
        </span>
        <span aria-hidden="true">{value}</span>
      </div>
    );
  }

  if (state === "readonly") {
    return (
      <div
        className="hatch text-ink flex h-12 w-14 shrink-0 items-center justify-center rounded-lg text-xl font-bold tabular-nums"
        aria-label={scoreSetBoxAccessibleLabel(state, label, value, locale)}
      >
        <span aria-hidden="true">{value ?? ""}</span>
      </div>
    );
  }

  return (
    <Input
      type="number"
      inputMode="numeric"
      min={FRIENDLY_SET_GAMES_MIN}
      max={FRIENDLY_SET_GAMES_MAX}
      value={value ?? ""}
      readOnly={saving}
      aria-label={changed ? m.game.scoreReview.changedBox(label) : label}
      onChange={(event) => {
        const raw = event.target.value;
        if (raw === "") {
          onChange?.(null, false);
          return;
        }
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) {
          onChange?.(null, false);
          return;
        }
        const capped = clampFriendlySetGames(parsed);
        onChange?.(capped, capped !== parsed);
      }}
      className={cn(
        "h-12 w-14 shrink-0 rounded-lg p-0 text-center text-xl font-bold tabular-nums",
        value == null ? "border-rule" : "border-ink border-[1.5px]",
        changed && "ring-ink ring-offset-paper ring-2 ring-offset-2",
        "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none",
      )}
    />
  );
}

function ScoreFooterNote({
  phase,
  confirmedAtLabel,
  confirmedByOrganizer,
  stampedByName,
  scoreStood,
}: {
  phase: GameScoreSectionPhase;
  confirmedAtLabel: string | null;
  confirmedByOrganizer: boolean;
  stampedByName: string | null;
  scoreStood: boolean;
}) {
  const locale = useLocale();
  const { isFinal } = scorePhaseFlags(phase);
  const copy = scoreFooterNote(
    phase,
    confirmedAtLabel,
    locale,
    confirmedByOrganizer,
    stampedByName,
    scoreStood,
  );

  return (
    <div className="flex items-start gap-2.5">
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-3 shrink-0 rounded-[2px]",
          isFinal ? "bg-ink" : "hatch",
        )}
      />
      <p className="text-muted-foreground text-meta">{copy}</p>
    </div>
  );
}

/** A Verifier of the Venue, not seated in the Match, stamps its score (ADR-0072). */
function VerifierStamp({
  pending,
  onStamp,
}: {
  pending: boolean;
  onStamp: () => void;
}) {
  const m = useMessages();
  const copy = m.rating.verifier.stamp;
  return (
    <div className="border-rule space-y-2 border-t pt-4">
      <p className="text-muted-foreground text-meta">{copy.note}</p>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onStamp}
        pending={pending}
        pendingLabel={m.common.saving}
      >
        {copy.action}
      </Button>
    </div>
  );
}

function MatchResultConfirmations({
  confirmation,
  viewerUserId,
  names,
  canConfirm,
  organizerCanConfirm,
  confirmPending,
  onConfirm,
  windowLine,
}: {
  confirmation: GameScoreSectionConfirmation;
  viewerUserId: string;
  names: ReadonlyMap<string, string>;
  canConfirm: boolean;
  organizerCanConfirm: boolean;
  confirmPending: boolean;
  onConfirm: () => void;
  windowLine: string | null;
}) {
  const locale = useLocale();
  const m = useMessages();
  const rows = scoreConfirmationRows(confirmation, viewerUserId, names, locale);
  const waitingLines = scoreOrganizerWaitingLines(confirmation, locale);

  return (
    <div className="border-rule space-y-2.5 border-t pt-4">
      <p className="text-meta font-medium">{m.webGame.score.confirmations}</p>
      <ul className="space-y-1.5">
        {rows.map((row) => (
          <li
            key={row.userId}
            className="text-meta flex items-center justify-between gap-3"
          >
            <span className="min-w-0 truncate">{row.label}</span>
            <span
              className={cn(
                "shrink-0",
                row.confirmed
                  ? "text-ink font-medium"
                  : "text-muted-foreground",
              )}
            >
              {row.status}
            </span>
          </li>
        ))}
      </ul>
      {waitingLines.map((line) => (
        <p key={line} className="text-muted-foreground text-meta">
          {line}
        </p>
      ))}
      {windowLine ? (
        <p className="text-muted-foreground text-meta">{windowLine}</p>
      ) : null}
      {organizerCanConfirm ? (
        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onConfirm}
            disabled={confirmPending}
          >
            {m.webGame.score.confirmScore}
          </Button>
          <p className="text-muted-foreground text-meta">
            {organizerConfirmNote(locale)}
          </p>
        </div>
      ) : canConfirm ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onConfirm}
          disabled={confirmPending}
        >
          {m.webGame.score.confirmResult}
        </Button>
      ) : null}
    </div>
  );
}

/** Before the Game: one row that says when the score opens. */
function LockedScore({ courtFull }: { courtFull: boolean }) {
  const locale = useLocale();
  const m = useMessages();
  return (
    <section
      data-slot="game-score-section"
      className="border-rule bg-paper flex items-center gap-3.5 rounded-xl border px-[18px] py-4"
    >
      <span className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-[10px]">
        <Lock
          aria-hidden="true"
          className="text-muted-foreground size-[17px]"
        />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-body font-semibold">{m.webGame.score.title}</h2>
        <p className="text-muted-foreground text-meta">
          {scoreLockedLine(courtFull, locale)}
        </p>
      </div>
      <div aria-hidden="true" className="flex shrink-0 gap-1">
        {[0, 1, 2].map((index) => (
          <span key={index} className="hatch h-[22px] w-3.5 rounded-[3px]" />
        ))}
      </div>
    </section>
  );
}

/** Under the boxes once a score is in: who won, and who entered or changed it. */
function ReviewSummary({
  match,
  sides,
  viewerUserId,
  confirmation,
  editing,
}: {
  match: GameScoreSectionMatch;
  sides: GameScoreSectionSide[];
  viewerUserId: string;
  confirmation: GameScoreSectionConfirmation | null;
  editing: boolean;
}) {
  const locale = useLocale();
  const entry = confirmation?.scoreEntry ?? null;
  const resultLine = scoreResultLine(match.sets, sides, locale);
  const entryLine = scoreEntryLine({ entry, viewerUserId, editing }, locale);
  const note = editing
    ? null
    : scoreChangeNote({ entry, viewerUserId, sets: match.sets }, locale);
  return (
    <div className="space-y-2.5 pt-1.5">
      <div>
        {resultLine ? (
          <p className="text-sm font-semibold">{resultLine}</p>
        ) : null}
        {entryLine ? (
          <p className="text-muted-foreground text-meta">{entryLine}</p>
        ) : null}
      </div>
      {note ? (
        <div className="border-rule bg-muted rounded-[10px] border p-3">
          <p className="text-meta font-semibold">{note.title}</p>
          <p className="text-muted-foreground text-meta">{note.subline}</p>
        </div>
      ) : null}
    </div>
  );
}

/** While a score is being changed: the optional reason, as chips. */
function ChangeReason({ review }: { review: ScoreReview }) {
  const locale = useLocale();
  const m = useMessages();
  return (
    <div className="border-rule space-y-2.5 border-t pt-4">
      <p className="text-muted-foreground text-meta">
        {m.game.scoreReview.whatIsWrong}
      </p>
      <div className="flex flex-wrap gap-2">
        {scoreChangeReasonOptions(locale).map((option) => (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={review.reason === option.value ? "default" : "outline"}
            aria-pressed={review.reason === option.value}
            disabled={review.pending}
            onClick={() => review.onToggleReason(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
      <p className="text-muted-foreground text-meta">
        {m.game.scoreReview.editHint}
      </p>
    </div>
  );
}

/**
 * Score section (game-details redesign, TEM-181): replaces the old
 * `FriendlyGameResultsPanel` for the individual Friendly game details page,
 * across all three phases. One row per `match.sets` entry — never a
 * hardcoded count (spec: "Set rows render from `match.sets.length`"). The
 * old inline "Cancel Match (cancels Game)" button does not move here in any
 * form; organiser actions land in a later ticket (TEM-184).
 */
export function GameScoreSection({
  phase,
  match,
  sides,
  viewerUserId,
  winningGameTeamId,
  matchResultConfirmation,
  confirmWindow = null,
  isOrganizer,
  courtFull,
  scorePending,
  confirmPending,
  stampPending = false,
  review = null,
  onSaveSets,
  onConfirm,
  onStamp,
}: {
  phase: GameScoreSectionPhase;
  match: GameScoreSectionMatch;
  sides: GameScoreSectionSide[];
  viewerUserId: string;
  winningGameTeamId: string | null;
  matchResultConfirmation: GameScoreSectionConfirmation | null;
  /** A Public Game's 24 hours for the other side (ADR-0071). */
  confirmWindow?: ScoreConfirmWindow | null;
  isOrganizer: boolean;
  courtFull: boolean;
  scorePending: boolean;
  confirmPending: boolean;
  stampPending?: boolean;
  /** Once a score is in: confirm or dispute it, from the action bar (ADR-0115). */
  review?: ScoreReview | null;
  onSaveSets: (sets: ScoreSetsToSave) => void;
  onConfirm: () => void;
  onStamp?: () => void;
}) {
  const locale = useLocale();
  const m = useMessages();
  const [drafts, setDrafts] = React.useState<Record<string, SetDraft>>({});
  const [capped, setCapped] = React.useState(false);
  const now = useNow();

  React.useEffect(() => {
    const next: Record<string, SetDraft> = {};
    for (const set of match.sets) {
      next[set.id] = { slot1: set.slot1GamesWon, slot2: set.slot2GamesWon };
    }
    setDrafts(next);
    setCapped(false);
  }, [match.sets]);

  if (scorePhaseFlags(phase).isUpcoming) {
    return <LockedScore courtFull={courtFull} />;
  }

  const inReview = review?.active ?? false;
  const editing = review?.editing ?? false;
  const boxDrafts = editing && review ? review.drafts : drafts;
  const canEnter = !inReview && scoreCanEnter(phase, match.canScoreSets);
  const shownSets = scoreShownSets(phase, match.sets);
  const hasResult = match.outcome.result !== "none";
  const names = scoreNameByUserId(sides);

  function saveSets() {
    const payloads = friendlyGameResultsSaveSets(
      match.sets.map((set) => ({
        id: set.id,
        slot1: drafts[set.id]?.slot1 ?? set.slot1GamesWon,
        slot2: drafts[set.id]?.slot2 ?? set.slot2GamesWon,
      })),
    );
    if (payloads.length === 0) {
      toast.error(scoreIncompleteMessage(locale));
      return;
    }
    onSaveSets(payloads);
  }

  // In review the action bar holds Confirm; the section only lists who is in.
  const canConfirm =
    !inReview &&
    scoreCanConfirm({
      confirmation: matchResultConfirmation,
      hasResult,
      phase,
      viewerUserId,
      confirmWindow,
    });
  const organizerCanConfirm =
    !inReview &&
    scoreOrganizerCanConfirm({
      confirmation: matchResultConfirmation,
      hasResult,
      phase,
      isOrganizer,
    });

  const deciderNote = canEnter
    ? scoreDeciderNote(match.sets.length, locale)
    : null;

  function box(
    set: GameScoreSectionMatch["sets"][number],
    index: number,
    side: GameScoreSectionSide,
  ) {
    const draft = boxDrafts[set.id] ?? {
      slot1: set.slot1GamesWon,
      slot2: set.slot2GamesWon,
    };
    const setName = setLabel(index, locale);
    const boxLabel = m.webGame.score.boxLabel(
      formatGameSideLabel("friendly_game", side.sideIndex, locale),
      setName,
    );
    const state = inReview
      ? scoreReviewBoxState({ set, sideIndex: side.sideIndex, editing })
      : scoreSetBoxState({
          phase,
          neverPlayed: scoreSetNeverPlayed(set),
          canEnter,
          isWinningSide:
            side.gameTeamId != null && side.gameTeamId === winningGameTeamId,
        });
    if (state === "locked" || state === "unplayed") {
      return (
        <SetBox key={set.id} state={state} value={null} label={boxLabel} />
      );
    }
    if (state === "solid" || state === "outline") {
      return (
        <SetBox
          key={set.id}
          state={state}
          value={scoreGamesWonForSide(set, side.sideIndex)}
          label={boxLabel}
        />
      );
    }
    const value = side.sideIndex === 1 ? draft.slot1 : draft.slot2;
    if (state === "readonly") {
      return (
        <SetBox key={set.id} state="readonly" value={value} label={boxLabel} />
      );
    }
    return (
      <SetBox
        key={set.id}
        state="enterable"
        value={value}
        label={boxLabel}
        saving={editing ? review?.pending : scorePending}
        changed={
          editing &&
          value != null &&
          value !== scoreGamesWonForSide(set, side.sideIndex)
        }
        onChange={(next, wasCapped) => {
          setCapped(wasCapped);
          const nextDraft = {
            slot1: side.sideIndex === 1 ? next : draft.slot1,
            slot2: side.sideIndex === 2 ? next : draft.slot2,
          };
          if (editing && review) {
            review.onChangeDraft(set.id, nextDraft);
          } else {
            setDrafts((current) => ({ ...current, [set.id]: nextDraft }));
          }
        }}
      />
    );
  }

  return (
    <section
      data-slot="game-score-section"
      className="border-rule bg-paper overflow-hidden rounded-xl border"
    >
      <div className="flex items-baseline justify-between gap-3 px-[18px] py-3.5">
        <h2 className="text-base font-semibold">{m.webGame.score.title}</h2>
        <p className="text-muted-foreground text-meta">
          {scoreSetsMeta(shownSets.length, locale)}
        </p>
      </div>
      <div className="space-y-2.5 px-[18px] pb-[18px]">
        <div aria-hidden="true" className="flex gap-2">
          <span className="flex-1" />
          {shownSets.map((set, index) => (
            <span
              key={set.id}
              className="text-muted-foreground w-14 text-center text-[11px] uppercase tracking-[0.06em]"
            >
              {setLabel(index, locale)}
            </span>
          ))}
        </div>

        {sides.map((side) => (
          <div key={side.sideIndex} className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-muted-foreground text-[11px] font-semibold uppercase tracking-[0.08em]">
                {formatGameSideLabel("friendly_game", side.sideIndex, locale)}
              </p>
              <p className="truncate text-sm font-medium">
                {scoreTeamFirstNames(side, locale)}
              </p>
            </div>
            {shownSets.map((set, index) => box(set, index, side))}
          </div>
        ))}

        {(canEnter || editing) && capped ? (
          <p role="alert" className="text-meta text-ink font-medium">
            {scoreGamesRangeNote(locale)}
          </p>
        ) : null}

        {canEnter ? (
          <div className="flex items-center justify-between gap-3 pt-1.5">
            <p className="text-muted-foreground text-meta">{deciderNote}</p>
            <Button
              type="button"
              size="sm"
              className="shrink-0"
              onClick={saveSets}
              pending={scorePending}
              pendingLabel={m.common.saving}
            >
              {m.webGame.score.saveScore}
            </Button>
          </div>
        ) : null}

        {inReview ? (
          <ReviewSummary
            match={match}
            sides={sides}
            viewerUserId={viewerUserId}
            confirmation={matchResultConfirmation}
            editing={editing}
          />
        ) : null}

        {editing && review ? <ChangeReason review={review} /> : null}

        {matchResultConfirmation &&
        scoreShowsConfirmations({
          confirmation: matchResultConfirmation,
          hasResult,
          phase,
        }) ? (
          <MatchResultConfirmations
            confirmation={matchResultConfirmation}
            viewerUserId={viewerUserId}
            names={names}
            canConfirm={canConfirm}
            organizerCanConfirm={organizerCanConfirm}
            confirmPending={confirmPending}
            onConfirm={onConfirm}
            windowLine={scoreConfirmWindowLine(confirmWindow, now, locale)}
          />
        ) : null}

        {match.canStamp && onStamp ? (
          <VerifierStamp pending={stampPending} onStamp={onStamp} />
        ) : null}

        {canEnter || inReview ? null : (
          <ScoreFooterNote
            phase={phase}
            confirmedAtLabel={
              matchResultConfirmation?.confirmedAt
                ? formatAbsoluteDay(matchResultConfirmation.confirmedAt, locale)
                : null
            }
            confirmedByOrganizer={
              matchResultConfirmation?.confirmedByOrganizer ?? false
            }
            stampedByName={match.stamp?.verifierName ?? null}
            scoreStood={matchResultConfirmation?.scoreStood ?? false}
          />
        )}
      </div>
    </section>
  );
}
