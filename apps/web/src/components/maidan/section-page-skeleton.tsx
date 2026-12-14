"use client";

import { useMessages } from "~/components/locale-provider";
import { Skeleton } from "~/components/ui/skeleton";
import { MAIDAN_HREF } from "~/lib/maidan-paths";

import { MaidanBackLink } from "./maidan-back-link";

/** The blocks under a section page's lead while its data loads. */
export function SectionBlocksSkeleton() {
  const m = useMessages();
  return (
    <div
      role="status"
      aria-busy="true"
      data-slot="section-blocks-skeleton"
      className="flex flex-col gap-6"
    >
      <span className="sr-only">{m.common.loading}</span>
      <Skeleton className="h-11.5 rounded-lg" />
      <div className="border-rule divide-rule rounded-card divide-y overflow-hidden border">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-10 shrink-0 rounded-md" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-36 max-w-full" />
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * A section page before its sport and its title are known: the way back is
 * already there, the picture, the title and the blocks are not.
 */
export function SectionPageSkeleton() {
  const m = useMessages();
  return (
    <div
      data-slot="section-page-skeleton"
      className="flex min-w-0 flex-col max-md:pt-4"
    >
      <MaidanBackLink
        href={MAIDAN_HREF}
        label={m.common.maidan}
        accessibilityLabel={m.maidan.backA11y}
      />
      <Skeleton className="mt-3.5 h-28 rounded-xl" />
      <Skeleton className="mt-4 h-8 w-40 max-w-full" />
      <Skeleton className="mb-5 mt-2 h-4 w-56 max-w-full" />
      <SectionBlocksSkeleton />
    </div>
  );
}
