import { computeRankMap } from "@/lib/ranking";
import { getScoreKeys, getScoreTotal } from "@/features/doomlings/utils";
import { createEmptyScores, getGrandTotal } from "@/features/kniffel/utils";
import { getTotals as getUniversalTotals } from "@/features/universal/utils";
import { createScoreTable, getRoundScore } from "@/features/wizard/utils";
import type {
  BaseGameState,
  DoomlingsScores,
  DoomlingsState,
  KniffelState,
  MaexleState,
  OlympicsDiscipline,
  OlympicsDisciplineType,
  OlympicsScoringMode,
  OlympicsState,
  Player,
  UniversalState,
} from "@/types/gameTypes";
import type { GameState as WizardState } from "@/types/wizardTypes";

// Disziplinen, die ScoreForge selbst rechnen kann - plus "custom" für alles
// andere (Kicker, Dart, Tischtennis ...), wo nur die Platzierung zählt.
export const OLYMPICS_DISCIPLINE_TYPES: OlympicsDisciplineType[] = [
  "wizard",
  "doomlings",
  "universal",
  "kniffel",
  "maexle",
  "custom",
];

// Punkte nach Platz für scoringMode "olympic" (unabhängig von der Spielerzahl).
export const OLYMPIC_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

const EMPTY_DOOMLINGS_SCORES: DoomlingsScores = {
  numbers: 0,
  cross: 0,
  sickle: 0,
  worldsEnd: 0,
};

// Rundenzahl bei Wizard hängt an der Spielerzahl (wie im Wizard-Setup).
const WIZARD_ROUNDS: Record<number, number> = { 3: 20, 4: 15, 5: 12, 6: 10 };

export function pointsForRank(
  rank: number,
  mode: OlympicsScoringMode,
  playerCount: number,
): number {
  if (mode === "olympic") {
    return OLYMPIC_POINTS[rank - 1] ?? 0;
  }

  // Platzpunkte: bei n Spielern gibt es n Punkte für Platz 1, dann abwärts.
  return Math.max(0, playerCount - rank + 1);
}

// Punkte-Vorschau fürs Setup: "8 · 7 · 6 ..." bzw. "10 · 8 · 6 ...".
export function pointsPreview(
  mode: OlympicsScoringMode,
  playerCount: number,
): number[] {
  return Array.from({ length: playerCount }, (_, index) =>
    pointsForRank(index + 1, mode, playerCount),
  );
}

// --- Disziplin-Spiele anlegen ---

// Startzustand für das Spiel einer Disziplin. Spieler, Geräte- und
// Schreibmodus kommen aus dem Olympia-Spiel, damit niemand neu beitreten muss.
export function createDisciplineState(
  olympics: OlympicsState,
  disciplineIndex: number,
  olympicsGameId: string,
  hostId: string,
  lobbyName: string,
): BaseGameState {
  const players: Player[] = olympics.players.map((player) => ({ ...player }));
  const base = {
    playerCount: players.length,
    deviceMode: olympics.deviceMode,
    writeMode: olympics.writeMode,
    players,
    hostId,
    lobbyName,
    // Rückverweis: das Olympia-Spiel holt sich hierüber später das Ergebnis.
    olympics: { gameId: olympicsGameId, disciplineIndex },
  };
  const discipline = olympics.disciplines[disciplineIndex];

  const settings = discipline.settings;

  switch (discipline.type) {
    case "wizard": {
      const rounds = WIZARD_ROUNDS[players.length] ?? 10;
      const mode = settings?.wizardMode ?? "standard";
      const state: WizardState = {
        ...base,
        gameType: "wizard",
        phase: "playing",
        rounds,
        startPlayerIndex: 0,
        startPlayerChosen: false,
        table: createScoreTable(rounds, players),
        mode,
        specialCards: mode === "anniversary" ? (settings?.wizardSpecialCards ?? []) : [],
      };
      return state;
    }
    case "doomlings": {
      const state: DoomlingsState = {
        ...base,
        gameType: "doomlings",
        phase: "playing",
        addons: settings?.doomlingsAddons ?? [],
        scoringStep: 0,
        secretScoring: settings?.doomlingsSecretScoring ?? true,
        scoringStartPlayerIndex: 0,
        scoringStartPlayerChosen: false,
        readyPlayers: {},
        revealIndex: 0,
        scores: Object.fromEntries(
          players.map((player) => [player.id, { ...EMPTY_DOOMLINGS_SCORES }]),
        ),
      };
      return state;
    }
    case "kniffel": {
      const state: KniffelState = {
        ...base,
        gameType: "kniffel",
        phase: "playing",
        scores: Object.fromEntries(
          players.map((player) => [player.id, createEmptyScores()]),
        ),
        yahtzeeBonus: Object.fromEntries(
          players.map((player) => [player.id, 0]),
        ),
      };
      return state;
    }
    case "maexle": {
      const livesTotal = settings?.maexleLivesTotal ?? 3;
      const state: MaexleState = {
        ...base,
        gameType: "maexle",
        phase: "playing",
        livesTotal,
        lives: Object.fromEntries(players.map((player) => [player.id, livesTotal])),
        endCondition: settings?.maexleEndCondition ?? "lastStanding",
      };
      return state;
    }
    case "universal":
    default: {
      // "universal" (und alles Unerwartete): freies Punkteboard ohne Limit,
      // der Host beendet die Disziplin selbst - sofern nicht anders eingestellt.
      const endCondition = settings?.universalEndCondition ?? "none";
      const state: UniversalState = {
        ...base,
        gameType: "universal",
        phase: "playing",
        endCondition,
        scoreDirection: settings?.universalScoreDirection ?? "highest",
        targetScore:
          endCondition === "target" ? (settings?.universalTargetScore ?? 100) : undefined,
        maxRounds:
          endCondition === "rounds" ? (settings?.universalMaxRounds ?? 10) : undefined,
        rounds: [],
      };
      return state;
    }
  }
}

// --- Ergebnis eines Disziplin-Spiels auslesen ---

export type DisciplineResult = {
  // playerId -> Rohpunkte aus dem Disziplin-Spiel.
  scores: Record<string, number>;
  // false z.B. bei einem Universal-Board, das auf "wenigste Punkte" steht.
  higherIsBetter: boolean;
};

// Rohpunkte je Spieler aus dem Spielstand einer Disziplin. Unbekannte
// Spielarten (oder "custom") liefern null - dort wird von Hand eingetragen.
export function readDisciplineResult(
  type: OlympicsDisciplineType,
  state: BaseGameState,
  playerIds: string[],
): DisciplineResult | null {
  const scores: Record<string, number> = {};

  switch (type) {
    case "wizard": {
      const wizard = state as WizardState;
      const table = wizard.table ?? [];

      for (const id of playerIds) {
        scores[id] = table.reduce(
          (sum, round) =>
            sum + getRoundScore(round[id] ?? { bid: null, actual: null }),
          wizard.scoreAdjustments?.[id] ?? 0,
        );
      }

      return { scores, higherIsBetter: true };
    }
    case "doomlings": {
      const doomlings = state as DoomlingsState;
      const keys = getScoreKeys(doomlings.addons ?? []);

      for (const id of playerIds) {
        scores[id] = getScoreTotal(
          doomlings.scores?.[id] ?? EMPTY_DOOMLINGS_SCORES,
          keys,
        );
      }

      return { scores, higherIsBetter: true };
    }
    case "universal": {
      const universal = state as UniversalState;
      const totals = getUniversalTotals(
        universal.rounds ?? [],
        playerIds,
        universal.scoreAdjustments,
      );

      for (const id of playerIds) {
        scores[id] = totals[id] ?? 0;
      }

      return {
        scores,
        higherIsBetter: universal.scoreDirection !== "lowest",
      };
    }
    case "kniffel": {
      const kniffel = state as KniffelState;

      for (const id of playerIds) {
        scores[id] = getGrandTotal(
          kniffel.scores?.[id] ?? createEmptyScores(),
          kniffel.yahtzeeBonus?.[id] ?? 0,
        );
      }

      return { scores, higherIsBetter: true };
    }
    case "maexle": {
      const maexle = state as MaexleState;

      for (const id of playerIds) {
        scores[id] = maexle.lives?.[id] ?? 0;
      }

      // Wer am meisten Leben übrig hat, gewinnt.
      return { scores, higherIsBetter: true };
    }
    default:
      return null;
  }
}

// Plätze aus Rohpunkten (geteilte Plätze bei Gleichstand, siehe computeRankMap).
export function ranksFromScores(
  scores: Record<string, number>,
  playerIds: string[],
  higherIsBetter: boolean,
): Record<string, number> {
  const factor = higherIsBetter ? 1 : -1;
  const sorted = [...playerIds]
    .map((id) => ({ id, score: factor * (scores[id] ?? 0) }))
    .sort((left, right) => right.score - left.score);

  return computeRankMap(sorted);
}

// Olympia-Punkte aus den Plätzen einer Disziplin.
export function pointsFromRanks(
  ranks: Record<string, number>,
  playerIds: string[],
  mode: OlympicsScoringMode,
): Record<string, number> {
  return Object.fromEntries(
    playerIds.map((id) => [
      id,
      pointsForRank(ranks[id] ?? playerIds.length, mode, playerIds.length),
    ]),
  );
}

// --- Gesamtwertung ---

export function getOlympicsTotals(state: OlympicsState): Record<string, number> {
  const totals = Object.fromEntries(
    state.players.map((player) => [
      player.id,
      state.scoreAdjustments?.[player.id] ?? 0,
    ]),
  );

  for (const discipline of state.disciplines) {
    if (!discipline.done || !discipline.points) {
      continue;
    }

    for (const player of state.players) {
      totals[player.id] += discipline.points[player.id] ?? 0;
    }
  }

  return totals;
}

export type MedalCount = { gold: number; silver: number; bronze: number };

export function getMedalCounts(
  state: OlympicsState,
): Record<string, MedalCount> {
  const medals: Record<string, MedalCount> = Object.fromEntries(
    state.players.map((player) => [
      player.id,
      { gold: 0, silver: 0, bronze: 0 },
    ]),
  );

  for (const discipline of state.disciplines) {
    if (!discipline.done || !discipline.ranks) {
      continue;
    }

    for (const player of state.players) {
      const rank = discipline.ranks[player.id];

      if (rank === 1) {
        medals[player.id].gold += 1;
      } else if (rank === 2) {
        medals[player.id].silver += 1;
      } else if (rank === 3) {
        medals[player.id].bronze += 1;
      }
    }
  }

  return medals;
}

export function allDisciplinesDone(state: OlympicsState): boolean {
  return (
    state.disciplines.length > 0 &&
    state.disciplines.every((discipline) => discipline.done)
  );
}

// Anzeigename einer Disziplin: eigener Name, sonst der Spielname aus der
// Übersetzung (die die Seite mitgibt, damit diese Datei sprachfrei bleibt).
export function disciplineTitle(
  discipline: OlympicsDiscipline,
  typeLabel: string,
): string {
  return discipline.label?.trim() || typeLabel;
}
