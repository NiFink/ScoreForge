import type {
  GaigelRound,
  GaigelState,
  Player,
} from "@/types/gameTypes";

export type GaigelParty = {
  id: string;
  name: string;
  color: string;
  memberIds: string[];
};

// Ein Zeichen auf dem Block: "I" = Strich, "V" = Gigackel (zählt 2 Striche).
// Geputzte Zeichen bleiben (durchgestrichen) stehen, zählen aber nicht mehr.
export type GaigelMark = {
  kind: "I" | "V";
  // Runde (0-basiert), in der das Zeichen entstanden ist.
  round: number;
  cleaned: boolean;
  // Aus einem verrissenen Gigackel entstanden (V -> I I, eines gestrichen).
  torn?: boolean;
};

export type GaigelTally = {
  striche: number;
  gigackel: number;
};

// Mit Teams (nur bei 4 Spielern) spielen Gegenüber zusammen: 1+3 gegen 2+4.
export function getGaigelParties(
  players: Player[],
  teams: boolean,
): GaigelParty[] {
  if (teams && players.length === 4) {
    return [
      {
        id: "team-1",
        name: `${players[0].name} & ${players[2].name}`,
        color: players[0].color,
        memberIds: [players[0].id, players[2].id],
      },
      {
        id: "team-2",
        name: `${players[1].name} & ${players[3].name}`,
        color: players[1].color,
        memberIds: [players[1].id, players[3].id],
      },
    ];
  }

  return players.map((player) => ({
    id: player.id,
    name: player.name,
    color: player.color,
    memberIds: [player.id],
  }));
}

// Putzt beim Sieger einer Rückrunden-Runde von rechts: das zuletzt
// entstandene, noch offene Zeichen zuerst.
// - "I" wird gestrichen.
// - "V" wird ganz geputzt, wenn in derselben Runde ein anderer einen
//   Gigackel bekommt - sonst wird er "verrissen": aus V werden I I, von denen
//   eines gestrichen wird.
function cleanFromRight(
  marks: GaigelMark[],
  someoneElseGigackel: boolean,
) {
  let index = marks.length - 1;

  while (index >= 0 && marks[index].cleaned) {
    index -= 1;
  }

  if (index < 0) {
    return;
  }

  const mark = marks[index];

  if (mark.kind === "I" || someoneElseGigackel) {
    marks[index] = { ...mark, cleaned: true };
    return;
  }

  marks.splice(
    index,
    1,
    { kind: "I", round: mark.round, cleaned: false, torn: true },
    { kind: "I", round: mark.round, cleaned: true, torn: true },
  );
}

// Zeichenfolge pro Partei nach den ersten `upTo` Runden (Standard: alle).
// Hinrunde: alle außer dem Sieger bekommen ein I, wer keinen Stich hat ein V.
// Rückrunde (Putzen): der Sieger putzt, wer keinen Stich hat bekommt ein V.
export function getGaigelMarks(
  rounds: GaigelRound[],
  parties: GaigelParty[],
  upTo = rounds.length,
): Record<string, GaigelMark[]> {
  const marks: Record<string, GaigelMark[]> = Object.fromEntries(
    parties.map((party) => [party.id, []]),
  );

  rounds.slice(0, upTo).forEach((round, roundIndex) => {
    for (const party of parties) {
      const list = marks[party.id];
      const isWinner = round.winnerPartyId === party.id;
      const gigackel = round.gigackelPartyIds.includes(party.id);

      if (isWinner) {
        if (round.cleanup) {
          cleanFromRight(
            list,
            round.gigackelPartyIds.some((id) => id !== party.id),
          );
        }
        continue;
      }

      if (gigackel) {
        list.push({ kind: "V", round: roundIndex, cleaned: false });
      } else if (!round.cleanup) {
        list.push({ kind: "I", round: roundIndex, cleaned: false });
      }
    }
  });

  return marks;
}

export function tallyMarks(marks: GaigelMark[]): GaigelTally {
  const open = marks.filter((mark) => !mark.cleaned);

  return {
    striche: open.reduce((sum, mark) => sum + (mark.kind === "V" ? 2 : 1), 0),
    gigackel: open.filter((mark) => mark.kind === "V").length,
  };
}

export function getGaigelTallies(
  rounds: GaigelRound[],
  parties: GaigelParty[],
): Record<string, GaigelTally> {
  const marks = getGaigelMarks(rounds, parties);

  return Object.fromEntries(
    parties.map((party) => [party.id, tallyMarks(marks[party.id] ?? [])]),
  );
}

export function countHinrundeRounds(rounds: GaigelRound[]): number {
  return rounds.filter((round) => !round.cleanup).length;
}

// Läuft (bzw. startet mit der nächsten Runde) schon die Rückrunde?
export function isCleanupActive(state: GaigelState): boolean {
  if (state.mode !== "putzen") {
    return false;
  }

  const rounds = state.rounds ?? [];

  return (
    !!state.cleanupStarted ||
    rounds.some((round) => round.cleanup) ||
    (state.roundLimit !== null &&
      countHinrundeRounds(rounds) >= state.roundLimit)
  );
}

export function isGaigelGameOver(state: GaigelState): boolean {
  if (state.phase === "finished") {
    return true;
  }

  const rounds = state.rounds ?? [];

  if (state.mode === "fewest") {
    return state.roundLimit !== null && rounds.length >= state.roundLimit;
  }

  // Putzen: vorbei, sobald nach einer Rückrunden-Runde jemand strichfrei ist.
  if (!rounds.some((round) => round.cleanup)) {
    return false;
  }

  const parties = getGaigelParties(state.players, state.teams);
  const tallies = getGaigelTallies(rounds, parties);

  return parties.some((party) => (tallies[party.id]?.striche ?? 0) === 0);
}

// Rangliste: wenigste Striche zuerst, bei Gleichstand weniger Gigackel.
export function rankGaigelParties(
  parties: GaigelParty[],
  tallies: Record<string, GaigelTally>,
): GaigelParty[] {
  return [...parties].sort((left, right) => {
    const a = tallies[left.id] ?? { striche: 0, gigackel: 0 };
    const b = tallies[right.id] ?? { striche: 0, gigackel: 0 };

    return a.striche - b.striche || a.gigackel - b.gigackel;
  });
}
