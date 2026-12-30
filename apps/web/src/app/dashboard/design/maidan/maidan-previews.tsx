import {
  maidanModePictures,
  maidanSectionPictures,
  type MaidanModeKey,
  type MaidanPictureSport,
  type MaidanSectionKey,
} from "@repo/design-tokens/maidan";
import type { ReactNode } from "react";

import { BottomNavBar } from "~/components/layout/bottom-nav";
import { MaidanPicture } from "~/components/maidan/maidan-picture";
import { ModePicture } from "~/components/maidan/mode-picture";
import { SectionSquare } from "~/components/maidan/section-square";
import { MAIDAN_HREF } from "~/lib/maidan-paths";
import { cn } from "~/lib/utils";

const SCHEMES = ["light", "dark"] as const;
const SECTIONS = Object.keys(maidanSectionPictures) as MaidanSectionKey[];
const SPORTS: MaidanPictureSport[] = ["football", "padel"];
const MODES = Object.keys(maidanModePictures) as MaidanModeKey[];
/** The marked tab in its two states: on Maidan, and on another tab. */
const NAV_PATHS = [MAIDAN_HREF, "/dashboard"];

/** A caption is the key that draws what it sits under, not copy. */
function Caption({ children }: { children: ReactNode }) {
  return (
    <code className="text-eyebrow text-muted-foreground flex items-center gap-1.5">
      {children}
    </code>
  );
}

function Framed({
  caption,
  children,
}: {
  caption: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure className="flex flex-col gap-1.5">
      <div className="border-rule rounded-card overflow-hidden border">
        {children}
      </div>
      <figcaption>
        <Caption>{caption}</Caption>
      </figcaption>
    </figure>
  );
}

function SchemePreview({ scheme }: { scheme: (typeof SCHEMES)[number] }) {
  return (
    <section
      id={scheme}
      className={cn(
        scheme,
        "bg-background text-foreground border-rule rounded-card flex min-w-0 flex-col gap-8 border p-4",
      )}
    >
      <Caption>{scheme}</Caption>

      <div className="grid grid-cols-2 gap-3">
        {SECTIONS.flatMap((section) =>
          SPORTS.map((sport) => (
            <Framed key={`${section}-${sport}`} caption={`${section} ${sport}`}>
              <MaidanPicture
                section={section}
                sport={sport}
                className="h-[104px]"
              />
            </Framed>
          )),
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {MODES.map((mode) => (
          <Framed key={mode} caption={mode}>
            <ModePicture mode={mode} className="h-[92px]" />
          </Framed>
        ))}
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {SECTIONS.map((section) => (
          <Caption key={section}>
            <SectionSquare section={section} />
            {section}
          </Caption>
        ))}
      </div>

      <div className="flex max-w-[390px] flex-col gap-3">
        {NAV_PATHS.map((path) => (
          <div key={path} className="flex flex-col gap-1.5">
            <div inert className="pt-8">
              <BottomNavBar
                pathname={path}
                className="h-(--bottom-nav-height)"
              />
            </div>
            <Caption>{path}</Caption>
          </div>
        ))}
      </div>
    </section>
  );
}

/** The Maidan pictures and the marked tab, in both schemes. Nothing here reads the API. */
export function MaidanPreviews() {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      {SCHEMES.map((scheme) => (
        <SchemePreview key={scheme} scheme={scheme} />
      ))}
    </div>
  );
}
