import { Redirect } from "expo-router";

import { MaidanPicturesScreen } from "../../../../src/maidan/maidan-pictures-screen";

export default function MaidanPictures() {
  if (!__DEV__) {
    return <Redirect href="/profile" />;
  }
  return <MaidanPicturesScreen />;
}
