import { radii, sizes } from "@repo/design-tokens";
import type { MaidanTarget } from "@repo/domain/maidan";
import type { MaidanTeamView as MaidanTeamViewModel } from "@repo/domain/maidan-team";
import { ArrowRight } from "lucide-react-native";
import { Fragment } from "react";
import { Pressable, View } from "react-native";

import { RequestButton } from "../challenge-requests/request-button";
import { Notice } from "../groups/notice";
import type { Slot } from "../home/home-model";
import { useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { Hairline } from "../primitives/hairline";
import { hairline } from "../primitives/hairline-width";
import { Hatch } from "../primitives/hatch";
import { InitialsTile } from "../primitives/initials-tile";
import { NotOnTembaMark } from "../primitives/not-on-temba-mark";
import { ResultMark } from "../primitives/result-mark";
import { Skeleton } from "../primitives/skeleton";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { TeamTile } from "../teams/team-avatars";
import { useColors } from "../theme/theme-provider";
import { SectionHead, SectionPage } from "./section-page";
import { TargetButtons } from "./target-buttons";
import { TeamInvites, type TeamInvite } from "./team-invites";

type Team = NonNullable<MaidanTeamViewModel["team"]>;
type Roster = Team["roster"];
type Others = NonNullable<MaidanTeamViewModel["others"]>;

const BLOCK_GAP = 24;
const TILES_PADDING = 16;
const TILE_DIVIDER_GAP = 14;
const TILE_LABEL_TOP = 5;
const LAST_FIVE = { paddingVertical: 11, paddingHorizontal: 16, gap: 14 };
const LAST_FIVE_MARK = 15;
const LAST_FIVE_MARK_GAP = 3;
const MEMBER_ROW = { paddingVertical: 11, paddingHorizontal: 16, gap: 12 };
const ROW = { paddingVertical: 13, paddingHorizontal: 16, gap: 12 };
const EMPTY_PADDING = 18;
const EMPTY_GAP = 16;
const EMPTY_CREST = 40;
const EMPTY_BAR = 12;

export type MaidanTeamPage =
  | { status: "loading" }
  | { status: "error"; title: string; message: string }
  | { status: "ready"; view: MaidanTeamViewModel };

export type MaidanTeamViewProps = {
  /** The Team's name once it is known; "My team" until then. */
  title: string;
  /** What the section's picture shows, for a screen reader. */
  pictureLabel: string;
  page: MaidanTeamPage;
  /** The Sport context's invites. */
  invites: Slot<readonly TeamInvite[]>;
  /** Why the viewer's other Teams could not be read, when they could not. */
  othersError: string | null;
  acceptingId: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onBack: () => void;
  onRetry: () => void;
  onOpen: (target: MaidanTarget) => void;
  onOpenPlayer: (userId: string) => void;
  onAccept: (inviteId: string) => void;
};

function List({ children }: { children: React.ReactNode }) {
  return (
    <Surface padded={false} radius="card" style={{ overflow: "hidden" }}>
      {children}
    </Surface>
  );
}

/** The record in tiles over the last five results (design 3a). The tiles are read as one sentence. */
function RecordCard({ team }: { team: Team }) {
  const colors = useColors();
  return (
    <List>
      <View
        accessible
        accessibilityLabel={team.recordSpoken}
        style={{ flexDirection: "row", padding: TILES_PADDING }}
      >
        {team.tiles.map((tile, index) => (
          <View
            key={tile.key}
            style={{
              flex: 1,
              minWidth: 0,
              borderStartWidth: index > 0 ? hairline : 0,
              borderStartColor: colors.rule,
              paddingStart: index > 0 ? TILE_DIVIDER_GAP : 0,
            }}
          >
            <Text size="figure" width="expanded" weight="bold">
              {tile.value}
            </Text>
            <Text
              size="eyebrow"
              tone="muted"
              style={{ marginTop: TILE_LABEL_TOP }}
            >
              {tile.label}
            </Text>
          </View>
        ))}
      </View>
      <Hairline />
      <View
        style={{
          ...LAST_FIVE,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text size="meta" tone="muted">
          {team.lastFive.label}
        </Text>
        <View style={{ flexDirection: "row", gap: LAST_FIVE_MARK_GAP }}>
          {team.lastFive.slots.map((slot) => (
            <ResultMark
              key={slot.key}
              variant={slot.variant}
              size={LAST_FIVE_MARK}
            />
          ))}
        </View>
      </View>
    </List>
  );
}

/** The Team page's Roster row without the Captain's controls; the Level stands out as design 3a sets it. */
function RosterRow({
  row,
  onOpenPlayer,
}: {
  row: Roster["rows"][number];
  onOpenPlayer: (userId: string) => void;
}) {
  const colors = useColors();
  const body = (
    <>
      <TeamTile
        initials={row.initials}
        tone={row.isViewer ? "solid" : "outline"}
        size="member"
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text weight="semibold" numberOfLines={1}>
          {row.name}
        </Text>
        {row.line ? (
          <Text size="eyebrow" tone="muted" numberOfLines={1}>
            {row.line}
          </Text>
        ) : null}
        {row.note ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {row.unclaimed ? <NotOnTembaMark /> : null}
            <Text
              size="eyebrow"
              tone="muted"
              numberOfLines={1}
              style={{ flexShrink: 1 }}
            >
              {row.note}
            </Text>
          </View>
        ) : null}
      </View>
      {row.level ? (
        <Text width="expanded" weight="bold" ltr>
          {row.level}
        </Text>
      ) : null}
    </>
  );
  const rowStyle = {
    ...MEMBER_ROW,
    flexDirection: "row" as const,
    alignItems: "center" as const,
  };
  const userId = row.profileUserId;
  if (!userId) {
    return (
      <View
        accessible
        accessibilityLabel={row.accessibilityLabel}
        style={rowStyle}
      >
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={row.accessibilityLabel}
      onPress={() => onOpenPlayer(userId)}
      style={({ pressed }) => [
        rowStyle,
        { backgroundColor: pressed ? colors.wash : colors.paper },
      ]}
    >
      {body}
    </Pressable>
  );
}

/** A row that leads to another page: its words, then the arrow. */
function OpenRow({
  label,
  framed = false,
  onPress,
}: {
  label: string;
  /** Stands on its own, outside a list. */
  framed?: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => [
        {
          ...ROW,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: pressed ? colors.wash : colors.paper,
        },
        framed
          ? {
              borderRadius: radii.card,
              borderWidth: hairline,
              borderColor: colors.rule,
            }
          : null,
      ]}
    >
      <Text weight="semibold" style={{ flexShrink: 1 }}>
        {label}
      </Text>
      <ArrowRight size={sizes.iconRow} color={colors.ink} style={mirrorInRtl} />
    </Pressable>
  );
}

/** The first of the Roster, then the row that opens the Team's own page. */
function RosterPreview({
  roster,
  onOpen,
  onOpenPlayer,
}: {
  roster: Roster;
  onOpen: (target: MaidanTarget) => void;
  onOpenPlayer: (userId: string) => void;
}) {
  return (
    <View>
      <SectionHead title={roster.title} count={roster.count} />
      <List>
        {roster.rows.map((row) => (
          <Fragment key={row.id}>
            <RosterRow row={row} onOpenPlayer={onOpenPlayer} />
            <Hairline />
          </Fragment>
        ))}
        <OpenRow
          label={roster.open.label}
          onPress={() => onOpen(roster.open.target)}
        />
      </List>
    </View>
  );
}

function OtherTeams({
  others,
  onOpen,
}: {
  others: Others;
  onOpen: (target: MaidanTarget) => void;
}) {
  const colors = useColors();
  return (
    <View>
      <SectionHead title={others.title} count={others.count} />
      <List>
        {others.rows.map((team, index) => (
          <Fragment key={team.id}>
            {index > 0 ? <Hairline /> : null}
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={team.accessibilityLabel}
              onPress={() => onOpen(team.target)}
              style={({ pressed }) => ({
                ...ROW,
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: pressed ? colors.wash : colors.paper,
              })}
            >
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <InitialsTile name={team.title} uri={team.imageUrl} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text weight="semibold" numberOfLines={2}>
                  {team.title}
                </Text>
                <Text size="eyebrow" tone="muted">
                  {team.line}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text size="lead" width="expanded" ltr>
                  {team.record.value}
                </Text>
                <Text size="eyebrow" tone="muted">
                  {team.record.label}
                </Text>
              </View>
            </Pressable>
          </Fragment>
        ))}
      </List>
    </View>
  );
}

/** No Team of the sport yet: a hatched row where it will stand, and what to do. */
function NoTeam({
  empty,
}: {
  empty: NonNullable<MaidanTeamViewModel["empty"]>;
}) {
  return (
    <Surface
      padded={false}
      radius="card"
      style={{ padding: EMPTY_PADDING, gap: EMPTY_GAP }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
      >
        <View style={{ width: EMPTY_CREST, height: EMPTY_CREST }}>
          <Hatch radius={radii.md} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={{ height: EMPTY_BAR }}>
            <Hatch />
          </View>
          <View style={{ height: EMPTY_BAR, width: "60%" }}>
            <Hatch />
          </View>
        </View>
      </View>
      <View style={{ gap: 4 }}>
        <Text size="title" weight="semibold" accessibilityRole="header">
          {empty.title}
        </Text>
        <Text tone="muted">{empty.line}</Text>
      </View>
    </Surface>
  );
}

function TeamSkeleton() {
  const m = useMessages();
  return (
    <View
      accessible
      accessibilityLabel={m.mobileChallenge.loadingTeamsA11y}
      accessibilityState={{ busy: true }}
      style={{ gap: BLOCK_GAP }}
    >
      <Skeleton height={118} radius={radii.card} />
      <Skeleton height={46} radius={radii.lg} />
      <Skeleton height={240} radius={radii.card} />
    </View>
  );
}

function Body(props: MaidanTeamViewProps & { view: MaidanTeamViewModel }) {
  const m = useMessages();
  const { view } = props;
  const hasTeam = view.team != null || view.others != null;
  return (
    <>
      {view.team ? (
        <>
          <RecordCard team={view.team} />
          <TargetButtons buttons={view.team.buttons} onOpen={props.onOpen} />
          <RosterPreview
            roster={view.team.roster}
            onOpen={props.onOpen}
            onOpenPlayer={props.onOpenPlayer}
          />
        </>
      ) : null}
      {view.empty ? <NoTeam empty={view.empty} /> : null}
      {props.othersError ? (
        <Notice
          alert
          title={m.team.errorTitle}
          description={props.othersError}
          onRetry={props.onRetry}
        />
      ) : view.others ? (
        <OtherTeams others={view.others} onOpen={props.onOpen} />
      ) : null}
      <TeamInvites
        title={view.invitesTitle}
        invites={props.invites}
        acceptingId={props.acceptingId}
        onAccept={props.onAccept}
        onRetry={props.onRetry}
      />
      {hasTeam ? (
        <OpenRow
          framed
          label={view.create.label}
          onPress={() => props.onOpen(view.create.target)}
        />
      ) : (
        <RequestButton
          size="page"
          label={view.create.label}
          onPress={() => props.onOpen(view.create.target)}
        />
      )}
    </>
  );
}

/**
 * Maidan › My team (design 3a, 7c): the viewer's primary Team cut down to its
 * record, its last five and the first of its Roster, then their other Teams,
 * the invites to answer and the way to another Team.
 */
export function MaidanTeamView(props: MaidanTeamViewProps) {
  const { page } = props;
  return (
    <SectionPage
      section="team"
      title={props.title}
      lead={page.status === "ready" ? page.view.lead : null}
      pictureLabel={props.pictureLabel}
      onBack={props.onBack}
      refreshing={props.refreshing}
      onRefresh={props.onRefresh}
    >
      {page.status === "loading" ? (
        <TeamSkeleton />
      ) : page.status === "error" ? (
        <Notice
          alert
          title={page.title}
          description={page.message}
          onRetry={props.onRetry}
        />
      ) : (
        <Body {...props} view={page.view} />
      )}
    </SectionPage>
  );
}
