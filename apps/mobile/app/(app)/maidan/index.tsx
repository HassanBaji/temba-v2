import { Redirect } from "expo-router";

import { MAIDAN_VERSUS_PATH } from "../../../src/maidan/maidan-model";

export default function Maidan() {
  return <Redirect href={MAIDAN_VERSUS_PATH} />;
}
