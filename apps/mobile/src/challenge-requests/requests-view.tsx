import { radii, sizes, typeScale } from "@repo/design-tokens";
import type { ChallengeRequestTeamAction } from "@repo/domain/challenge-request";
import type { ChallengeRequestCardView } from "@repo/domain/challenge-request-card";
import type { Sport } from "@repo/domain/sport";
import { ChevronRight } from "lucide-react-native";
import { Fragment } from "react";
import { Pressable, View } from "react-native";

import { Notice } from "../groups/notice";
import { useMessages } from "../i18n/locale-provider";
import { mirrorInRtl } from "../i18n/rtl";
import { SectionHead, SectionPage } from "../maidan/section-page";
import { Hairline } from "../primitives/hairline";
import { Skeleton } from "../primitives/skeleton";
import { Surface } from "../primitives/surface";
import { Text } from "../primitives/text";
import { useColors } from "../theme/theme-provider";
import { RequestButton } from "./request-button";
import { RequestStepper } from "./request-stepper";
import {
  requestAnswerActions,
  requestCardLink,
  requestEarlierLine,
  type RequestCardLink,
} from "./requests-model";

const CARD_PADDING = { paddingVertical: 14, paddingHorizontal: 16 } as const;
const TITLE_GAP = 10;
const DOT = 7;
const SUBLINE_TOP = 3;
const STEPPER_TOP = 11;
const ANSWERS_TOP = 13;
const ANSWERS_GAP = 8;
const FOOTNOTE_TOP = 10;
const LINK_TOP = 8;
const WITHDRAW_HEIGHT = 36;
const WITHDRAW_SLOP = (sizes.touchTarget - WITHDRAW_HEIGHT) / 2;
const NOTE_GAP = 4;
const NO_TEAM_GAP = 14;
const LOADING_GAP = 24;

export type RequestsViewProps = {
  /** The Sport context: the requests listed are this sport's. */
  sport: Sport;
  status: "loading" | "error" | "ready";
  errorMessage: string | null;
  /** False when the viewer acts for no Team of the sport. */
  acts: boolean;
  open: readonly ChallengeRequestCardView[];
  earlier: readonly ChallengeRequestCardView[];
  /** The request whose new time is being accepted. */
  acceptingId: string | null;
  /** An answer or a withdrawal is on its way: the cards wait for it. */
  busy: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onRetry: () => void;
  onBack: () => void;
  onRequest: () => void;
  onMyTeam: () => void;
  onOpen: (link: RequestCardLink) => void;
  onAction: (
    view: ChallengeRequestCardView,
    action: ChallengeRequestTeamAction,
  ) => void;
};

type CardHandlers = Pick<
  RequestsViewProps,
  "acceptingId" | "busy" | "onOpen" | "onAction"
>;

function List({ children }: { children: React.ReactNode }) {
  return (
    <Surface padded={false} radius="card" style={{ overflow: "hidden" }}>
      {children}
    </Surface>
  );
}

/** The title with the dot of a suggestion to answer, or when the Team asked, at the row's end. */
function TitleRow({ view }: { view: ChallengeRequestCardView }) {
  const colors = useColors();
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: view.needsAnswer ? "flex-start" : "baseline",
        gap: TITLE_GAP,
      }}
    >
      <Text weight="semibold" style={{ flexShrink: 1 }}>
        {view.title}
      </Text>
      {view.needsAnswer ? (
        <View
          style={{
            width: DOT,
            height: DOT,
            borderRadius: DOT / 2,
            marginTop: (typeScale.body.lineHeight - DOT) / 2,
            backgroundColor: colors.ink,
          }}
        />
      ) : view.timeLabel ? (
        <Text size="eyebrow" tone="muted">
          {view.timeLabel}
        </Text>
      ) : null}
    </View>
  );
}

function CardLines({ view }: { view: ChallengeRequestCardView }) {
  return (
    <>
      <TitleRow view={view} />
      <Text size="eyebrow" tone="muted" style={{ marginTop: SUBLINE_TOP }}>
        {view.subline}
      </Text>
      {view.steps ? (
        <View style={{ marginTop: STEPPER_TOP }}>
          <RequestStepper steps={view.steps} />
        </View>
      ) : null}
      {view.footnote ? (
        <Text size="eyebrow" tone="muted" style={{ marginTop: FOOTNOTE_TOP }}>
          {view.footnote}
        </Text>
      ) : null}
    </>
  );
}

/** A card that opens its Challenge or its Game: the lines, then where it goes with a chevron. */
function LinkedCard({
  view,
  link,
  quiet,
  onOpen,
}: {
  view: ChallengeRequestCardView;
  link: RequestCardLink;
  quiet: boolean;
  onOpen: (link: RequestCardLink) => void;
}) {
  const copy = useMessages().challengeRequest.card;
  const colors = useColors();
  const opens = link.kind === "game" ? copy.viewGame : copy.openChallenge;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={view.accessibilityLabel}
      accessibilityHint={opens}
      onPress={() => onOpen(link)}
      style={({ pressed }) => ({
        ...CARD_PADDING,
        backgroundColor: pressed ? colors.wash : colors.paper,
      })}
    >
      {quiet ? <EarlierLines view={view} /> : <CardLines view={view} />}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
          marginTop: LINK_TOP,
        }}
      >
        <Text size="meta" weight="semibold">
          {opens}
        </Text>
        <ChevronRight
          size={sizes.iconRow}
          color={colors.ink}
          style={mirrorInRtl}
        />
      </View>
    </Pressable>
  );
}

/**
 * One open request (design 3c): what is asked and where it stands, then the
 * two answers to a suggestion or the line on what happens next. A request on
 * the board is a button to its Challenge.
 */
function OpenCard({
  view,
  acceptingId,
  busy,
  onOpen,
  onAction,
}: { view: ChallengeRequestCardView } & CardHandlers) {
  const copy = useMessages().challengeRequest.card;
  const link = requestCardLink(view);
  if (link) {
    return <LinkedCard view={view} link={link} quiet={false} onOpen={onOpen} />;
  }
  const answers = requestAnswerActions(view.actions);
  return (
    <View style={CARD_PADDING}>
      <View accessible accessibilityLabel={view.accessibilityLabel}>
        <CardLines view={view} />
      </View>
      {answers.length > 0 ? (
        <View
          style={{
            flexDirection: "row",
            gap: ANSWERS_GAP,
            marginTop: ANSWERS_TOP,
          }}
        >
          {answers.map((action) => (
            <View key={action} style={{ flex: 1, minWidth: 0 }}>
              <RequestButton
                size="card"
                variant={action === "accept_suggestion" ? "solid" : "outline"}
                label={copy.actions[action]}
                pending={
                  action === "accept_suggestion" && acceptingId === view.id
                }
                disabled={busy}
                onPress={() => onAction(view, action)}
              />
            </View>
          ))}
        </View>
      ) : null}
      {view.actions.includes("withdraw") ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          hitSlop={{ top: WITHDRAW_SLOP, bottom: WITHDRAW_SLOP }}
          onPress={() => onAction(view, "withdraw")}
          style={({ pressed }) => ({
            alignSelf: "flex-start",
            height: WITHDRAW_HEIGHT,
            justifyContent: "center",
            marginTop: 2,
            marginBottom: -(WITHDRAW_HEIGHT - typeScale.meta.lineHeight) / 2,
            opacity: busy ? 0.5 : pressed ? 0.6 : 1,
          })}
        >
          <Text size="meta" weight="medium" tone="muted">
            {copy.actions.withdraw}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function EarlierLines({ view }: { view: ChallengeRequestCardView }) {
  const line = requestEarlierLine(view);
  return (
    <>
      <Text weight="medium">{view.title}</Text>
      <Text size="eyebrow" tone="muted" style={{ marginTop: SUBLINE_TOP }}>
        {view.subline}
      </Text>
      {line ? (
        <Text size="eyebrow" tone="muted" style={{ marginTop: SUBLINE_TOP }}>
          {line}
        </Text>
      ) : null}
    </>
  );
}

/** A request that is over: what was asked and how it ended. One that became a Game opens it. */
function EarlierRow({
  view,
  onOpen,
}: {
  view: ChallengeRequestCardView;
  onOpen: (link: RequestCardLink) => void;
}) {
  const link = requestCardLink(view);
  if (link) {
    return <LinkedCard view={view} link={link} quiet onOpen={onOpen} />;
  }
  return (
    <View
      accessible
      accessibilityLabel={view.accessibilityLabel}
      style={CARD_PADDING}
    >
      <EarlierLines view={view} />
    </View>
  );
}

function Note({ title, copy }: { title: string; copy: string }) {
  return (
    <View style={{ gap: NOTE_GAP }}>
      <Text size="title" weight="semibold" accessibilityRole="header">
        {title}
      </Text>
      <Text size="meta" tone="muted">
        {copy}
      </Text>
    </View>
  );
}

function Body(props: RequestsViewProps) {
  const m = useMessages();
  const copy = m.challengeRequest.page;
  const form = m.challengeRequest.form;
  const { open, earlier } = props;

  if (props.status === "loading") {
    return (
      <View
        accessibilityLabel={m.mobileChallengeRequest.loadingA11y}
        style={{ gap: LOADING_GAP }}
      >
        <Skeleton height={46} radius={radii.lg} />
        <Skeleton height={220} radius={radii.card} />
      </View>
    );
  }
  if (props.status === "error") {
    return (
      <Notice
        alert
        title={copy.errorTitle}
        description={props.errorMessage ?? ""}
        onRetry={props.onRetry}
      />
    );
  }
  if (!props.acts) {
    return (
      <View style={{ gap: NO_TEAM_GAP }}>
        <Note title={form.noTeamsTitle} copy={form.noTeamsCopy} />
        <RequestButton
          size="page"
          label={m.maidan.sections.team.title[props.sport]}
          onPress={props.onMyTeam}
        />
      </View>
    );
  }
  return (
    <>
      <RequestButton
        size="page"
        label={copy.request}
        onPress={props.onRequest}
      />
      {open.length === 0 && earlier.length === 0 ? (
        <Note title={copy.emptyTitle} copy={copy.emptyCopy} />
      ) : null}
      {open.length > 0 ? (
        <View>
          <SectionHead title={copy.openTitle} count={open.length} />
          <List>
            {open.map((view, index) => (
              <Fragment key={view.id}>
                {index > 0 ? <Hairline /> : null}
                <OpenCard
                  view={view}
                  acceptingId={props.acceptingId}
                  busy={props.busy}
                  onOpen={props.onOpen}
                  onAction={props.onAction}
                />
              </Fragment>
            ))}
          </List>
        </View>
      ) : null}
      {earlier.length > 0 ? (
        <View>
          <SectionHead title={copy.earlierTitle} />
          <List>
            {earlier.map((view, index) => (
              <Fragment key={view.id}>
                {index > 0 ? <Hairline /> : null}
                <EarlierRow view={view} onOpen={props.onOpen} />
              </Fragment>
            ))}
          </List>
        </View>
      ) : null}
    </>
  );
}

/**
 * Maidan › Requests (design 3c): the way to ask, the requests still open with
 * where each stands, and the ones that are over.
 */
export function RequestsView(props: RequestsViewProps) {
  const m = useMessages();
  const copy = m.challengeRequest.page;
  return (
    <SectionPage
      section="requests"
      title={copy.title}
      lead={copy.lead[props.sport]}
      pictureLabel={m.maidan.sections.requests.picture}
      onBack={props.onBack}
      refreshing={props.refreshing}
      onRefresh={props.onRefresh}
    >
      <Body {...props} />
    </SectionPage>
  );
}
