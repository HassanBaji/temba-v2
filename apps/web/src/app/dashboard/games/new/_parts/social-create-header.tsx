import { socialWhenValue } from "~/app/dashboard/games/new/_parts/social-when";
import { useLocale, useMessages } from "~/components/locale-provider";
import {
  createSizeValue,
  type CreateTournamentShape,
} from "@repo/domain/create-game-flow";
import {
  createSocialHeaderUnit,
  type CreateSocialWindow,
} from "@repo/domain/create-social-summary";

/**
 * The header of a Social's steps 3 and 4: its size and Court count, then when
 * and where it is played.
 */
export function SocialCreateHeader({
  tournamentShape,
  teamCount,
  venueCourtCount,
  day,
  socialWindow,
  venueName,
}: {
  tournamentShape: CreateTournamentShape;
  teamCount: number;
  venueCourtCount: number;
  day: string;
  socialWindow: CreateSocialWindow | null;
  venueName: string | null;
}) {
  const m = useMessages();
  const locale = useLocale();
  return (
    <>
      <h1 className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-expanded text-[44px] tabular-nums leading-none">
          {createSizeValue(tournamentShape, teamCount)}
        </span>
        <span className="text-dim text-[18px] leading-none">
          {createSocialHeaderUnit(
            { tournamentShape, teamCount, venueCourtCount },
            locale,
          )}
        </span>
      </h1>
      <div className="text-dim text-meta mt-2">
        {socialWindow ? (
          <p>{socialWhenValue({ day, ...socialWindow }, m, locale)}</p>
        ) : null}
        {venueName ? <p>{venueName}</p> : null}
      </div>
    </>
  );
}
