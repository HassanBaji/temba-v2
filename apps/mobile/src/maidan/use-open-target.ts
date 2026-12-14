import type { MaidanTarget } from "@repo/domain/maidan";
import { useRouter } from "expo-router";
import { useCallback } from "react";

import { maidanTargetPath } from "./maidan-target-path";

/** Opens a Maidan target on its screen in this App. A target with none here opens nothing. */
export function useOpenTarget() {
  const router = useRouter();
  return useCallback(
    (target: MaidanTarget) => {
      const path = maidanTargetPath(target);
      if (path) {
        router.push(path);
      }
    },
    [router],
  );
}
