"use client";

import { useState } from "react";

import { formatDayKey, formatNumber } from "~/lib/admin/format";
import { cn } from "~/lib/utils";

/** The axis tops out on 1, 2 or 5 times a power of ten, so its one label is a clean number. */
export function niceCeiling(value: number) {
  if (value <= 4) {
    return 4;
  }
  const power = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 5, 10].find((step) => step * power >= value) ?? 10) * power;
}

/** One measure by day. Today is hatched, since the day is not over. */
export function DailyBars({
  title,
  detail,
  unit,
  days,
}: {
  title: string;
  detail?: string;
  /** What is counted, for the tooltip: `["signup", "signups"]`. */
  unit: [string, string];
  days: { day: string; count: number }[];
}) {
  const [active, setActive] = useState<number | null>(null);
  const top = niceCeiling(Math.max(...days.map((day) => day.count)));
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const last = days.length - 1;
  const shown = active === null ? null : days[active];
  return (
    <figure className="bg-paper p-5">
      <figcaption className="flex items-baseline justify-between gap-4">
        <span className="text-meta font-semibold">{title}</span>
        <span
          aria-live="polite"
          className="text-meta text-muted-foreground whitespace-nowrap"
        >
          {shown ? (
            <>
              {formatDayKey(shown.day)}
              {active === last ? ", so far" : ""}:{" "}
              <span className="text-ink font-semibold">
                {formatNumber(shown.count)}
              </span>{" "}
              {shown.count === 1 ? unit[0] : unit[1]}
            </>
          ) : (
            (detail ?? `${formatNumber(total)} in 30 days`)
          )}
        </span>
      </figcaption>
      <div className="mt-4 flex gap-2">
        <div
          aria-hidden="true"
          className="text-eyebrow text-muted-foreground flex h-28 w-6 flex-col justify-between text-end leading-none"
        >
          <span>{formatNumber(top)}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="group"
            aria-label={`${title} by day. Use the arrow keys to read each day.`}
            tabIndex={0}
            className="border-rule focus-visible:ring-ring/50 relative flex h-28 items-end border-y outline-none focus-visible:ring-[3px]"
            onPointerLeave={() => setActive(null)}
            onBlur={() => setActive(null)}
            onFocus={() => setActive((current) => current ?? last)}
            onKeyDown={(event) => {
              const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
              if (step) {
                event.preventDefault();
                setActive((current) =>
                  Math.min(last, Math.max(0, (current ?? last) + step)),
                );
              }
            }}
          >
            {days.map((day, index) => (
              <div
                key={day.day}
                onPointerEnter={() => setActive(index)}
                className={cn(
                  "flex h-full flex-1 items-end px-px",
                  active === index && "bg-wash",
                )}
              >
                <div
                  data-slot="bar"
                  className={cn(
                    "mx-auto w-full max-w-6 rounded-t-[3px]",
                    index === last
                      ? "hatch [--hatch-inset:var(--color-ink)] [--hatch-stroke:var(--color-ink)]"
                      : "bg-ink",
                  )}
                  style={{
                    height: `${(day.count / top) * 100}%`,
                    minHeight: day.count > 0 ? 2 : 0,
                  }}
                />
              </div>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="text-eyebrow text-muted-foreground mt-1.5 flex justify-between"
          >
            <span>{formatDayKey(days[0]!.day)}</span>
            <span>{formatDayKey(days[Math.floor(last / 2)]!.day)}</span>
            <span>Today</span>
          </div>
        </div>
      </div>
      <div className="sr-only">
        <table>
          <caption>{title} by day</caption>
          <tbody>
            {days.map((day) => (
              <tr key={day.day}>
                <th scope="row">{formatDayKey(day.day)}</th>
                <td>{day.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
