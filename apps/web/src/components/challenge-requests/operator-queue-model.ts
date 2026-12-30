import { challengeSlotInstant } from "@repo/domain/challenge-form";
import {
  CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
  POSTED_CHALLENGE_CLOSES_MINUTES,
  postedStartProblem,
  type ChallengeRequestRowInput,
  type ChallengeRequestStartProblem,
} from "@repo/domain/challenge-request";
import { parseOptionalPricePerPlayerFils } from "@repo/domain/price-per-player";
import { productDayKey, zonedParts } from "@repo/domain/product-timezone";
import type { Sport } from "@repo/domain/sport";
import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import { seenTerms, type SeenTerms } from "./requests-model";

export type OperatorVenue = {
  id: string;
  name: string;
  city: string | null;
  courts: readonly { id: string; name: string }[];
};

export type OperatorVenues = Record<Sport, readonly OperatorVenue[]>;

type Request = Pick<ChallengeRequestRowInput, "id" | "sport" | "terms">;

/**
 * The window of a start an Operator suggests, for the day and time pickers:
 * still open to an accept and within thirty days, as `postedStartProblem`
 * rules it.
 */
export const OPERATOR_START_RULE = {
  minLeadHours: POSTED_CHALLENGE_CLOSES_MINUTES / 60,
  maxDaysAhead: CHALLENGE_REQUEST_MAX_DAYS_AHEAD,
};

export type SuggestDraft = {
  /** The day as a product-day key, "2026-12-14". */
  date: string | null;
  /** The start, in minutes after midnight in the product timezone. */
  time: number | null;
  venueId: string | null;
};

/** The suggest dialog opens on the terms that stand: the Operator moves what differs. */
export function suggestDraftFor(row: Pick<Request, "terms">): SuggestDraft {
  const startsAt = new Date(row.terms.startsAt);
  const { hour, minute } = zonedParts(startsAt);
  return {
    date: productDayKey(startsAt),
    time: hour * 60 + minute,
    venueId: row.terms.venue.id,
  };
}

/** The Venues of the request's sport, the standing one first when it is no longer among them. */
export function suggestVenues(
  row: Pick<Request, "sport" | "terms">,
  venues: OperatorVenues,
): { id: string; name: string; city: string | null }[] {
  const offered = venues[row.sport];
  const standing = row.terms.venue;
  return offered.some((venue) => venue.id === standing.id)
    ? [...offered]
    : [standing, ...offered];
}

/**
 * A Venue as the suggest dialog lists it: "Arad Fort Pitch, Arad", or the name
 * alone when it has no city. The name is isolated here, once, as the queue's
 * own Venue line is built: `venueIn` does not wrap its place again.
 */
export function suggestVenueLabel(
  venue: { name: string; city: string | null },
  locale: Locale,
) {
  const copy = messagesFor(locale).challengeRequest;
  const place = copy.card.venue(venue.name);
  return venue.city ? copy.operator.venueIn(place, venue.city) : place;
}

export type SuggestProblem =
  | "incomplete"
  | "same_terms"
  | ChallengeRequestStartProblem;

export type SuggestCheck =
  | {
      ok: true;
      input: { requestId: string; startsAt: Date; venueId: string };
    }
  | { ok: false; problem: SuggestProblem };

/**
 * A suggestion can go once it moves the time or the Venue and its start is
 * inside the window; otherwise why not. The start is built in the product
 * timezone, never the browser's.
 */
export function checkSuggestDraft(
  row: Pick<Request, "id" | "terms">,
  draft: SuggestDraft,
  now: Date,
): SuggestCheck {
  if (draft.date == null || draft.time == null || draft.venueId == null) {
    return { ok: false, problem: "incomplete" };
  }
  const startsAt = challengeSlotInstant(draft.date, draft.time);
  if (
    draft.venueId === row.terms.venue.id &&
    startsAt.getTime() === new Date(row.terms.startsAt).getTime()
  ) {
    return { ok: false, problem: "same_terms" };
  }
  const problem = postedStartProblem(startsAt, now);
  if (problem) {
    return { ok: false, problem };
  }
  return {
    ok: true,
    input: { requestId: row.id, startsAt, venueId: draft.venueId },
  };
}

/** The Courts of the standing Venue for the request's sport; none when the Venue lists none. */
export function postCourts(
  row: Pick<Request, "sport" | "terms">,
  venues: OperatorVenues,
): readonly { id: string; name: string }[] {
  return (
    venues[row.sport].find((venue) => venue.id === row.terms.venue.id)
      ?.courts ?? []
  );
}

export type PostDraft = {
  /** Null posts with no Court yet. */
  courtId: string | null;
  /** The price per player as typed, in major units: "1.500". */
  price: string;
};

export const EMPTY_POST_DRAFT: PostDraft = { courtId: null, price: "" };

export type PostCheck =
  | {
      ok: true;
      input: {
        requestId: string;
        seen: SeenTerms;
        courtId?: string;
        pricePerPlayerFils?: number;
      };
    }
  | { ok: false; priceProblem: string };

/**
 * The `challengeRequests.post` input: the terms the dialog shows, so a field
 * booked for other ones is never posted; the Court when it is one of the
 * standing Venue's; the price in fils when one is typed. A price that does not
 * read as an amount stops it and says why.
 */
export function checkPostDraft(
  row: Pick<Request, "id" | "terms">,
  draft: PostDraft,
  courts: readonly { id: string }[],
  locale: Locale,
): PostCheck {
  const price = parseOptionalPricePerPlayerFils(draft.price, locale);
  if (!price.ok) {
    return { ok: false, priceProblem: price.message };
  }
  const courtId = courts.find((court) => court.id === draft.courtId)?.id;
  return {
    ok: true,
    input: {
      requestId: row.id,
      seen: seenTerms(row),
      ...(courtId ? { courtId } : {}),
      ...(price.fils != null ? { pricePerPlayerFils: price.fils } : {}),
    },
  };
}

/** The `challengeRequests.decline` input: the reason only when one is typed. */
export function declineInput(requestId: string, reason: string) {
  const trimmed = reason.trim();
  return { requestId, ...(trimmed.length > 0 ? { reason: trimmed } : {}) };
}
