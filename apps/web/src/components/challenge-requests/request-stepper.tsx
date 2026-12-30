import { Hatch } from "~/components/ui/hatch";
import type { ChallengeRequestStepView } from "@repo/domain/challenge-request-card";
import { cn } from "~/lib/utils";

/**
 * Requested, Booking, Posted (design 3c): a solid segment for a step that is
 * done or under way, a hatched one for a step still ahead, each over its
 * label. A screen reader hears each step with where it stands.
 */
export function RequestStepper({
  steps,
  className,
}: {
  steps: readonly ChallengeRequestStepView[];
  className?: string;
}) {
  return (
    <ol
      data-slot="request-stepper"
      className={cn("grid grid-cols-3 gap-[3px]", className)}
    >
      {steps.map((step) => (
        <li
          key={step.key}
          data-status={step.status}
          aria-current={step.status === "current" ? "step" : undefined}
          className="min-w-0"
        >
          {step.status === "todo" ? (
            <Hatch className="block h-[5px] rounded-[2px]" />
          ) : (
            <span
              aria-hidden="true"
              className="bg-ink block h-[5px] rounded-[2px]"
            />
          )}
          <span
            aria-hidden="true"
            className={cn(
              "mt-[5px] block truncate text-[11px] leading-tight",
              step.status === "current" && "font-semibold",
              step.status === "todo" && "text-muted-foreground",
            )}
          >
            {step.label}
          </span>
          <span className="sr-only">{step.accessibilityLabel}</span>
        </li>
      ))}
    </ol>
  );
}
