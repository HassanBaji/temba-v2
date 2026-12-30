"use client";

import * as React from "react";

import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from "~/components/common/responsive-dialog";
import { useLocale, useMessages } from "~/components/locale-provider";
import { Button } from "~/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldTitle,
} from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import {
  CHALLENGE_REQUEST_DECLINE_REASON_MAX,
  CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
  type ChallengeRequestRowInput,
} from "@repo/domain/challenge-request";
import type { OperatorRequestRowView } from "@repo/domain/challenge-request-card";
import {
  requestDayOptions,
  requestTimeOptions,
} from "@repo/domain/challenge-request-form";

import {
  checkPostDraft,
  checkSuggestDraft,
  declineInput,
  EMPTY_POST_DRAFT,
  OPERATOR_START_RULE,
  postCourts,
  suggestDraftFor,
  suggestVenueLabel,
  suggestVenues,
  type OperatorVenues,
  type PostCheck,
  type SuggestCheck,
} from "./operator-queue-model";
import {
  nativeSelectClassName,
  RequestDayChips,
  RequestTimeSelect,
} from "./request-start-fields";

/** The request a dialog answers: the row as the queue lists it and as it reads. */
export type OperatorDialogRequest = {
  row: Pick<ChallengeRequestRowInput, "id" | "sport" | "terms">;
  view: Pick<OperatorRequestRowView, "teamName" | "title" | "venueLine">;
};

type SuggestInput = Extract<SuggestCheck, { ok: true }>["input"];
type PostInput = Extract<PostCheck, { ok: true }>["input"];
type DeclineInput = ReturnType<typeof declineInput>;

const FORM =
  "max-h-[70vh] space-y-5 overflow-y-auto overscroll-contain px-4 pb-4 md:-mx-1 md:px-1 md:pb-1";

/** Which request the dialog answers: the Team, and the start and Venue that stand. */
function RequestSummary({ view }: Pick<OperatorDialogRequest, "view">) {
  return (
    <div
      data-slot="operator-request-summary"
      className="border-rule bg-paper rounded-card border px-4 py-3"
    >
      <p className="text-body font-semibold">
        <bdi>{view.teamName}</bdi>
      </p>
      <p className="text-meta text-muted-foreground">{view.title}</p>
      <p className="text-meta text-muted-foreground">{view.venueLine}</p>
    </div>
  );
}

/**
 * Another day, start or Venue for a request. It opens on the terms that
 * stand, and can be sent once it moves one of them to a start still open to
 * an accept; until then it says what holds it.
 */
export function SuggestForm({
  request,
  venues,
  now,
  pending = false,
  onSubmit,
}: {
  request: OperatorDialogRequest;
  venues: OperatorVenues;
  now: Date;
  pending?: boolean;
  onSubmit: (input: SuggestInput) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const copy = m.challengeRequest.operator.suggest;
  const errors = m.challengeRequest.errors;
  const { row } = request;
  const [draft, setDraft] = React.useState(() => suggestDraftFor(row));
  const timeId = React.useId();
  const venueId = React.useId();
  const check = checkSuggestDraft(row, draft, now);
  const problem = check.ok ? null : check.problem;
  const startProblem =
    problem === "too_soon"
      ? errors.postTooSoon
      : problem === "too_far"
        ? errors.startTooFar(CHALLENGE_REQUEST_MAX_DAYS_AHEAD)
        : null;
  return (
    <form
      className={FORM}
      onSubmit={(event) => {
        event.preventDefault();
        if (check.ok && !pending) {
          onSubmit(check.input);
        }
      }}
    >
      <RequestSummary view={request.view} />
      <Field>
        <FieldTitle>{copy.day}</FieldTitle>
        <div>
          <RequestDayChips
            label={copy.day}
            days={requestDayOptions(draft, OPERATOR_START_RULE, now, locale)}
            onPick={(date) => setDraft({ ...draft, date })}
          />
        </div>
      </Field>
      <Field data-invalid={startProblem ? true : undefined}>
        <FieldLabel htmlFor={timeId}>{copy.time}</FieldLabel>
        <RequestTimeSelect
          id={timeId}
          aria-invalid={startProblem ? true : undefined}
          placeholder={copy.time}
          times={requestTimeOptions(draft, OPERATOR_START_RULE, now, locale)}
          onPick={(time) => setDraft({ ...draft, time })}
        />
        <FieldError>{startProblem}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor={venueId}>{copy.venue}</FieldLabel>
        <select
          id={venueId}
          className={nativeSelectClassName}
          value={draft.venueId ?? ""}
          onChange={(event) =>
            setDraft({ ...draft, venueId: event.target.value })
          }
        >
          {suggestVenues(row, venues).map((venue) => (
            <option key={venue.id} value={venue.id}>
              {suggestVenueLabel(venue, locale)}
            </option>
          ))}
        </select>
      </Field>
      {problem === "same_terms" ? (
        <p className="text-meta text-muted-foreground">{errors.sameTerms}</p>
      ) : null}
      <Button
        type="submit"
        size="lg"
        className="w-full font-semibold"
        pending={pending}
        disabled={!check.ok}
      >
        {copy.submit}
      </Button>
    </form>
  );
}

/**
 * Posting a request to the board: the Court of the standing Venue, when one
 * is booked, and the price per player, when there is one.
 */
export function PostForm({
  request,
  venues,
  pending = false,
  onSubmit,
}: {
  request: OperatorDialogRequest;
  venues: OperatorVenues;
  pending?: boolean;
  onSubmit: (input: PostInput) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  const copy = m.challengeRequest.operator.post;
  const { row } = request;
  const courts = postCourts(row, venues);
  const [draft, setDraft] = React.useState(EMPTY_POST_DRAFT);
  const [attempted, setAttempted] = React.useState(false);
  const courtId = React.useId();
  const priceId = React.useId();
  const priceHintId = React.useId();
  const check = checkPostDraft(row, draft, courts, locale);
  const priceProblem = attempted && !check.ok ? check.priceProblem : null;
  return (
    <form
      noValidate
      className={FORM}
      onSubmit={(event) => {
        event.preventDefault();
        setAttempted(true);
        if (check.ok && !pending) {
          onSubmit(check.input);
        }
      }}
    >
      <RequestSummary view={request.view} />
      <Field>
        <FieldLabel htmlFor={courtId}>{copy.court}</FieldLabel>
        <select
          id={courtId}
          className={nativeSelectClassName}
          value={draft.courtId ?? ""}
          onChange={(event) =>
            setDraft({ ...draft, courtId: event.target.value || null })
          }
        >
          <option value="">{copy.noCourt}</option>
          {courts.map((court) => (
            <option key={court.id} value={court.id}>
              {court.name}
            </option>
          ))}
        </select>
      </Field>
      <Field data-invalid={priceProblem ? true : undefined}>
        <FieldLabel htmlFor={priceId}>{copy.price}</FieldLabel>
        <Input
          id={priceId}
          inputMode="decimal"
          dir="ltr"
          autoComplete="off"
          aria-describedby={priceHintId}
          aria-invalid={priceProblem ? true : undefined}
          placeholder={copy.pricePlaceholder}
          value={draft.price}
          onChange={(event) =>
            setDraft({ ...draft, price: event.target.value })
          }
        />
        <FieldDescription id={priceHintId}>{copy.priceHint}</FieldDescription>
        <FieldError>{priceProblem}</FieldError>
      </Field>
      <Button
        type="submit"
        size="lg"
        className="w-full font-semibold"
        pending={pending}
      >
        {copy.submit}
      </Button>
    </form>
  );
}

/** Declining a request, with an optional reason the Team reads on its card. */
export function DeclineForm({
  request,
  pending = false,
  onSubmit,
}: {
  request: OperatorDialogRequest;
  pending?: boolean;
  onSubmit: (input: DeclineInput) => void;
}) {
  const m = useMessages();
  const copy = m.challengeRequest.operator.decline;
  const [reason, setReason] = React.useState("");
  const reasonId = React.useId();
  const countId = React.useId();
  return (
    <form
      className={FORM}
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) {
          onSubmit(declineInput(request.row.id, reason));
        }
      }}
    >
      <RequestSummary view={request.view} />
      <Field>
        <FieldLabel htmlFor={reasonId}>{copy.reason}</FieldLabel>
        <textarea
          id={reasonId}
          aria-describedby={countId}
          value={reason}
          maxLength={CHALLENGE_REQUEST_DECLINE_REASON_MAX}
          rows={3}
          onChange={(event) => setReason(event.target.value)}
          className="border-input bg-background text-body focus-visible:ring-ring/50 block min-h-[84px] w-full resize-none rounded-md border px-3 py-2.5 leading-normal outline-none focus-visible:ring-[3px]"
        />
        <p id={countId} className="text-eyebrow text-muted-foreground text-end">
          {m.challenge.post.noteCount(
            reason.trim().length,
            CHALLENGE_REQUEST_DECLINE_REASON_MAX,
          )}
        </p>
      </Field>
      <Button
        type="submit"
        variant="destructive"
        size="lg"
        className="w-full font-semibold"
        pending={pending}
      >
        {copy.submit}
      </Button>
    </form>
  );
}

function OperatorDialog({
  open,
  title,
  description,
  busy,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  busy: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) {
          onClose();
        }
      }}
    >
      <ResponsiveDialogContent
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <ResponsiveDialogHeader>
          <ResponsiveDialogTitle>{title}</ResponsiveDialogTitle>
          {description ? (
            <ResponsiveDialogDescription>
              {description}
            </ResponsiveDialogDescription>
          ) : null}
        </ResponsiveDialogHeader>
        {children}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}

type DialogProps<Input> = {
  /** The request being answered; null closes the dialog. */
  request: OperatorDialogRequest | null;
  pending: boolean;
  onClose: () => void;
  onSubmit: (input: Input) => void;
};

export function OperatorSuggestDialog({
  request,
  venues,
  now,
  pending,
  onClose,
  onSubmit,
}: DialogProps<SuggestInput> & { venues: OperatorVenues; now: Date }) {
  const copy = useMessages().challengeRequest.operator.suggest;
  return (
    <OperatorDialog
      open={request != null}
      title={copy.title}
      description={copy.description}
      busy={pending}
      onClose={onClose}
    >
      {request ? (
        <SuggestForm
          key={request.row.id}
          request={request}
          venues={venues}
          now={now}
          pending={pending}
          onSubmit={onSubmit}
        />
      ) : null}
    </OperatorDialog>
  );
}

export function OperatorPostDialog({
  request,
  venues,
  pending,
  onClose,
  onSubmit,
}: DialogProps<PostInput> & { venues: OperatorVenues }) {
  const copy = useMessages().challengeRequest.operator.post;
  return (
    <OperatorDialog
      open={request != null}
      title={copy.title}
      description={copy.description}
      busy={pending}
      onClose={onClose}
    >
      {request ? (
        <PostForm
          key={request.row.id}
          request={request}
          venues={venues}
          pending={pending}
          onSubmit={onSubmit}
        />
      ) : null}
    </OperatorDialog>
  );
}

export function OperatorDeclineDialog({
  request,
  pending,
  onClose,
  onSubmit,
}: DialogProps<DeclineInput>) {
  const copy = useMessages().challengeRequest.operator.decline;
  return (
    <OperatorDialog
      open={request != null}
      title={copy.title}
      busy={pending}
      onClose={onClose}
    >
      {request ? (
        <DeclineForm
          key={request.row.id}
          request={request}
          pending={pending}
          onSubmit={onSubmit}
        />
      ) : null}
    </OperatorDialog>
  );
}
