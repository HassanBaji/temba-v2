import type { MaidanHubView, MaidanTarget } from "@repo/domain/maidan";

import { maidanTargetPath } from "./maidan-target-path";

const CARDS_PER_ROW = 2;

/**
 * The section cards sit two to a row, so an odd count leaves the last card a
 * row of its own, which it fills.
 */
export function sectionRows<T>(cards: readonly T[]): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < cards.length; index += CARDS_PER_ROW) {
    rows.push(cards.slice(index, index + CARDS_PER_ROW));
  }
  return rows;
}

function hasScreen(item: { target: MaidanTarget }) {
  return maidanTargetPath(item.target) != null;
}

/**
 * The hub as this App can open it. What lands where the App has no screen
 * (the Operator's queue is on the web) is left out, so nothing on the hub is
 * a dead end.
 */
export function hubInThisApp(view: MaidanHubView): MaidanHubView {
  return {
    needsYou: view.needsYou && hasScreen(view.needsYou) ? view.needsYou : null,
    sections: view.sections.filter(hasScreen),
    actions: view.actions.filter(hasScreen),
  };
}
