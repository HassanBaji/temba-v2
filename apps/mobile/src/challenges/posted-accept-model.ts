import type { PostedAcceptView } from "@repo/domain/challenge-accept";

import { maidanTargetPath } from "../maidan/maidan-target-path";

export type PostedAcceptEnd =
  | { kind: "confirm"; teamId: string }
  | { kind: "blocked"; line: string }
  | { kind: "no_team"; line: string; actionLabel: string; path: string | null };

/**
 * What the posted Accept sheet ends on: the confirm button for the picked
 * Team, why none of the viewer's Teams may accept, or the way to create one.
 * A pick that left the list (the Challenge was read again) gives way to the
 * first Team.
 */
export function postedAcceptEnd(
  view: PostedAcceptView,
  pickedTeamId: string | null,
): PostedAcceptEnd | null {
  if (view.blocked) {
    return { kind: "blocked", line: view.blocked };
  }
  if (view.noTeam) {
    return {
      kind: "no_team",
      line: view.noTeam.line,
      actionLabel: view.noTeam.actionLabel,
      path: maidanTargetPath(view.noTeam.target),
    };
  }
  const teamId = view.teams.some((team) => team.value === pickedTeamId)
    ? pickedTeamId
    : view.defaultTeamId;
  return teamId ? { kind: "confirm", teamId } : null;
}

/** The set terms, closed by the accepting Team when there is none to choose between. */
export function postedAcceptRows(
  view: PostedAcceptView,
): readonly { key: string; label: string; value: string }[] {
  const only = view.pickTeam ? null : view.teams[0];
  return only
    ? [...view.terms, { key: "team", label: view.teamLabel, value: only.label }]
    : view.terms;
}

/** Whether Accept leads somewhere: to a Team that takes the Challenge, or to creating one. */
export function postedAcceptLeads(view: PostedAcceptView | null) {
  return view != null && view.blocked == null;
}
