"use client";

import { useSportContext } from "./sport-context-provider";
import { SportEyebrow } from "./sport-eyebrow";

/**
 * The eyebrow of Games, Groups, Maidan, Versus and Rush. It holds its line empty until
 * this browser's sport is read, so a padel player never sees "Football" first.
 */
export function SportPageEyebrow() {
  const { ready } = useSportContext();
  return ready ? (
    <SportEyebrow />
  ) : (
    <span aria-hidden="true" className="block h-4" />
  );
}
