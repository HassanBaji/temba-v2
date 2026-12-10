"use client";

import { BellIcon } from "lucide-react";
import { useState } from "react";

import { GroupTierCard } from "~/components/home/group-tier-card";
import { HomeHeaderView } from "~/components/home/home-header";
import { LevelCard } from "~/components/home/level-card";
import { UpNextCardView } from "~/components/home/up-next-card";
import { useLocale, useMessages } from "~/components/locale-provider";
import {
  SportSheetBody,
  SportSheetDialog,
} from "~/components/sport-context/sport-sheet";
import { formatDayMonth } from "@repo/domain/format-game-start";
import { homeGroupTierView } from "@repo/domain/home-group-tier";
import { gameCardView } from "@repo/domain/home-up-next-card";
import type { Sport } from "@repo/domain/sport";
import { sportSheetRows } from "@repo/domain/sport-context";

import {
  footballUpNext,
  groupTiers,
  padelLevel,
  padelUpNext,
  SPORT_CONTEXT_PREVIEW_NOW,
  sportSheet,
} from "./fixtures";

const noop = () => undefined;
const nowhere = () => "#";

/** The Home bell without its unread read: the preview makes no request. */
function PreviewBell() {
  return (
    <span
      aria-hidden="true"
      className="border-rule text-ink relative flex size-11 shrink-0 items-center justify-center rounded-lg border"
    >
      <BellIcon className="size-5" />
    </span>
  );
}

function Column({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section id={id} className="flex w-full max-w-[390px] flex-col gap-3 px-4">
      {children}
    </section>
  );
}

/** Home as one screen that switches: the header opens the sheet, and a pick redraws the card and the rating. */
function Walkthrough({ dateLine }: { dateLine: string }) {
  const locale = useLocale();
  const [sport, setSport] = useState<Sport>("football");
  const [sheetOpen, setSheetOpen] = useState(false);
  const preview = sport === "football" ? footballUpNext : padelUpNext;
  const tierView = homeGroupTierView(groupTiers, locale);

  return (
    <Column id="walkthrough">
      <HomeHeaderView
        sport={sport}
        dateLine={dateLine}
        canSwitch
        onSwitchSport={() => setSheetOpen(true)}
        bell={<PreviewBell />}
      />
      <UpNextCardView
        view={gameCardView(preview.item, SPORT_CONTEXT_PREVIEW_NOW, locale)}
        sideSize={preview.sideSize}
        hrefFor={nowhere}
      />
      {sport === "football" && tierView ? (
        <GroupTierCard view={tierView} />
      ) : (
        <LevelCard level={padelLevel} sport="padel" />
      )}
      <SportSheetDialog
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        rows={sportSheetRows({ ...sportSheet, active: sport }, locale)}
        onSelect={(next) => {
          setSport(next);
          setSheetOpen(false);
        }}
      />
    </Column>
  );
}

/** Home in the Sport context (ADR-0124), drawn from fixtures: nothing here reads the API. */
export function SportContextPreviews() {
  const m = useMessages();
  const locale = useLocale();
  const dateLine = formatDayMonth(SPORT_CONTEXT_PREVIEW_NOW, locale, {
    weekday: "long",
    month: "long",
  });
  const tierView = homeGroupTierView(groupTiers, locale);

  return (
    <div className="flex flex-col gap-16">
      <Walkthrough dateLine={dateLine} />

      <div className="flex flex-wrap items-start gap-10">
        {(
          [
            { id: "header-football", sport: "football", canSwitch: true },
            { id: "header-padel", sport: "padel", canSwitch: true },
            { id: "header-one-sport", sport: "football", canSwitch: false },
          ] as const
        ).map((header) => (
          <Column key={header.id} id={header.id}>
            <HomeHeaderView
              sport={header.sport}
              dateLine={dateLine}
              canSwitch={header.canSwitch}
              onSwitchSport={noop}
              bell={<PreviewBell />}
            />
          </Column>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-10">
        <Column id="sport-sheet">
          <div className="flex flex-col gap-1.5">
            <h2 className="font-expanded text-h1 leading-none tracking-[-0.03em]">
              {m.sportContext.sheet.title}
            </h2>
            <p className="text-meta text-muted-foreground leading-relaxed">
              {m.sportContext.sheet.lead}
            </p>
          </div>
          <SportSheetBody
            rows={sportSheetRows({ ...sportSheet, active: "football" }, locale)}
            onSelect={noop}
          />
        </Column>
      </div>

      <div className="flex flex-wrap items-start gap-10">
        {[
          { id: "up-next-football", preview: footballUpNext },
          { id: "up-next-padel", preview: padelUpNext },
        ].map(({ id, preview }) => (
          <Column key={id} id={id}>
            <UpNextCardView
              view={gameCardView(
                preview.item,
                SPORT_CONTEXT_PREVIEW_NOW,
                locale,
              )}
              sideSize={preview.sideSize}
              hrefFor={nowhere}
            />
          </Column>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-10">
        {tierView ? (
          <Column id="group-tier">
            <GroupTierCard view={tierView} />
          </Column>
        ) : null}
        <Column id="level-padel">
          <LevelCard level={padelLevel} sport="padel" />
        </Column>
      </div>
    </div>
  );
}
