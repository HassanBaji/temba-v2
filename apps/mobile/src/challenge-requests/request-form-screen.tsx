import { radii } from "@repo/design-tokens";
import { challengeLevelTap } from "@repo/domain/challenge-form";
import {
  initialRequestForm,
  requestFormInput,
  requestFormProblems,
  requestFormWithTeam,
  requestNudgeView,
  requestReviewView,
  requestTeamChoices,
  type RequestFormProblems,
  type RequestFormState,
} from "@repo/domain/challenge-request-form";
import { useRouter } from "expo-router";
import { useMemo, useRef, useState } from "react";
import { View, type ScrollView } from "react-native";

import { Notice } from "../groups/notice";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { MAIDAN_REQUESTS_PATH, MAIDAN_TEAM_PATH } from "../maidan/maidan-model";
import { Screen } from "../primitives/screen";
import { useLeaveScreen } from "../primitives/screen-header";
import { Skeleton } from "../primitives/skeleton";
import { Text } from "../primitives/text";
import { useToast } from "../primitives/toast";
import {
  useEnterSport,
  useSportContext,
} from "../sport-context/sport-context-provider";
import { api } from "../trpc/react";
import { RequestButton } from "./request-button";
import { RequestFormHeader } from "./request-form-parts";
import { RequestForm, RequestReview } from "./request-form-view";
import { RequestWhenSheet, type RequestWhenStep } from "./request-when-sheet";

const SECONDARY_WIDTH = 104;
const NO_PROBLEMS: RequestFormProblems = {};

/** The footer's way back out: Cancel on the form, Edit on the review. */
function FooterSecondary({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <View style={{ width: SECONDARY_WIDTH }}>
      <RequestButton
        size="page"
        variant="outline"
        label={label}
        onPress={onPress}
      />
    </View>
  );
}

/**
 * The request form, then its review, on one route: a Team asks Temba for a
 * Versus game at one Venue and one start. A link may name the Team; a Rematch
 * opens filled in from the Team played.
 */
export function RequestFormScreen({
  teamId = null,
  rematchTeamId = null,
}: {
  teamId?: string | null;
  rematchTeamId?: string | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const m = useMessages();
  const locale = useLocale();
  const utils = api.useUtils();
  const { sport } = useSportContext();
  const leave = useLeaveScreen(MAIDAN_REQUESTS_PATH);
  const scrollRef = useRef<ScrollView>(null);
  const now = useMemo(() => new Date(), []);
  const options = api.challengeRequests.listCreateOptions.useQuery();
  const [state, setState] = useState<RequestFormState | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [whenStep, setWhenStep] = useState<RequestWhenStep | null>(null);
  if (state == null && options.data) {
    setState(
      initialRequestForm(options.data, { sport, teamId, rematchTeamId }),
    );
  }
  useEnterSport(state?.sport);
  const copy = m.challengeRequest.form;

  const create = api.challengeRequests.create.useMutation({
    onSuccess: async () => {
      toast.show(copy.sent);
      await Promise.all([
        utils.challengeRequests.listMine.invalidate(),
        utils.challengeRequests.listCreateOptions.invalidate(),
        utils.maidan.hub.invalidate(),
      ]);
      router.dismissTo(MAIDAN_REQUESTS_PATH);
    },
    onError: (error) => {
      setFormError(error.message);
      void utils.challengeRequests.listCreateOptions.invalidate();
    },
  });

  const header = <RequestFormHeader title={copy.title} onBack={leave} />;
  if (options.isLoading) {
    return (
      <Screen>
        {header}
        <View accessibilityLabel={m.mobileChallengeRequest.loadingFormA11y}>
          <Skeleton height={240} radius={radii.surface} />
        </View>
      </Screen>
    );
  }
  if (!options.data || !state) {
    return (
      <Screen>
        {header}
        <Notice
          alert
          title={copy.errorTitle}
          description={options.error?.message ?? ""}
          onRetry={() => void options.refetch()}
        />
      </Screen>
    );
  }

  const data = options.data;
  const current = state;
  if (requestTeamChoices(current, data, locale).length === 0) {
    return (
      <Screen>
        {header}
        <View style={{ gap: 8 }}>
          <Text size="title" weight="semibold" accessibilityRole="header">
            {copy.noTeamsTitle}
          </Text>
          <Text tone="muted">{copy.noTeamsCopy}</Text>
        </View>
        <RequestButton
          size="page"
          label={m.maidan.sections.team.title[current.sport]}
          onPress={() => router.dismissTo(MAIDAN_TEAM_PATH)}
        />
      </Screen>
    );
  }

  const update = (patch: Partial<RequestFormState>) =>
    setState((previous) => (previous ? { ...previous, ...patch } : previous));

  function toTop() {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  function backToForm() {
    setReviewing(false);
    toTop();
  }

  function openReview() {
    setFormError(null);
    setAttempted(true);
    const problems = requestFormProblems(current, data, new Date(), locale);
    if (Object.keys(problems).length === 0) {
      setReviewing(true);
    }
    toTop();
  }

  function send() {
    const input = requestFormInput(current);
    const problems = requestFormProblems(current, data, new Date(), locale);
    if (!input || Object.keys(problems).length > 0) {
      backToForm();
      return;
    }
    setFormError(null);
    create.mutate(input);
  }

  if (reviewing) {
    return (
      <Screen
        scrollRef={scrollRef}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <RequestButton
                size="page"
                label={copy.submit}
                pending={create.isPending}
                onPress={send}
              />
            </View>
            <FooterSecondary label={copy.edit} onPress={backToForm} />
          </>
        }
      >
        <RequestReview
          rows={requestReviewView(current, data, locale).rows}
          nudge={requestNudgeView(current, data, locale)}
          onNudge={(nudgeTeamId) => update({ nudgeTeamId })}
          formError={formError}
          onBack={backToForm}
        />
      </Screen>
    );
  }

  return (
    <>
      <Screen
        scrollRef={scrollRef}
        footer={
          <>
            <View style={{ flex: 1 }}>
              <RequestButton
                size="page"
                label={copy.review}
                onPress={openReview}
              />
            </View>
            <FooterSecondary label={m.common.cancel} onPress={leave} />
          </>
        }
      >
        <RequestForm
          options={data}
          state={current}
          problems={
            attempted
              ? requestFormProblems(current, data, new Date(), locale)
              : NO_PROBLEMS
          }
          onBack={leave}
          onTeam={(id) =>
            setState((previous) =>
              previous ? requestFormWithTeam(previous, data, id) : previous,
            )
          }
          onSideSize={(sideSize) => update({ sideSize })}
          onVenue={(venueId) => update({ venueId })}
          onWhen={() => setWhenStep(current.date ? "time" : "day")}
          onLevel={(band) => update(challengeLevelTap(current, band))}
          onNote={(note) => update({ note })}
        />
      </Screen>
      <RequestWhenSheet
        step={whenStep}
        now={now}
        state={current}
        options={data}
        onDay={(date) => {
          update({ date });
          setWhenStep("time");
        }}
        onTime={(time) => {
          update({ time });
          setWhenStep(null);
        }}
        onChangeDay={() => setWhenStep("day")}
        onClose={() => setWhenStep(null)}
      />
    </>
  );
}
