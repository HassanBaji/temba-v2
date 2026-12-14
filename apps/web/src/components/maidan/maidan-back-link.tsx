import { ArrowLeft } from "lucide-react";
import Link from "next/link";

/** The way back at the top of a Maidan page: a bordered square with the arrow, then where it leads. */
export function MaidanBackLink({
  href,
  label,
  accessibilityLabel,
}: {
  href: string;
  label: string;
  accessibilityLabel: string;
}) {
  return (
    <Link
      href={href}
      aria-label={accessibilityLabel}
      data-slot="maidan-back-link"
      className="text-meta text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex min-h-11 items-center gap-3 self-start rounded-md outline-none transition-colors focus-visible:ring-[3px]"
    >
      <span className="border-rule text-ink flex size-10 shrink-0 items-center justify-center rounded-md border">
        <ArrowLeft
          aria-hidden="true"
          className="size-[18px] rtl:-scale-x-100"
        />
      </span>
      {label}
    </Link>
  );
}
