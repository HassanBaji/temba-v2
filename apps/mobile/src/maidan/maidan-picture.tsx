import {
  maidanSectionPictures,
  type MaidanPictureElement,
  type MaidanPictureSport,
  type MaidanSectionKey,
} from "@repo/design-tokens/maidan";
import { View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { useColors } from "../theme/theme-provider";
import {
  PICTURE_VIEW_BOX,
  pictureAccessibilityProps,
  pictureShapeProps,
  sectionToneColours,
} from "./maidan-picture-model";

export function PictureShape({
  element,
  colour,
}: {
  element: MaidanPictureElement<string>;
  colour: string;
}) {
  const props = pictureShapeProps(element, colour);
  switch (element.shape) {
    case "circle":
      return <Circle {...props} />;
    case "rect":
      return <Rect {...props} />;
    case "path":
      return <Path {...props} />;
  }
}

/**
 * The band a Maidan picture is drawn in: as wide as its parent, as high as
 * asked, the drawing scaled to cover it and cropped at the edges.
 */
export function PictureBand({
  ground,
  height,
  viewBox = PICTURE_VIEW_BOX,
  accessibilityLabel,
  children,
}: {
  ground: string;
  height: number;
  viewBox?: string;
  accessibilityLabel: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <View
      {...pictureAccessibilityProps(accessibilityLabel)}
      style={{ alignSelf: "stretch", height, backgroundColor: ground }}
    >
      <Svg
        width="100%"
        height={height}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid slice"
      >
        {children}
      </Svg>
    </View>
  );
}

export type MaidanPictureProps = {
  section: MaidanSectionKey;
  sport: MaidanPictureSport;
  height: number;
  /** Leave out where a title beside the picture names the section. */
  accessibilityLabel?: string;
};

/** A Maidan section's picture (ADR-0126), on a ground of the section's colour. */
export function MaidanPicture({
  section,
  sport,
  height,
  accessibilityLabel,
}: MaidanPictureProps) {
  const tones = sectionToneColours(section, useColors());

  return (
    <PictureBand
      ground={tones.disc}
      height={height}
      accessibilityLabel={accessibilityLabel}
    >
      {maidanSectionPictures[section][sport].map((element, index) => (
        <PictureShape
          key={index}
          element={element}
          colour={tones[element.tone]}
        />
      ))}
    </PictureBand>
  );
}
