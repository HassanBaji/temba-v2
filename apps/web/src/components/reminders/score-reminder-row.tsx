"use client";

import { PencilLine } from "lucide-react";
import Link from "next/link";

import { useMessages } from "~/components/locale-provider";
import {
  NotificationAge,
  NotificationIconTile,
  NotificationSportMark,
} from "~/components/notifications/notification-tile";
import { Button } from "~/components/ui/button";
import { useMarkNotPlayed } from "~/hooks/use-score-reminders";
import { gameHomeIntentHref } from "~/lib/game-home-tab";
import type { ScoreReminderRow } from "@repo/domain/score-reminders";

/** One Match with no score: which one it was, then Not played or Add the score. */
export function ScoreReminderRowItem({ row }: { row: ScoreReminderRow }) {
  const m = useMessages();
  const markNotPlayed = useMarkNotPlayed();
  return (
    <div className="flex gap-3.5 px-4 pb-4 pt-3.5">
      <span className="relative flex shrink-0 self-start">
        <NotificationIconTile icon={PencilLine} />
        <NotificationSportMark sport={row.sport} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{m.reminders.addScore}</p>
            <p className="text-eyebrow text-muted-foreground">{row.when}</p>
            <p className="text-eyebrow text-muted-foreground">{row.who}</p>
          </div>
          <NotificationAge age={row.age} dotLabel={m.reminders.stillWaiting} />
        </div>
        <div className="mt-3 flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-rule bg-paper h-10 min-h-10 rounded-lg px-4 font-semibold shadow-none"
            aria-label={m.reminders.notPlayedSpoken(row.when)}
            disabled={markNotPlayed.isPending}
            onClick={() =>
              markNotPlayed.mutate({ gameId: row.gameId, matchId: row.matchId })
            }
          >
            {m.reminders.notPlayed}
          </Button>
          <Button
            asChild
            size="sm"
            className="bg-ink text-paper hover:bg-ink/90 h-10 min-h-10 min-w-0 flex-1 rounded-lg border-transparent font-semibold"
          >
            <Link
              href={gameHomeIntentHref(row.gameId, "results")}
              aria-label={m.reminders.addScoreSpoken(row.when)}
            >
              <PencilLine aria-hidden="true" />
              {m.reminders.addScore}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
