"use client";

import { useMessages } from "~/components/locale-provider";
import { Skeleton } from "~/components/ui/skeleton";

/** The hub under its header while `maidan.hub` loads: the Sections head and two cards. */
export function MaidanHubSkeleton() {
  const m = useMessages();
  return (
    <div role="status" aria-busy="true" data-slot="maidan-hub-skeleton">
      <span className="sr-only">{m.maidan.hub.loading}</span>
      <div className="flex items-baseline justify-between gap-3 pb-2.5">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {Array.from({ length: 2 }, (_, index) => (
          <div
            key={index}
            className="border-rule rounded-card overflow-hidden border"
          >
            <Skeleton className="h-[104px] rounded-none" />
            <div className="space-y-2 px-3.5 pb-[13px] pt-3">
              <Skeleton className="h-5 w-20" />
              <Skeleton className="h-4 w-28 max-w-full" />
              <Skeleton className="h-3 w-24 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
