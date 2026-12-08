import { radii, spacing } from "@repo/design-tokens";
import { footballResultLine } from "@repo/domain/football-lineup";
import { organizerConfirmNote } from "@repo/domain/friendly-game-score";
import type { MatchLogLine } from "@repo/domain/football-match-log";
import { View } from "react-native";

import { Card } from "../home/card";
import { useLocale, useMessages } from "../i18n/locale-provider";
import { Button } from "../primitives/button";
import { Hairline } from "../primitives/hairline";
import { Hatch } from "../primitives/hatch";
import { Text } from "../primitives/text";
import { BibChip } from "./bib-picker";
import {
  LogFacts,
  MatchTimeline,
  presentFacts,
  useLogFacts,
} from "./match-timeline";
import {
  confirmationLine,
  shortName,
  type Bibs,
  type BoardPlayer,
} from "@repo/domain/football-board";

const PLACEHOLDER_HEIGHT = 56;

function Placeholder() {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ flex: 1, height: PLACEHOLDER_HEIGHT }}>
        <Hatch radius={radii.md} />
      </View>
      <Text tone="muted">–</Text>
      <View style={{ flex: 1, height: PLACEHOLDER_HEIGHT }}>
        <Hatch radius={radii.md} />
      </View>
    </View>
  );
}

function SideScore({
  bib,
  name,
  goals,
}: {
  bib: Bibs["slot1"];
  name: string;
  goals: number;
}) {
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <BibChip bib={bib} size={14} />
        <Text size="meta" weight="semibold">
          {name}
        </Text>
      </View>
      <Text size="record" width="expanded" weight="bold">
        {String(goals)}
      </Text>
    </View>
  );
}

function Scorers({ players }: { players: readonly BoardPlayer[] }) {
  const messages = useMessages();
  const scorers = players.filter((player) => player.goals > 0);
  if (scorers.length === 0) {
    return null;
  }
  return (
    <>
      <Hairline />
      <View style={{ padding: spacing.surface, gap: 8 }}>
        <Text size="meta" tone="muted">
          {messages.mobileTournament.scoreCard.scorers}
        </Text>
        {scorers
          .sort((a, b) => b.goals - a.goals)
          .map((player) => (
            <View
              key={player.userId}
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Text>
                {player.isViewer ? messages.common.you : shortName(player.name)}
              </Text>
              <Text weight="semibold">
                {messages.game.played.goals(player.goals)}
              </Text>
            </View>
          ))}
      </View>
    </>
  );
}

function ConfirmLog({
  lines,
  players,
  enteredByName,
}: {
  lines: readonly MatchLogLine[];
  players: readonly BoardPlayer[];
  enteredByName: string | null;
}) {
  const m = useMessages().football.matchLog.confirm;
  const facts = useLogFacts(lines, players);
  const rows = presentFacts([
    facts.row(m.enteredBy, enteredByName),
    facts.cards,
    facts.sentOff,
  ]);
  return (
    <>
      <Hairline />
      <MatchTimeline lines={lines} players={players} />
      {rows.length > 0 ? (
        <>
          <Hairline />
          <LogFacts facts={rows} />
        </>
      ) : null}
    </>
  );
}

export type FootballScoreCardProps = {
  bibs: Bibs;
  names: { slot1: string; slot2: string };
  players: readonly BoardPlayer[];
  match: {
    status: string | null;
    score: { slot1: number; slot2: number } | null;
    confirmed: { slot1: boolean; slot2: boolean };
    organizerSides?: { slot: 1 | 2; confirmed: boolean }[];
    scoreStood?: boolean;
    enteredByName: string | null;
    /** The Match log, oldest first. */
    log?: readonly MatchLogLine[];
  } | null;
  canEnterScore: boolean;
  canConfirm: boolean;
  canConfirmAsOrganizer: boolean;
  /** A Public Game's time left for the other side to confirm (ADR-0071). */
  confirmWindowLine?: string | null;
  confirmPending: boolean;
  /** The viewer is a Verifier of the Venue who may stamp the score (ADR-0072). */
  canStamp?: boolean;
  stampPending?: boolean;
  /** The Verifier who stamped the score. */
  stampedByName?: string | null;
  onEnterScore: () => void;
  onConfirm: () => void;
  onStamp?: () => void;
};

/**
 * The Score once teams are set: hatched until someone enters it, then the
 * goals, who still has to confirm, and who scored.
 */
export function FootballScoreCard(props: FootballScoreCardProps) {
  const locale = useLocale();
  const messages = useMessages();
  const m = messages.mobileTournament.scoreCard;
  const stampCopy = messages.rating.verifier.stamp;
  const score = props.match?.score ?? null;
  const completed = props.match?.status === "completed";
  const log = props.match?.log ?? [];
  if (!score) {
    return (
      <Card title={m.title}>
        <View
          style={{
            paddingHorizontal: spacing.surface,
            gap: 12,
            paddingBottom: spacing.surface,
          }}
        >
          <Placeholder />
          <Text size="meta" tone="muted">
            {m.placeholderNote}
          </Text>
          {props.canEnterScore ? (
            <Button label={m.enterScore} onPress={props.onEnterScore} />
          ) : null}
        </View>
      </Card>
    );
  }
  return (
    <Card
      title={m.title}
      meta={completed ? m.confirmed : m.waitingToConfirm}
      flush
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: spacing.surface,
          paddingVertical: 12,
        }}
      >
        <SideScore
          bib={props.bibs.slot1}
          name={props.names.slot1}
          goals={score.slot1}
        />
        <Text size="title" tone="muted">
          –
        </Text>
        <SideScore
          bib={props.bibs.slot2}
          name={props.names.slot2}
          goals={score.slot2}
        />
      </View>
      {log.length > 0 ? (
        <ConfirmLog
          lines={log}
          players={props.players}
          enteredByName={props.match?.enteredByName ?? null}
        />
      ) : null}
      <Hairline />
      <View style={{ padding: spacing.surface, gap: 12 }}>
        <View style={{ gap: 2 }}>
          <Text weight="semibold">
            {footballResultLine(score, props.names, locale)}
          </Text>
          <Text size="meta" tone="muted">
            {confirmationLine(
              props.match?.confirmed ?? { slot1: false, slot2: false },
              props.names,
              completed,
              locale,
              props.match?.organizerSides,
              props.match?.scoreStood,
            )}
            {props.match?.enteredByName && log.length === 0
              ? ` ${m.enteredBy(props.match.enteredByName)}`
              : ""}
          </Text>
        </View>
        {props.canConfirm ||
        props.canConfirmAsOrganizer ||
        props.canEnterScore ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {props.canConfirm || props.canConfirmAsOrganizer ? (
              <Button
                label={m.confirmScore}
                pending={props.confirmPending}
                onPress={props.onConfirm}
              />
            ) : null}
            {props.canEnterScore ? (
              <Button
                label={m.editScore}
                variant="outline"
                onPress={props.onEnterScore}
              />
            ) : null}
          </View>
        ) : null}
        {props.canConfirmAsOrganizer ? (
          <Text size="meta" tone="muted">
            {organizerConfirmNote(locale)}
          </Text>
        ) : null}
        {props.confirmWindowLine && !completed ? (
          <Text size="meta" tone="muted">
            {props.confirmWindowLine}
          </Text>
        ) : null}
        {props.canStamp && props.onStamp && !completed ? (
          <View style={{ gap: 8 }}>
            <Text size="meta" tone="muted">
              {stampCopy.note}
            </Text>
            <View style={{ flexDirection: "row" }}>
              <Button
                label={stampCopy.action}
                variant="outline"
                pending={props.stampPending}
                onPress={props.onStamp}
              />
            </View>
          </View>
        ) : null}
        {props.stampedByName && completed ? (
          <Text size="meta" tone="muted">
            {stampCopy.stampedBy(props.stampedByName)}
          </Text>
        ) : null}
      </View>
      {log.length === 0 ? <Scorers players={props.players} /> : null}
    </Card>
  );
}
