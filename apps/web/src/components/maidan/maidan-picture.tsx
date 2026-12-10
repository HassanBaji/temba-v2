import {
  maidanPictureLightRole,
  maidanSectionColours,
  maidanSectionPictures,
  type MaidanPictureSport,
  type MaidanPictureTone,
  type MaidanSectionKey,
} from "@repo/design-tokens/maidan";

import { PictureFrame, PictureShape, roleVariable } from "./picture-frame";

/**
 * A Maidan section's picture (ADR-0126): a band of the section's colour with a
 * drawing on it. The two colours are the same in both schemes; only the light
 * tone follows the theme.
 */
export function MaidanPicture({
  section,
  sport,
  className,
  label,
}: {
  section: MaidanSectionKey;
  sport: MaidanPictureSport;
  className?: string;
  /** Leave out beside a title that names the section: the picture is then decorative. */
  label?: string;
}) {
  const { disc, shade } = maidanSectionColours[section];
  const tones: Record<MaidanPictureTone, string> = {
    disc,
    shade,
    light: roleVariable[maidanPictureLightRole],
  };

  return (
    <PictureFrame
      slot="maidan-picture"
      ground={disc}
      label={label}
      className={className}
    >
      {maidanSectionPictures[section][sport].map((element, index) => (
        <PictureShape
          key={index}
          element={element}
          colour={tones[element.tone]}
        />
      ))}
    </PictureFrame>
  );
}
