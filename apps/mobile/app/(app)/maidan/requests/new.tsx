import { useLocalSearchParams } from "expo-router";

import { RequestFormScreen } from "../../../../src/challenge-requests/request-form-screen";
import { requestFormParams } from "../../../../src/challenge-requests/requests-model";

export default function NewChallengeRequest() {
  const { teamId, rematchTeamId } = requestFormParams(
    useLocalSearchParams<{ team?: string; rematch?: string }>(),
  );
  return <RequestFormScreen teamId={teamId} rematchTeamId={rematchTeamId} />;
}
