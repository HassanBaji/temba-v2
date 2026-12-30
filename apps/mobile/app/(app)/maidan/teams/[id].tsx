import { useLocalSearchParams } from "expo-router";

import { TeamHomeScreen } from "../../../../src/teams/team-home-screen";

export default function TeamHome() {
  const { id, invite } = useLocalSearchParams<{
    id: string;
    invite?: string;
  }>();
  return <TeamHomeScreen teamId={id} inviteOnOpen={invite === "1"} />;
}
