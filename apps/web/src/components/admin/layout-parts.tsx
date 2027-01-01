import Link from "next/link";
import type { ReactNode } from "react";

import { Skeleton } from "~/components/ui/skeleton";
import { cn } from "~/lib/utils";

export function PageHeader({
  title,
  status,
  detail,
  actions,
}: {
  title: ReactNode;
  status?: ReactNode;
  detail?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex min-h-9 items-start justify-between gap-6">
      <div className="min-w-0">
        <div className="flex items-baseline gap-3">
          <h1 className="text-h2 font-expanded truncate font-bold">{title}</h1>
          {status ? (
            <span className="text-body text-muted-foreground shrink-0">
              {status}
            </span>
          ) : null}
        </div>
        {detail ? (
          <p className="text-meta text-muted-foreground mt-1">{detail}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
    </div>
  );
}

/** One bordered surface. What sits inside is split by hairlines, never boxed again. */
export function Panel({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "border-rule divide-rule divide-y overflow-hidden rounded-xl border",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Section({
  title,
  detail,
  action,
  className,
  children,
}: {
  title: string;
  detail?: ReactNode;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("mt-8", className)}>
      <div className="mb-3 flex items-end justify-between gap-6">
        <div>
          <h2 className="text-lead font-semibold">{title}</h2>
          {detail ? (
            <p className="text-meta text-muted-foreground mt-0.5">{detail}</p>
          ) : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Label and value pairs in columns that share the surface's hairlines. */
export function Facts({
  facts,
  columns = 4,
}: {
  facts: { label: string; value: ReactNode }[];
  columns?: 3 | 4;
}) {
  return (
    <dl
      className={cn(
        "bg-rule grid gap-px",
        columns === 3 ? "grid-cols-3" : "grid-cols-4",
      )}
    >
      {facts.map(({ label, value }) => (
        <div key={label} className="bg-paper px-5 py-3.5">
          <dt className="text-eyebrow text-muted-foreground">{label}</dt>
          <dd className="text-body mt-0.5 min-h-[22px] break-words">{value}</dd>
        </div>
      ))}
      {Array.from(
        { length: (columns - (facts.length % columns)) % columns },
        (_, index) => (
          <div key={index} aria-hidden="true" className="bg-paper" />
        ),
      )}
    </dl>
  );
}

export function Stat({
  label,
  value,
  detail,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
}) {
  return (
    <div className="bg-paper px-5 py-4">
      <p className="text-meta text-muted-foreground">{label}</p>
      <p className="text-h1 font-expanded mt-1 font-bold">{value}</p>
      {detail ? (
        <p className="text-eyebrow text-muted-foreground mt-1">{detail}</p>
      ) : null}
    </div>
  );
}

export function TextLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "decoration-rule hover:decoration-ink focus-visible:ring-ring/50 rounded-xs underline underline-offset-4 outline-none focus-visible:ring-[3px]",
        className,
      )}
    >
      {children}
    </Link>
  );
}

/** Taken seats are solid and empty ones are hatched: not taken yet. */
export function Seats({
  taken,
  total,
}: {
  taken: number;
  total: number | null;
}) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        aria-hidden="true"
        className="hatch flex h-2 w-12 overflow-hidden rounded-[2px] [--hatch-inset:var(--color-muted-foreground)] [--hatch-stroke:var(--color-muted-foreground)]"
      >
        <span
          className="bg-ink"
          style={{
            width: `${total ? Math.min(100, (taken / total) * 100) : 100}%`,
          }}
        />
      </span>
      <span>
        {taken}
        {total === null ? null : (
          <span className="text-muted-foreground"> / {total}</span>
        )}
      </span>
    </span>
  );
}

export function PanelSkeleton({ className }: { className?: string }) {
  return (
    <div role="status" aria-label="Loading">
      <Skeleton className={cn("h-64 w-full rounded-xl", className)} />
    </div>
  );
}
