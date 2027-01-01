"use client";

import { toast } from "sonner";

import { api } from "~/trpc/react";
import { OWN_ERROR_UI } from "~/trpc/query-client";

/** The options every admin action shares: say it is done, and read every admin page afresh. */
export function useActionOptions() {
  const utils = api.useUtils();
  return (done: string) => ({
    meta: OWN_ERROR_UI,
    onSuccess: async () => {
      await utils.admin.invalidate();
      toast(done);
    },
  });
}
