"use client";

import {
  postedAcceptView,
  type PostedAcceptInput,
} from "@repo/domain/challenge-accept";
import {
  challengeCardView,
  type ChallengeCardInput,
} from "@repo/domain/challenge-card";
import type { ChallengeRequestRowInput } from "@repo/domain/challenge-request";
import {
  challengeRequestCardView,
  groupMyRequests,
  groupOperatorQueue,
  operatorRequestRowView,
} from "@repo/domain/challenge-request-card";
import {
  requestFormProblems,
  requestNudgeView,
  requestReviewView,
  type RequestFormState,
} from "@repo/domain/challenge-request-form";
import type { Sport } from "@repo/domain/sport";
import { useState, type ReactNode } from "react";

import { NoTeamsNotice } from "~/components/challenge-requests/no-teams-notice";
import {
  DeclineForm,
  PostForm,
  SuggestForm,
} from "~/components/challenge-requests/operator-dialogs";
import { OperatorQueue } from "~/components/challenge-requests/operator-queue";
import { RequestFormFields } from "~/components/challenge-requests/request-form";
import { RequestFormHeader } from "~/components/challenge-requests/request-form-parts";
import { RequestReview } from "~/components/challenge-requests/request-review";
import {
  RequestsBody,
  RequestsSkeleton,
} from "~/components/challenge-requests/requests-view";
import { ChallengeCard } from "~/components/challenges/challenge-card";
import {
  ChallengeConfirmedDetail,
  ChallengeOpenDetail,
  type ChallengeDetailInput,
} from "~/components/challenges/challenge-detail-view";
import { PostedAcceptPanel } from "~/components/challenges/challenge-posted-accept-dialog";
import { useLocale, useMessages } from "~/components/locale-provider";
import { SectionPage } from "~/components/maidan/section-page";
import { cn } from "~/lib/utils";

import {
  acceptBlocked,
  acceptedDetail,
  acceptedGame,
  acceptNoTeam,
  acceptOneTeam,
  acceptTwoTeams,
  declineRequest,
  footballForm,
  footballRequests,
  formOptions,
  operatorRequests,
  operatorVenues,
  padelForm,
  padelRequests,
  postedCard,
  postedDetail,
  postedDetailBlocked,
  postedDetailNoTeam,
  postedDetailOwner,
  postRequest,
  preferenceCard,
  rematchForm,
  REQUESTS_PREVIEW_NOW,
  suggestRequest,
} from "./fixtures";

const NOW = REQUESTS_PREVIEW_NOW;
const ROW = "flex flex-wrap items-start gap-10";
/** A phone's page: the gutter of a narrow window, whatever the window is. */
const FRAME =
  "border-rule bg-background text-foreground rounded-card border px-4 pb-6 md:pt-6";

type Scheme = "dark";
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

function Page({ children, scheme }: { children: ReactNode; scheme?: Scheme }) {
  return <div className={cn(scheme, FRAME)}>{children}</div>;
}

function RequestsScreen({
  id,
  title,
  sport,
  rows = [],
  acts = true,
  loading = false,
  scheme,
}: {
  id: string;
  title: string;
  sport: Sport;
  rows?: readonly ChallengeRequestRowInput[];
  acts?: boolean;
  loading?: boolean;
  scheme?: Scheme;
}) {
  const m = useMessages();
  const locale = useLocale();
  const copy = m.challengeRequest.page;
  const { open, earlier } = groupMyRequests(rows, NOW);
  const view = (row: ChallengeRequestRowInput) =>
    challengeRequestCardView(row, NOW, locale);
  return (
    <Screen id={id} title={title}>
      <Page scheme={scheme}>
        <SectionPage
          section="requests"
          sport={sport}
          title={copy.title}
          lead={copy.lead[sport]}
          pictureLabel={m.maidan.sections.requests.picture}
        >
          {loading ? (
            <RequestsSkeleton />
          ) : (
            <RequestsBody
              sport={sport}
              acts={acts}
              open={open.map(view)}
              earlier={earlier.map(view)}
              acceptingId={null}
              busy={false}
              onAction={noop}
            />
          )}
        </SectionPage>
      </Page>
    </Screen>
  );
}

/** The form holds its own state, so a field can be filled in and its problem seen to go. */
function FormScreen({
  id,
  title,
  initial,
  attempted = false,
}: {
  id: string;
  title: string;
  initial: RequestFormState;
  attempted?: boolean;
}) {
  const locale = useLocale();
  const [state, setState] = useState(initial);
  return (
    <Screen id={id} title={title}>
      <Page>
        <RequestFormFields
          options={formOptions}
          state={state}
          problems={
            attempted
              ? requestFormProblems(state, formOptions, NOW, locale)
              : {}
          }
          now={NOW}
          onChange={setState}
          onReview={noop}
        />
      </Page>
    </Screen>
  );
}

function ReviewScreen({
  id,
  title,
  initial,
}: {
  id: string;
  title: string;
  initial: RequestFormState;
}) {
  const locale = useLocale();
  const [state, setState] = useState(initial);
  return (
    <Screen id={id} title={title}>
      <Page>
        <RequestReview
          rows={requestReviewView(state, formOptions, locale).rows}
          nudge={requestNudgeView(state, formOptions, locale)}
          onNudge={(nudgeTeamId) => setState({ ...state, nudgeTeamId })}
          error={null}
          pending={false}
          onEdit={noop}
          onSend={noop}
        />
      </Page>
    </Screen>
  );
}

function CardScreen({
  id,
  title,
  card,
}: {
  id: string;
  title: string;
  card: ChallengeCardInput;
}) {
  const locale = useLocale();
  return (
    <Screen id={id} title={title}>
      <div className="border-rule bg-paper overflow-hidden rounded-xl border">
        <ChallengeCard card={challengeCardView(card, locale, NOW)} />
      </div>
    </Screen>
  );
}

/**
 * A posted Challenge's own page, still open, as the viewer the fixture
 * describes reads it. Below `lg` the page pins Accept to the window; the
 * transform makes this frame the box it is pinned to, so each state keeps its
 * own bar.
 */
function DetailScreen({
  id,
  title,
  data,
  scheme,
}: {
  id: string;
  title: string;
  data: ChallengeDetailInput;
  scheme?: Scheme;
}) {
  return (
    <Screen id={id} title={title}>
      <div
        className={cn(
          scheme,
          FRAME,
          "relative overflow-hidden [transform:translateZ(0)]",
        )}
      >
        <ChallengeOpenDetail
          data={data}
          now={NOW}
          withdrawingProposalId={null}
          onAccept={noop}
          onChangeProposal={noop}
          onWithdrawProposal={noop}
          onConfirmProposal={noop}
          onDeclineProposal={noop}
          onWithdraw={noop}
        />
      </div>
    </Screen>
  );
}

/** The Accept sheet without its dialog: the title and the line under it are drawn as the dialog draws them. */
function AcceptScreen({
  id,
  title,
  card,
}: {
  id: string;
  title: string;
  card: PostedAcceptInput;
}) {
  const locale = useLocale();
  const [picked, setPicked] = useState<string | null>(null);
  const view = postedAcceptView(card, locale);
  if (!view) {
    return null;
  }
  return (
    <Screen id={id} title={title}>
      <div className="border-rule bg-sheet rounded-card flex flex-col overflow-hidden border">
        <div className="px-[22px] pt-[22px]">
          <h3 className="font-expanded text-[30px] leading-none">
            {view.title}
          </h3>
          <p className="text-meta text-muted-foreground mt-2 leading-normal">
            {view.description}
          </p>
        </div>
        <PostedAcceptPanel
          view={view}
          teamId={picked ?? view.defaultTeamId}
          onTeam={setPicked}
          onConfirm={noop}
        />
      </div>
    </Screen>
  );
}

/** An Operator dialog without its overlay: the heading as the dialog draws it, then the form. */
function DialogScreen({
  id,
  title,
  heading,
  description,
  children,
}: {
  id: string;
  title: string;
  heading: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Screen id={id} title={title}>
      <div className="border-rule bg-sheet rounded-card flex flex-col border md:gap-4 md:p-6">
        <div className="flex flex-col gap-2 p-4 md:p-0">
          <h3 className="text-title font-semibold leading-none">{heading}</h3>
          {description ? (
            <p className="text-body text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {children}
      </div>
    </Screen>
  );
}

/**
 * Maidan › Requests, the request form, the posted Challenge on the board, on
 * its own page and in its Accept sheet, and the Operator queue, every state
 * drawn from fixtures through the view functions the pages use.
 */
export function RequestsPreviews() {
  const m = useMessages();
  const locale = useLocale();
  const t = m.webChallengeRequest.preview;
  const form = m.challengeRequest.form;
  const operator = m.challengeRequest.operator;
  const answering = (row: ChallengeRequestRowInput) => ({
    row,
    view: operatorRequestRowView(row, NOW, locale),
  });
  const sections = groupOperatorQueue(operatorRequests, NOW, locale).map(
    (section) => ({
      ...section,
      rows: section.rows.map((row) => operatorRequestRowView(row, NOW, locale)),
    }),
  );
  return (
    <div className="flex flex-col gap-16">
      <div className={ROW}>
        <RequestsScreen
          id="requests"
          title={t.requests}
          sport="football"
          rows={footballRequests}
        />
        <RequestsScreen
          id="requests-dark"
          title={t.requestsDark}
          sport="football"
          rows={footballRequests}
          scheme="dark"
        />
        <RequestsScreen
          id="requests-padel"
          title={t.requestsPadel}
          sport="padel"
          rows={padelRequests}
        />
        <RequestsScreen
          id="requests-empty"
          title={t.requestsEmpty}
          sport="football"
        />
        <RequestsScreen
          id="requests-no-team"
          title={t.requestsNoTeam}
          sport="padel"
          acts={false}
        />
        <RequestsScreen
          id="requests-loading"
          title={t.requestsLoading}
          sport="football"
          loading
        />
      </div>

      <div className={ROW}>
        <FormScreen id="form" title={t.form} initial={footballForm} attempted />
        <ReviewScreen id="review" title={t.review} initial={rematchForm} />
        <FormScreen id="form-padel" title={t.formPadel} initial={padelForm} />
        <Screen id="form-no-teams" title={t.formNoTeams}>
          <Page>
            <RequestFormHeader title={form.title} />
            <div className="pt-[22px]">
              <NoTeamsNotice sport="football" />
            </div>
          </Page>
        </Screen>
      </div>

      <div className={ROW}>
        <CardScreen id="card-posted" title={t.cardPosted} card={postedCard} />
        <CardScreen
          id="card-preference"
          title={t.cardPreference}
          card={preferenceCard}
        />
      </div>

      <div className={ROW}>
        <DetailScreen id="detail" title={t.detail} data={postedDetail} />
        <DetailScreen
          id="detail-dark"
          title={t.detailDark}
          data={postedDetail}
          scheme="dark"
        />
        <DetailScreen
          id="detail-blocked"
          title={t.detailBlocked}
          data={postedDetailBlocked}
        />
        <DetailScreen
          id="detail-no-team"
          title={t.detailNoTeam}
          data={postedDetailNoTeam}
        />
        <DetailScreen
          id="detail-owner"
          title={t.detailOwner}
          data={postedDetailOwner}
        />
        <Screen id="detail-accepted" title={t.detailAccepted}>
          <Page>
            <ChallengeConfirmedDetail
              data={acceptedDetail}
              game={acceptedGame}
              now={NOW}
            />
          </Page>
        </Screen>
      </div>

      <div className={ROW}>
        <AcceptScreen
          id="accept-one"
          title={t.acceptOne}
          card={acceptOneTeam}
        />
        <AcceptScreen
          id="accept-pick"
          title={t.acceptPick}
          card={acceptTwoTeams}
        />
        <AcceptScreen
          id="accept-blocked"
          title={t.acceptBlocked}
          card={acceptBlocked}
        />
        <AcceptScreen
          id="accept-no-team"
          title={t.acceptNoTeam}
          card={acceptNoTeam}
        />
      </div>

      <div className={ROW}>
        <Screen id="queue" title={t.queue}>
          <OperatorQueue
            sections={sections}
            agreeingId={null}
            busy={false}
            onAction={noop}
          />
        </Screen>
        <DialogScreen
          id="suggest"
          title={t.suggest}
          heading={operator.suggest.title}
          description={operator.suggest.description}
        >
          <SuggestForm
            request={answering(suggestRequest)}
            venues={operatorVenues}
            now={NOW}
            onSubmit={noop}
          />
        </DialogScreen>
        <DialogScreen
          id="post"
          title={t.post}
          heading={operator.post.title}
          description={operator.post.description}
        >
          <PostForm
            request={answering(postRequest)}
            venues={operatorVenues}
            onSubmit={noop}
          />
        </DialogScreen>
        <DialogScreen
          id="decline"
          title={t.decline}
          heading={operator.decline.title}
        >
          <DeclineForm request={answering(declineRequest)} onSubmit={noop} />
        </DialogScreen>
      </div>
    </div>
  );
}
