"use client";

import { maidanHubView, type MaidanHubInput } from "@repo/domain/maidan";
import { maidanModesView, maidanPlayActions } from "@repo/domain/maidan-play";
import { maidanTeamView, type MaidanTeamInput } from "@repo/domain/maidan-team";
import type { ReactNode } from "react";

import { BottomNavBar } from "~/components/layout/bottom-nav";
import { useLocale, useMessages } from "~/components/locale-provider";
import { MaidanActionList } from "~/components/maidan/maidan-action-list";
import {
  MaidanHubFrame,
  MaidanHubView,
} from "~/components/maidan/maidan-hub-view";
import { MaidanPlayView } from "~/components/maidan/maidan-play-view";
import { MaidanTeamView } from "~/components/maidan/maidan-team-view";
import { TeamInvites, type TeamInvite } from "~/components/maidan/team-invites";
import { SportEyebrowView } from "~/components/sport-context/sport-eyebrow";
import { MAIDAN_HREF } from "~/lib/maidan-paths";
import { cn } from "~/lib/utils";

import {
  footballHub,
  footballInvites,
  footballTeam,
  MAIDAN_PREVIEW_NOW,
  noTeamHub,
  operatorHub,
  otherFootballTeams,
  otherPadelPairs,
  padelHub,
  padelPair,
} from "./fixtures";

const noop = () => undefined;

/** One screen at phone width under its heading; `id` is its anchor on the page. */
function Screen({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex w-full max-w-[390px] scroll-mt-20 flex-col gap-3"
    >
      <h2 id={`${id}-title`} className="text-meta font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * The box a screen is drawn in: a phone's width with a phone's gutter, whatever
 * the window's width. On a window no wider than that it gives up its border
 * and reaches the window's edges, so the screen is exactly as wide as the real
 * page.
 */
const FRAME =
  "border-rule bg-background text-foreground rounded-card border max-[429px]:-mx-4 max-[429px]:rounded-none max-[429px]:border-x-0";

function Page({ children }: { children: ReactNode }) {
  return <div className={cn(FRAME, "px-4 pb-6 md:pt-6")}>{children}</div>;
}

/**
 * The hub as a phone holds it. The transform makes this frame the box the
 * hub's pinned Actions bar is pinned to, so each state keeps its own bar; the
 * bar takes the frame's gutter in place of the window's, and the nav under it
 * is drawn, not live. From `lg` the App has no bottom nav and the hub lists
 * its actions on the page instead.
 */
function HubScreen({
  id,
  title,
  hub,
  scheme,
}: {
  id: string;
  title: string;
  hub: MaidanHubInput;
  scheme?: "dark";
}) {
  const locale = useLocale();
  return (
    <Screen id={id} title={title}>
      <div
        className={cn(
          scheme,
          FRAME,
          "relative overflow-hidden [transform:translateZ(0)] [&_[data-slot=maidan-actions-bar]>div]:px-4",
        )}
      >
        <div className="px-4 pb-[calc(var(--bottom-nav-height)+var(--bottom-nav-mark-rise)+0.5rem)] md:pt-6 lg:pb-6">
          <MaidanHubFrame
            eyebrow={<SportEyebrowView sport={hub.sport} onSwitch={noop} />}
          >
            <MaidanHubView
              view={maidanHubView(hub, MAIDAN_PREVIEW_NOW, locale)}
              sport={hub.sport}
            />
          </MaidanHubFrame>
        </div>
        <div inert className="absolute inset-x-0 bottom-0 z-50 lg:hidden">
          <BottomNavBar
            pathname={MAIDAN_HREF}
            className="h-(--bottom-nav-height)"
          />
        </div>
      </div>
    </Screen>
  );
}

function TeamScreen({
  id,
  title,
  team,
  invites = [],
}: {
  id: string;
  title: string;
  team: MaidanTeamInput;
  invites?: readonly TeamInvite[];
}) {
  const locale = useLocale();
  const view = maidanTeamView(team, MAIDAN_PREVIEW_NOW, locale);
  return (
    <Screen id={id} title={title}>
      <Page>
        <MaidanTeamView
          view={view}
          sport={team.sport}
          invites={
            <TeamInvites
              title={view.invitesTitle}
              invites={invites}
              acceptingId={null}
              onAccept={noop}
              onRetry={noop}
            />
          }
        />
      </Page>
    </Screen>
  );
}

function PlayScreen({
  id,
  title,
  hub,
}: {
  id: string;
  title: string;
  hub: MaidanHubInput;
}) {
  const locale = useLocale();
  return (
    <Screen id={id} title={title}>
      <Page>
        <MaidanPlayView
          actions={maidanPlayActions(hub, locale)}
          modes={maidanModesView(hub, locale)}
          sport={hub.sport}
        />
      </Page>
    </Screen>
  );
}

const ROW = "flex flex-wrap items-start gap-10";

/**
 * The Maidan hub, My team and Play in every state the pages can be in, drawn
 * by the pages' own view components from fixtures: nothing here reads the API.
 */
export function MaidanScreenPreviews() {
  const m = useMessages();
  const locale = useLocale();
  const titles = m.webMaidan.preview;

  return (
    <div className="flex flex-col gap-16">
      <div className={ROW}>
        <HubScreen
          id="hub-football"
          title={titles.hubFootball}
          hub={footballHub}
        />
        <HubScreen id="hub-padel" title={titles.hubPadel} hub={padelHub} />
        <HubScreen id="hub-no-team" title={titles.hubNoTeam} hub={noTeamHub} />
        <HubScreen
          id="hub-operator"
          title={titles.hubOperator}
          hub={operatorHub}
        />
        <HubScreen
          id="hub-football-dark"
          title={titles.hubFootballDark}
          hub={footballHub}
          scheme="dark"
        />
      </div>

      <div className={ROW}>
        <Screen id="actions" title={titles.actions}>
          <MaidanActionList
            actions={
              maidanHubView(footballHub, MAIDAN_PREVIEW_NOW, locale).actions
            }
            className="bg-paper"
          />
        </Screen>
      </div>

      <div className={ROW}>
        <TeamScreen
          id="team-football"
          title={titles.teamFootball}
          team={{
            sport: "football",
            primary: footballTeam,
            others: otherFootballTeams,
          }}
        />
        <TeamScreen
          id="team-padel"
          title={titles.teamPadel}
          team={{ sport: "padel", primary: padelPair, others: otherPadelPairs }}
        />
        <TeamScreen
          id="team-none"
          title={titles.teamNone}
          team={{ sport: "football", primary: null, others: [] }}
          invites={footballInvites}
        />
      </div>

      <div className={ROW}>
        <PlayScreen
          id="play-football"
          title={titles.playFootball}
          hub={footballHub}
        />
        <PlayScreen id="play-padel" title={titles.playPadel} hub={padelHub} />
      </div>
    </div>
  );
}
