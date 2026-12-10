import type { Locale } from "@repo/i18n/locale";
import { messagesFor } from "@repo/i18n/messages";

import type { GroupMemberTierCell } from "./group-members-table";
import {
  ratingsTierRows,
  type MyGroupTierData,
  type RatingsTierRow,
} from "./ratings-screen";
import { leadGroupTier } from "./sport-context";
import { TIER_PROVISIONAL_GAMES } from "./tier-points";

/** A tier Group's figure: its Tier points, or its games of five while Provisional. */
export type HomeGroupTierFigure = {
  /** Null while Provisional: the slot is hatched. */
  points: string | null;
  /** "2 of 5 games", while Provisional. */
  games: string | null;
};

export type HomeGroupTierRow = HomeGroupTierFigure & {
  groupId: string;
  name: string;
  cell: GroupMemberTierCell;
};

/** Home's Group tier card on football (ADR-0124). */
export type HomeGroupTierView = {
  title: string;
  /** The lead Group, named beside the section title. */
  groupId: string;
  groupName: string;
  pointsLabel: string;
  lead: HomeGroupTierFigure;
  /** "Tier": the fish and "Hamour, #3 of 22", or the hatched Provisional slot. */
  tier: { label: string; cell: GroupMemberTierCell; caption: string };
  /** The User's other tier Groups, in the order `ratings.myGroupTiers` reads. */
  others: HomeGroupTierRow[];
  spoken: string;
};

function figure(
  row: RatingsTierRow,
  data: MyGroupTierData,
  locale: Locale,
): HomeGroupTierFigure {
  return {
    points: row.points,
    games:
      row.points == null
        ? messagesFor(locale).sportContext.groupTier.gamesOfFive(
            data.gamesOfFive,
            TIER_PROVISIONAL_GAMES,
          )
        : null,
  };
}

/**
 * The Group tier card: the Tier points of the lead tier Group as the big
 * number, its band and place under it, then a row per other tier Group. While
 * every Group is Provisional the first one leads, hatched, with its games of
 * five. Null when the User is in no tier Group: Home keeps the Level card.
 */
export function homeGroupTierView(
  tiers: readonly MyGroupTierData[] | null | undefined,
  locale: Locale,
): HomeGroupTierView | null {
  const leadData = leadGroupTier(tiers) ?? tiers?.[0];
  if (!tiers || !leadData) {
    return null;
  }
  const m = messagesFor(locale).sportContext.groupTier;
  const rows = ratingsTierRows(tiers, locale).map((row, index) => ({
    row,
    data: tiers[index]!,
  }));
  const lead = rows.find(({ data }) => data === leadData)!;
  const leadFigure = figure(lead.row, lead.data, locale);
  const others = rows.filter((entry) => entry !== lead);
  const tierCaption =
    lead.row.cell.kind === "provisional"
      ? lead.row.cell.label
      : lead.row.caption;

  return {
    title: m.title,
    groupId: lead.row.groupId,
    groupName: lead.row.name,
    pointsLabel: m.points,
    lead: leadFigure,
    tier: { label: m.tier, cell: lead.row.cell, caption: tierCaption },
    others: others.map(({ row, data }) => ({
      groupId: row.groupId,
      name: row.name,
      cell: row.cell,
      ...figure(row, data, locale),
    })),
    spoken: [
      leadFigure.points == null
        ? lead.row.spoken
        : m.spoken(lead.row.name, leadFigure.points, lead.row.caption),
      ...others.map(({ row }) => row.spoken),
    ].join(". "),
  };
}
