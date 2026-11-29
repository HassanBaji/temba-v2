import { Shuffle, Trophy } from "lucide-react";

import { useLocale, useMessages } from "~/components/locale-provider";
import { RovingRadioGroup } from "~/components/ui/roving-radio-group";
import { SelectCard } from "~/components/ui/select-card";
import {
  createGameTypeCards,
  type CreateGameTypeId,
} from "@repo/domain/create-game-flow";

const ICONS = {
  friendly_game: Shuffle,
  friendly_tournament: Trophy,
} as const;

/** Step 1: a tap on a card goes straight on to step 2. */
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
    <RovingRadioGroup
      id="game-type"
      aria-label={m.webDashboard.createGame.gameType}
      className="flex flex-col gap-3 outline-none"
    >
      {createGameTypeCards(locale).map((card) => {
        const selected = selectedType === card.id;
        const Icon = ICONS[card.id];
        return (
          <SelectCard
            key={card.id}
            role="radio"
            selected={selected}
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
    </RovingRadioGroup>
  );
}
