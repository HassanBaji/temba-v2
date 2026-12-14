type QueryValue = string | string[] | undefined;

function first(value: QueryValue) {
  const picked = ((Array.isArray(value) ? value[0] : value) ?? "").trim();
  return picked.length > 0 ? picked : null;
}

/**
 * What the request form reads from its link, as `newRequestHref` writes it:
 * `team` picks the Team that asks, `rematch` names the Team it played.
 */
export function requestFormParams(query: {
  team?: QueryValue;
  rematch?: QueryValue;
}): { teamId: string | null; rematchTeamId: string | null } {
  return { teamId: first(query.team), rematchTeamId: first(query.rematch) };
}

/** Three rows of four days show before "More days". */
export const REQUEST_DAY_PREVIEW = 12;

/**
 * The days on show: the first rows until "More days" is pressed, or all of
 * them once the picked day sits further down.
 */
export function visibleDayOptions<Day extends { selected: boolean }>(
  days: readonly Day[],
  expanded: boolean,
): { shown: readonly Day[]; more: boolean } {
  const pickedAt = days.findIndex((day) => day.selected);
  if (
    expanded ||
    days.length <= REQUEST_DAY_PREVIEW ||
    pickedAt >= REQUEST_DAY_PREVIEW
  ) {
    return { shown: days, more: false };
  }
  return { shown: days.slice(0, REQUEST_DAY_PREVIEW), more: true };
}
