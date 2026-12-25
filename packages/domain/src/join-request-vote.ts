import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

/** Where the registered players' vote on a Game join request stands, for one viewer (ADR-0127). */
export type JoinRequestVote = {
  approvedCount: number;
  voterCount: number;
  /** A player said no, so the vote cannot pass and an Organizer decides. */
  declined: boolean;
  /** Who has not answered yet, the viewer left out. */
  waitingFor: readonly (string | null)[];
  /** Null when the viewer has no vote: an Organizer, who decides alone. */
  viewerVote: "approved" | "declined" | "waiting" | null;
};

function waitingForNames(names: readonly (string | null)[], locale: Locale) {
  const m = messagesFor(locale).requests;
  const [first, second, ...more] = names.map((name) => {
    const trimmed = name?.trim() ?? "";
    return trimmed.length > 0 ? trimmed : m.userFallback;
  });
  if (!first) {
    return null;
  }
  if (!second) {
    return m.vote.waitingForOne(first);
  }
  return more.length > 0
    ? m.vote.waitingForMany(first, second, more.length)
    : m.vote.waitingForTwo(first, second);
}

/** `1 of 3 players approved. Waiting for Ada and Lin.` */
export function joinRequestVoteLine(vote: JoinRequestVote, locale: Locale) {
  const m = messagesFor(locale).requests.vote;
  if (vote.declined) {
    return m.declined;
  }
  const progress = m.progress(vote.approvedCount, vote.voterCount);
  const rest =
    vote.viewerVote === "waiting"
      ? m.everyPlayer
      : waitingForNames(vote.waitingFor, locale);
  return rest ? `${progress} ${rest}` : progress;
}

/** The viewer's approval is the last one missing, so it passes the vote. */
export function viewerVotePasses(vote: JoinRequestVote) {
  return (
    vote.viewerVote === "waiting" &&
    !vote.declined &&
    vote.waitingFor.length === 0
  );
}
