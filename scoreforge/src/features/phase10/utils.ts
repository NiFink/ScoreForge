import type {
  Phase10CardCounts,
  Phase10Round,
  Phase10State,
  Player,
} from "@/types/gameTypes";

// Strafpunkte pro Karte, die bei Handende noch auf der Hand ist.
export const PHASE10_CARD_POINTS: Record<keyof Phase10CardCounts, number> = {
  low: 5, // 1-9
  high: 10, // 10-12
  skip: 15, // Aussetzer
  wild: 25, // Joker
};

export const EMPTY_CARD_COUNTS: Phase10CardCounts = {
  low: 0,
  high: 0,
  skip: 0,
  wild: 0,
};

export function cardCountsToPoints(counts: Phase10CardCounts): number {
  return (Object.keys(PHASE10_CARD_POINTS) as (keyof Phase10CardCounts)[])
    .reduce((sum, key) => sum + (counts[key] ?? 0) * PHASE10_CARD_POINTS[key], 0);
}

// Phasennummern (1-basiert), die in diesem Spiel gespielt werden.
export function getPhaseList(evenOnly: boolean): number[] {
  return evenOnly ? [2, 4, 6, 8, 10] : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
}

// Wie oft hat jeder Spieler in den ersten `upTo` Händen seine Phase gelegt.
export function getCompletedCounts(
  players: Player[],
  rounds: Phase10Round[],
  upTo = rounds.length,
): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(
    players.map((player) => [player.id, 0]),
  );

  for (const round of rounds.slice(0, upTo)) {
    for (const player of players) {
      if (round.completed[player.id]) {
        counts[player.id] = (counts[player.id] ?? 0) + 1;
      }
    }
  }

  return counts;
}

export function getPhase10Totals(
  players: Player[],
  rounds: Phase10Round[],
): Record<string, number> {
  const totals: Record<string, number> = Object.fromEntries(
    players.map((player) => [player.id, 0]),
  );

  for (const round of rounds) {
    for (const player of players) {
      totals[player.id] =
        (totals[player.id] ?? 0) + (round.points[player.id] ?? 0);
    }
  }

  return totals;
}

// Index in getPhaseList(), an dem der Spieler VOR Hand `handIndex` steht.
// Klassisch: nach der Zahl geschaffter Phasen. Feste Hände: alle gleich.
// Kann == Länge der Liste sein (= alle Phasen geschafft).
export function getPhaseIndexAt(
  state: Phase10State,
  playerId: string,
  handIndex: number,
): number {
  const length = getPhaseList(state.evenOnly).length;

  if (state.mode === "fixedHands") {
    return Math.min(handIndex, length);
  }

  const counts = getCompletedCounts(state.players, state.rounds ?? [], handIndex);

  return Math.min(counts[playerId] ?? 0, length);
}

// Phasennummer (1-10), die der Spieler in Hand `handIndex` spielt; null,
// wenn er schon alle Phasen geschafft hat.
export function getPhaseNumberAt(
  state: Phase10State,
  playerId: string,
  handIndex: number,
): number | null {
  const list = getPhaseList(state.evenOnly);
  const index = getPhaseIndexAt(state, playerId, handIndex);

  return index < list.length ? list[index] : null;
}

export function getDealerIndex(state: Phase10State, handIndex: number): number {
  const count = state.players.length || 1;

  return (((state.startDealerIndex ?? 0) + handIndex) % count + count) % count;
}

export function getPhase10HandLimit(state: Phase10State): number | null {
  return state.mode === "fixedHands"
    ? getPhaseList(state.evenOnly).length
    : null;
}

// Wer hat (klassisch) alle Phasen geschafft?
export function getFinishedPlayerIds(state: Phase10State): string[] {
  const length = getPhaseList(state.evenOnly).length;
  const counts = getCompletedCounts(state.players, state.rounds ?? []);

  return state.players
    .filter((player) => (counts[player.id] ?? 0) >= length)
    .map((player) => player.id);
}

export function isPhase10GameOver(state: Phase10State): boolean {
  if (state.phase === "finished") {
    return true;
  }

  const rounds = state.rounds ?? [];

  if (state.mode === "fixedHands") {
    return rounds.length >= getPhaseList(state.evenOnly).length;
  }

  return getFinishedPlayerIds(state).length > 0;
}

export type Phase10Standing = {
  player: Player;
  total: number;
  completed: number;
  rank: number;
};

// Rangliste:
// - Klassisch: mehr geschaffte Phasen zuerst, dann weniger Punkte
//   (offiziell: wer Phase 10 schafft, gewinnt; schaffen es mehrere in
//   derselben Hand, entscheidet die niedrigere Punktzahl).
// - Feste Hände: nur die Punkte zählen (weniger = besser), Phasen als
//   Gleichstandsbrecher.
export function rankPhase10(state: Phase10State): Phase10Standing[] {
  const rounds = state.rounds ?? [];
  const length = getPhaseList(state.evenOnly).length;
  const totals = getPhase10Totals(state.players, rounds);
  const counts = getCompletedCounts(state.players, rounds);

  const entries = state.players.map((player) => ({
    player,
    total: totals[player.id] ?? 0,
    completed: Math.min(counts[player.id] ?? 0, length),
  }));

  const compare = (
    a: { total: number; completed: number },
    b: { total: number; completed: number },
  ) =>
    state.mode === "fixedHands"
      ? a.total - b.total || b.completed - a.completed
      : b.completed - a.completed || a.total - b.total;

  const sorted = [...entries].sort(compare);
  const ranks: number[] = [];

  sorted.forEach((entry, index) => {
    ranks.push(
      index > 0 && compare(sorted[index - 1], entry) === 0
        ? ranks[index - 1]
        : index + 1,
    );
  });

  return sorted.map((entry, index) => ({ ...entry, rank: ranks[index] }));
}
