import { Shuffle, Trophy } from "lucide-react";

import { useLocale, useMessages } from "~/components/locale-provider";
import { SelectCard } from "~/components/ui/select-card";
import {
  createGameTypeCards,
  type CreateGameTypeId,
} from "@repo/domain/create-game-flow";

const ICONS = {
  friendly_game: Shuffle,
  friendly_tournament: Trophy,
} as const;

/**
 * Step 1: a tap on a card goes straight on to step 2, so the cards are plain
 * buttons. As radios, an arrow key would pick one and leave the step.
 */
export function TypeStep({
  selectedType,
  onSelect,
}: {
  selectedType: CreateGameTypeId | null;
  onSelect: (type: CreateGameTypeId) => void;
}) {
  const m = useMessages();
  const locale = useLocale();
  return (
    <div
      id="game-type"
      role="group"
      aria-label={m.webDashboard.createGame.gameType}
      className="flex flex-col gap-3"
    >
      {createGameTypeCards(locale).map((card) => {
        const selected = selectedType === card.id;
        const Icon = ICONS[card.id];
        return (
          <SelectCard
            key={card.id}
            selected={selected}
            aria-current={selected ? "true" : undefined}
            icon={<Icon className="size-[17px]" />}
            title={card.title}
            description={card.description}
            trailing="chevron"
            onClick={() => {
              onSelect(card.id);
            }}
          />
        );
      })}
    </div>
  );
}
