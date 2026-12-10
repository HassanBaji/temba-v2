import { TRPCError } from "@trpc/server";
import { z } from "zod";

import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

/**
 * The Venue and start on the page a door was pressed from. That page can be
 * older than the request: an Operator may have suggested another time since,
 * or the Team taken one. Sent with the press, they let the door refuse to act
 * on terms nobody looked at.
 */
export const seenTermsInput = z.object({
  startsAt: z.date(),
  venueId: z.string().uuid(),
});

export type SeenTerms = z.infer<typeof seenTermsInput>;

export function refuseUnseenTerms(
  seen: SeenTerms | undefined,
  standing: { startsAt: Date; venueId: string },
  locale: Locale,
) {
  if (
    seen &&
    (seen.startsAt.getTime() !== standing.startsAt.getTime() ||
      seen.venueId !== standing.venueId)
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: messagesFor(locale).challengeRequest.errors.movedOn,
    });
  }
}
