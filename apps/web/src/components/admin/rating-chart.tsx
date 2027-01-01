"use client";

import { useState } from "react";

import type { Sport } from "@repo/domain/sport";

import { formatDay } from "~/lib/admin/format";
import type { RouterOutputs } from "~/trpc/react";

type Change = RouterOutputs["admin"]["playerRatingHistory"][number];

const WIDTH = 480;
const HEIGHT = 120;
const PAD = 8;

/** A clean range around the values: whole OVR steps of 5, or Level steps of 0.5. */
export function ratingRange(sport: Sport, values: number[]) {
  const step = sport === "football" ? 5 : 0.5;
  const low = Math.floor(Math.min(...values) / step) * step;
  const high = Math.ceil(Math.max(...values) / step) * step;
  return high > low ? { low, high } : { low: low - step, high: high + step };
}

/** One sport's rating, change by change. The two sports never share a chart. */
export function RatingChart({
  sport,
  changes,
}: {
  sport: Sport;
  changes: Change[];
}) {
  const [active, setActive] = useState<number | null>(null);
  const { low, high } = ratingRange(
    sport,
    changes.map((change) => change.value),
  );
  const last = changes.length - 1;
  const x = (index: number) =>
    last === 0 ? WIDTH / 2 : PAD + (index / last) * (WIDTH - 2 * PAD);
  const y = (value: number) =>
    PAD + ((high - value) / (high - low)) * (HEIGHT - 2 * PAD);
  const points = changes.map((change, index) => ({
    x: x(index),
    y: y(change.value),
  }));
  const shownIndex = active ?? last;
  const shown = changes[shownIndex]!;
  const label = (value: number) =>
    sport === "football" ? String(value) : value.toFixed(1);
  return (
    <figure>
      <figcaption
        aria-live="polite"
        className="text-meta text-muted-foreground"
      >
        {formatDay(shown.createdAt)}:{" "}
        {shown.before ? `${shown.before} to ` : null}
        <span className="text-ink font-semibold">{shown.after}</span>
      </figcaption>
      <div className="mt-3 flex gap-2">
        <div
          aria-hidden="true"
          className="text-eyebrow text-muted-foreground flex w-7 flex-col justify-between py-0.5 text-end leading-none"
        >
          <span>{label(high)}</span>
          <span>{label(low)}</span>
        </div>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          role="group"
          aria-label={`${changes.length} rating changes. Use the arrow keys to read each one.`}
          tabIndex={0}
          className="focus-visible:ring-ring/50 rounded-xs w-full outline-none focus-visible:ring-[3px]"
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const at = ((event.clientX - box.left) / box.width) * WIDTH;
            const share = (at - PAD) / (WIDTH - 2 * PAD);
            setActive(Math.min(last, Math.max(0, Math.round(share * last))));
          }}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={(event) => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (step) {
              event.preventDefault();
              setActive(Math.min(last, Math.max(0, shownIndex + step)));
            }
          }}
        >
          {[low, (low + high) / 2, high].map((value) => (
            <line
              key={value}
              x1={0}
              x2={WIDTH}
              y1={y(value)}
              y2={y(value)}
              className="stroke-rule"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <polyline
            points={points.map((point) => `${point.x},${point.y}`).join(" ")}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-ink"
          />
          {active === null ? null : (
            <line
              x1={points[shownIndex]!.x}
              x2={points[shownIndex]!.x}
              y1={0}
              y2={HEIGHT}
              className="stroke-muted-foreground"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <circle
            cx={points[shownIndex]!.x}
            cy={points[shownIndex]!.y}
            r={4.5}
            strokeWidth={2}
            className="fill-ink stroke-paper"
          />
        </svg>
      </div>
      <p className="text-eyebrow text-muted-foreground mt-1 ps-9">
        Every change in order, oldest first
      </p>
    </figure>
  );
}
