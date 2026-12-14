"use client";

import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { toast } from "sonner";

import { NoTeamsNotice } from "~/components/challenge-requests/no-teams-notice";
import {
  RequestFormFields,
  RequestFormFrame,
} from "~/components/challenge-requests/request-form";
import { requestFormParams } from "~/components/challenge-requests/request-form-model";
import { RequestFormHeader } from "~/components/challenge-requests/request-form-parts";
import { RequestReview } from "~/components/challenge-requests/request-review";
import { ErrorState } from "~/components/common/error-state";
import { DetailPageSkeleton } from "~/components/common/page-skeleton";
import { DashboardShell } from "~/components/dashboard-shell";
import { useLocale, useMessages } from "~/components/locale-provider";
import {
  useEnterSport,
  useSportContext,
} from "~/components/sport-context/sport-context-provider";
import { MAIDAN_REQUESTS_HREF } from "~/lib/maidan-paths";
import {
  initialRequestForm,
  requestFormInput,
  requestFormProblems,
  requestNudgeView,
  requestReviewView,
  requestTeamChoices,
  type RequestFormState,
} from "@repo/domain/challenge-request-form";
import { api } from "~/trpc/react";

/**
 * Maidan › Requests › Request a challenge: a Team asks Temba for a time and a
 * place, reviews it, and sends it. A link may name the Team (`?team=`); a
 * Rematch (`?rematch=`) opens filled in from the Team played.
 */
export default function NewRequestPage({
  searchParams,
}: {
  searchParams: Promise<{
    team?: string | string[];
    rematch?: string | string[];
  }>;
}) {
  const { teamId, rematchTeamId } = requestFormParams(use(searchParams));
  const m = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const utils = api.useUtils();
  const { sport, ready } = useSportContext();
  const copy = m.challengeRequest.form;

  const options = api.challengeRequests.listCreateOptions.useQuery();
  const [state, setState] = useState<RequestFormState | null>(null);
  // The clock the days, the starts and the problems are read at: each send
  // attempt reads it again, so a start that slipped inside the lead time shows.
  const [now, setNow] = useState(() => new Date());
  const [attempted, setAttempted] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  if (state == null && ready && options.data) {
    setState(
      initialRequestForm(options.data, { sport, teamId, rematchTeamId }),
    );
  }
  useEnterSport(state?.sport);

  const create = api.challengeRequests.create.useMutation({
    onSuccess: async () => {
      toast.success(copy.sent);
      void utils.challengeRequests.listCreateOptions.invalidate();
      await Promise.all([
        utils.challengeRequests.listMine.invalidate(),
        utils.maidan.hub.invalidate(),
      ]);
      router.replace(MAIDAN_REQUESTS_HREF);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  function frame(children: React.ReactNode) {
    return (
      <DashboardShell width="content" hidePageHeader hideMobileTopBar>
        <RequestFormFrame>{children}</RequestFormFrame>
      </DashboardShell>
    );
  }

  if (options.error) {
    return frame(
      <>
        <RequestFormHeader title={copy.title} />
        <div className="pt-[22px]">
          <ErrorState
            headingLevel={2}
            title={copy.errorTitle}
            error={options.error}
            onRetry={() => {
              void options.refetch();
            }}
          />
        </div>
      </>,
    );
  }
  if (!options.data || !state) {
    return frame(
      <>
        <RequestFormHeader title={copy.title} />
        <div className="pt-[22px]">
          <DetailPageSkeleton />
        </div>
      </>,
    );
  }
  const data = options.data;
  const current = state;
  if (requestTeamChoices(current, data, locale).length === 0) {
    return frame(
      <>
        <RequestFormHeader title={copy.title} />
        <div className="pt-[22px]">
          <NoTeamsNotice sport={current.sport} />
        </div>
      </>,
    );
  }

  /** True when nothing stops the request at this moment; otherwise the form shows what does. */
  function passes(at: Date) {
    setNow(at);
    if (
      Object.keys(requestFormProblems(current, data, at, locale)).length === 0
    ) {
      return true;
    }
    setAttempted(true);
    setFailedAttempts((count) => count + 1);
    setReviewing(false);
    return false;
  }

  function onReview() {
    if (!passes(new Date())) {
      return;
    }
    create.reset();
    setReviewing(true);
    window.scrollTo({ top: 0 });
  }

  function onSend() {
    const input = requestFormInput(current);
    if (passes(new Date()) && input) {
      create.mutate(input);
    }
  }

  if (reviewing) {
    return frame(
      <RequestReview
        rows={requestReviewView(current, data, locale).rows}
        nudge={requestNudgeView(current, data, locale)}
        onNudge={(nudgeTeamId) => setState({ ...current, nudgeTeamId })}
        error={create.error?.message ?? null}
        pending={create.isPending}
        onEdit={() => setReviewing(false)}
        onSend={onSend}
      />,
    );
  }

  return frame(
    <RequestFormFields
      options={data}
      state={current}
      problems={
        attempted ? requestFormProblems(current, data, now, locale) : {}
      }
      failedAttempts={failedAttempts}
      now={now}
      onChange={setState}
      onReview={onReview}
    />,
  );
}
