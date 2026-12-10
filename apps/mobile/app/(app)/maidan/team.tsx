import { Redirect } from "expo-router";

import { MAIDAN_VERSUS_PATH } from "../../../src/maidan/maidan-model";

export default function MaidanTeam() {
  return <Redirect href={`${MAIDAN_VERSUS_PATH}?tab=teams`} />;
}
