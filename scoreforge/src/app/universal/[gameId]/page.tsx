"use client";

import { gameThemes } from "@/lib/gameThemes";

import Image from "next/image";
import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useGame } from "@/lib/useGame";
import { format, useI18n } from "@/lib/i18n";
import { Lobby } from "@/components/Lobby";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CodeBadge } from "@/components/CodeBadge";
import { GameSettingsModal } from "@/components/GameSettingsModal";
import { GameSkeleton } from "@/components/GameSkeleton";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { WakeLockToggle } from "@/components/WakeLockToggle";
import { WinnerCelebration } from "@/components/WinnerCelebration";
import { RoundModal } from "./RoundModal";
import { getTotals, isGameOver } from "@/features/universal/utils";
import { computeRanks } from "@/lib/ranking";
import type {
  DeviceMode,
  UniversalRound,
  UniversalState,
  WriteMode,
} from "@/types/gameTypes";

const medals = ["\u{1F947}", "\u{1F948}", "\u{1F949}"];

export default function UniversalGame({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = use(params);
  const router = useRouter();
  const { t } = useI18n();

  const {
    game,
    state,
    notFound,
    clientId,
    isHost,
    canWrite,
    mutateState,
    claimSlot,
    deleteGame,
  } = useGame<UniversalState>(gameId);

  const [editingRoundIndex, setEditingRoundIndex] = useState<number | null>(
    null,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const rounds = useMemo(() => state?.rounds ?? [], [state]);
  const totals = useMemo(
    () =>
      state
        ? getTotals(
            rounds,
            state.players.map((player) => player.id),
            state.scoreAdjustments,
          )
        : {},
    [rounds, state],
  );

  const gameOver = !!state && isGameOver(state);

  const rankedPlayers = useMemo(() => {
    if (!state) {
      return [];
    }

    // "lowest" dreht die Rangfolge um: wenigste Punkte stehen vorn.
    const factor = state.scoreDirection === "lowest" ? -1 : 1;

    return [...state.players].sort(
      (left, right) =>
        factor * ((totals[right.id] ?? 0) - (totals[left.id] ?? 0)),
    );
  }, [state, totals]);

  // Ränge mit Gleichstand-Behandlung (1224), passend zur sortierten Liste.
  const leaderboardRanks = useMemo(
    () => computeRanks(rankedPlayers.map((player) => totals[player.id] ?? 0)),
    [rankedPlayers, totals],
  );

  const leader = rankedPlayers[0] ?? null;
  const targetLeader =
    state?.endCondition === "target" &&
    leader &&
    (totals[leader.id] ?? 0) >= (state.targetScore ?? Infinity)
      ? leader
      : null;

  const canAddRound =
    canWrite &&
    !!state &&
    state.phase !== "finished" &&
    (state.endCondition !== "rounds" ||
      rounds.length < (state.maxRounds ?? Infinity));

  const showCelebration = gameOver && !celebrationDismissed && !!leader;

  const celebrationStandings = rankedPlayers.map((player) => ({
    id: player.id,
    name: player.name,
    color: player.color,
    score: totals[player.id] ?? 0,
  }));

  const openNewRound = () => {
    if (!canAddRound) {
      return;
    }

    setEditingRoundIndex(null);
    setIsModalOpen(true);
  };

  const openExistingRound = (index: number) => {
    if (!canWrite) {
      return;
    }

    setEditingRoundIndex(index);
    setIsModalOpen(true);
  };

  const saveRound = (round: UniversalRound) => {
    mutateState(
      (current) => {
        const nextRounds = [...(current.rounds ?? [])];

        if (editingRoundIndex === null) {
          nextRounds.push(round);
        } else {
          nextRounds[editingRoundIndex] = round;
        }

        return { ...current, rounds: nextRounds };
      },
      // Spielende erreicht -> Lobby läuft nur noch 1 Stunde weiter
      (next) => isGameOver(next),
    );

    setIsModalOpen(false);
  };

  const deleteRound = () => {
    if (editingRoundIndex === null) {
      return;
    }

    mutateState((current) => ({
      ...current,
      rounds: (current.rounds ?? []).filter(
        (_, index) => index !== editingRoundIndex,
      ),
    }));

    setIsModalOpen(false);
  };

  const setFinished = (finished: boolean) => {
    mutateState(
      (current) => ({
        ...current,
        phase: finished ? "finished" : "playing",
      }),
      (next) => isGameOver(next),
    );

    if (finished) {
      setCelebrationDismissed(false);
    }
  };

  // --- Host-Einstellungen im laufenden Spiel ---

  const changeWriteMode = (writeMode: WriteMode) => {
    mutateState((current) => ({ ...current, writeMode }));
  };

  const changeDeviceMode = (deviceMode: DeviceMode) => {
    mutateState((current) => ({
      ...current,
      deviceMode,
      // Ein gemeinsames Gerät -> nur der Host (wer es in der Hand hält) editiert;
      // vergibt evtl. vorher erteilte "Alle"-Rechte automatisch wieder.
      writeMode: deviceMode === "single" ? "host" : current.writeMode,
    }));
  };

  const backToLobby = () => {
    setShowSettings(false);
    mutateState((current) => ({ ...current, phase: "lobby" }));
  };

  const pauseGame = () => {
    mutateState(
      (current) => ({ ...current, paused: true }),
      undefined,
      () => true,
    );
  };

  const resumeGame = () => {
    mutateState((current) => ({ ...current, paused: false }));
  };

  const addPlayer = (name: string, color: string, startingPoints: number) => {
    mutateState((current) => {
      const newId = `player-${Date.now()}`;
      const nextPlayers = [
        ...current.players,
        { id: newId, name, color, claimedBy: null },
      ];

      return {
        ...current,
        players: nextPlayers,
        playerCount: nextPlayers.length,
        scoreAdjustments: {
          ...current.scoreAdjustments,
          [newId]: startingPoints,
        },
      };
    });
  };

  const removePlayer = (playerId: string) => {
    mutateState((current) => {
      const nextPlayers = current.players.filter(
        (player) => player.id !== playerId,
      );
      const nextRounds = (current.rounds ?? []).map((round) =>
        Object.fromEntries(
          Object.entries(round).filter(([id]) => id !== playerId),
        ),
      );
      const nextAdjustments = Object.fromEntries(
        Object.entries(current.scoreAdjustments ?? {}).filter(
          ([id]) => id !== playerId,
        ),
      );

      return {
        ...current,
        players: nextPlayers,
        playerCount: nextPlayers.length,
        rounds: nextRounds,
        scoreAdjustments: nextAdjustments,
      };
    });
  };

  if (notFound) {
    return (
      <main
        style={gameThemes.universal.style}
        className="place-items-center grid bg-(--sf-bg) px-4 min-h-screen text-(--sf-text-strong)"
      >
        <div className="text-center">
          <Image
            src="/Logo.png"
            alt="ScoreForge Logo"
            width={96}
            height={96}
            loading="eager"
            className="mx-auto mb-4 rounded-lg w-20 h-20 object-cover"
          />
          <h1 className="font-black text-2xl">{t.common.gameNotFound}</h1>
          <p className="mt-2 text-(--sf-text-muted)">{t.common.invalidLink}</p>
          <div className="flex justify-center gap-2 mt-5">
            <button
              onClick={() => router.push("/join")}
              className="bg-(--accent) px-4 py-3 rounded-md font-black text-(--on-accent)"
              type="button"
            >
              {t.common.joinLobby}
            </button>
            <button
              onClick={() => router.push("/")}
              className="px-4 py-3 border border-(--sf-text)/15 rounded-md font-bold text-(--sf-text-muted)"
              type="button"
            >
              {t.common.toHome}
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!game || !state) {
    return <GameSkeleton gameType="universal" />;
  }

  // Als Disziplin einer Olympiade gestartet -> "Zurück" führt zurück zur
  // Gesamtübersicht statt zur Startseite.
  const backHref = state.olympics
    ? `/olympics/${state.olympics.gameId}`
    : "/";

  const endLabel =
    state.endCondition === "target"
      ? t.universal.endTarget
      : state.endCondition === "rounds"
        ? t.universal.endRounds
        : t.universal.endNone;
  const endValue =
    state.endCondition === "target"
      ? String(state.targetScore ?? 0)
      : state.endCondition === "rounds"
        ? `${rounds.length}/${state.maxRounds ?? 0}`
        : "∞";

  const header = (tag: string, title: string) => (
    <header className="mb-5">
      <div className="flex justify-between items-center mb-3">
        <button
          onClick={() => router.push(backHref)}
          className="px-3 py-2 border border-(--sf-text)/15 rounded-md text-(--sf-text-muted) text-sm"
          type="button"
        >
          {t.common.back}
        </button>
        <div className="flex items-center gap-2">
          {isHost ? (
            <button
              onClick={() => setShowSettings(true)}
              className="px-3 py-2 border border-(--sf-text)/15 rounded-md text-sm"
              title={t.settings.openButton}
              aria-label={t.settings.openButton}
              type="button"
            >
              {"⚙️"}
            </button>
          ) : null}
          <WakeLockToggle />
          <ThemeToggle />
        </div>
      </div>
      {showSettings && isHost ? (
        <GameSettingsModal
          state={state}
          totals={totals}
          minPlayers={2}
          maxPlayers={8}
          allowPlayerChanges
          expiresAt={game.expires_at}
          onChangeWriteMode={changeWriteMode}
          onChangeDeviceMode={changeDeviceMode}
          onBackToLobby={backToLobby}
          onPause={pauseGame}
          onResume={resumeGame}
          onAddPlayer={addPlayer}
          onRemovePlayer={removePlayer}
          onDelete={deleteGame}
          onClose={() => setShowSettings(false)}
        />
      ) : null}
      <div className="flex sm:flex-row flex-col sm:justify-between sm:items-end gap-3">
        <div className="flex items-center gap-3">
          <Image
            src="/Logo.png"
            alt="ScoreForge Logo"
            width={72}
            height={72}
            loading="eager"
            className="border border-(--accent)/35 rounded-lg w-14 h-14 object-cover"
          />
          <div>
            <p className="font-semibold text-(--accent) text-sm uppercase tracking-[0.18em]">
              {tag}
            </p>
            <h1 className="mt-1 font-black text-3xl">{title}</h1>
          </div>
        </div>
        <div className="gap-2 grid grid-cols-3 text-sm text-center">
          <CodeBadge code={game.code} />
          <div className="bg-(--sf-surface) px-3 py-2 border border-(--sf-text)/10 rounded-md">
            <p className="text-(--sf-text-subtle)">{endLabel}</p>
            <p className="font-black">{endValue}</p>
          </div>
          <div className="bg-(--sf-surface) px-3 py-2 border border-(--sf-text)/10 rounded-md">
            <p className="text-(--sf-text-subtle)">{t.common.mode}</p>
            <p className="font-black">
              {state.writeMode === "host" ? t.common.modeHost : t.common.modeAll}
            </p>
          </div>
        </div>
      </div>
    </header>
  );

  if (state.phase === "lobby") {
    return (
      <main
        style={gameThemes.universal.style}
        className="bg-(--sf-bg) px-3 sm:px-6 py-4 min-h-screen text-(--sf-text-strong)"
      >
        <div className="mx-auto max-w-5xl">
          {header(t.universal.lobbyTag, t.lobby.header)}
          <Lobby
            game={game}
            clientId={clientId}
            isHost={isHost}
            onClaim={claimSlot}
            onHostUpdatePlayer={(playerId, patch) =>
              mutateState((current) => ({
                ...current,
                players: current.players.map((player) =>
                  player.id === playerId ? { ...player, ...patch } : player,
                ),
              }))
            }
            onStart={() =>
              mutateState((current) => ({ ...current, phase: "playing" }))
            }
          />
        </div>
      </main>
    );
  }

  return (
    <main
      style={gameThemes.universal.style}
      className="bg-(--sf-bg) px-3 sm:px-6 py-4 min-h-screen text-(--sf-text-strong)"
    >
      <div className={`mx-auto max-w-5xl ${canAddRound ? "pb-28" : ""}`}>
        {header(t.universal.tag, t.wizard.scoreTable)}

        {!canWrite ? (
          <p className="bg-(--sf-surface) mb-4 px-4 py-3 border border-(--accent-2)/25 rounded-md text-(--sf-text-subtle) text-sm">
            {t.common.hostOnlyBanner}
          </p>
        ) : null}

        {gameOver && leader ? (
          <button
            onClick={() => setCelebrationDismissed(false)}
            className="bg-(--accent)/10 hover:bg-(--accent)/20 mb-4 px-4 py-3 border border-(--accent)/40 rounded-lg w-full font-black text-(--accent-2) text-lg text-center"
            type="button"
          >
            {"\u{1F3C6} "}
            {targetLeader
              ? format(t.universal.targetReached, { name: targetLeader.name })
              : state.endCondition === "rounds" && state.phase !== "finished"
                ? t.universal.allRoundsPlayed
                : format(t.celebration.winsTitle, { name: leader.name })}
            <span className="block mt-0.5 font-semibold text-(--sf-text-subtle) text-xs">
              {t.celebration.showResult}
            </span>
          </button>
        ) : null}

        {/* LEADERBOARD */}
        <section className="bg-(--sf-surface-2)/90 mb-4 p-4 border border-(--accent)/20 rounded-lg">
          <h2 className="mb-3 font-black text-xl">{t.universal.leaderboard}</h2>

          {/* Top 3 groß */}
          <ol className="space-y-2">
            {rankedPlayers.slice(0, 3).map((player, index) => (
              <li
                key={player.id}
                className="flex items-center gap-3 bg-(--sf-surface) px-3 py-3 border border-(--sf-text)/10 rounded-lg min-w-0"
                style={{ boxShadow: `inset 5px 0 0 ${player.color}` }}
              >
                <span className="flex-none w-8 text-2xl text-center">
                  {medals[(leaderboardRanks[index] ?? index + 1) - 1] ??
                    `${leaderboardRanks[index] ?? index + 1}.`}
                </span>
                <PlayerAvatar color={player.color} size="lg" />
                <span className="flex-1 min-w-0 font-bold text-lg truncate">
                  {player.name}
                </span>
                <span className="flex-none font-black text-3xl">
                  {totals[player.id] ?? 0}
                </span>
              </li>
            ))}
          </ol>

          {/* Restliche Spieler klein nebeneinander */}
          {rankedPlayers.length > 3 ? (
            <ol className="gap-2 grid grid-cols-2 sm:grid-cols-3 mt-2">
              {rankedPlayers.slice(3).map((player, index) => {
                const rank = leaderboardRanks[index + 3] ?? index + 4;

                return (
                  <li
                    key={player.id}
                    className="flex items-center gap-2 bg-(--sf-surface) px-2.5 py-2 border border-(--sf-text)/10 rounded-lg min-w-0"
                    style={{ boxShadow: `inset 4px 0 0 ${player.color}` }}
                  >
                    <span className="flex-none w-5 font-black text-(--sf-text-subtle) text-sm text-center">
                      {rank}.
                    </span>
                    <PlayerAvatar color={player.color} size="sm" />
                    <span className="flex-1 min-w-0 font-bold text-sm truncate">
                      {player.name}
                    </span>
                    <span className="flex-none font-black text-lg">
                      {totals[player.id] ?? 0}
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : null}
        </section>

        {/* ROUNDS */}
        <section className="bg-(--sf-surface-2)/90 p-4 border border-(--accent)/20 rounded-lg">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-black text-xl">
              {t.universal.roundsHeader}
              {state.endCondition === "rounds" ? (
                <span className="ml-2 font-semibold text-(--sf-text-subtle) text-sm">
                  {format(t.universal.roundOfTotal, {
                    n: rounds.length,
                    total: state.maxRounds ?? 0,
                  })}
                </span>
              ) : null}
            </h2>
          </div>

          {rounds.length === 0 ? (
            <p className="py-6 text-(--sf-text-subtle) text-sm text-center">
              {t.universal.noRounds}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-(--sf-text-subtle) text-left">
                    <th className="py-2 pr-3 font-semibold">#</th>
                    {state.players.map((player) => (
                      <th
                        key={player.id}
                        className="py-2 pr-3 font-semibold text-right"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <PlayerAvatar color={player.color} size="sm" />
                          {player.name}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rounds.map((round, index) => (
                    <tr
                      key={index}
                      onClick={() => openExistingRound(index)}
                      className={`border-t border-(--sf-text)/10 ${
                        canWrite ? "cursor-pointer hover:bg-(--sf-surface)" : ""
                      }`}
                    >
                      <td className="py-3 pr-3 font-black">{index + 1}</td>
                      {state.players.map((player) => {
                        const value = round[player.id];

                        return (
                          <td
                            key={player.id}
                            className={`py-3 pr-3 text-right font-black ${
                              value !== null &&
                              value !== undefined &&
                              value < 0
                                ? "text-[#ef5b2a]"
                                : ""
                            }`}
                          >
                            {value ?? "-"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {canWrite ? (
          state.phase === "finished" ? (
            <button
              onClick={() => setFinished(false)}
              className="mt-4 px-4 py-3 border border-(--sf-text)/15 rounded-md w-full font-black text-(--sf-text-muted)"
              type="button"
            >
              {t.universal.resumeGameButton}
            </button>
          ) : (
            <button
              onClick={() => setFinished(true)}
              className="mt-4 px-4 py-3 border border-(--accent-2)/40 rounded-md w-full font-bold text-(--sf-text-subtle) text-sm"
              type="button"
            >
              {t.universal.endGameButton}
            </button>
          )
        ) : null}
      </div>

      {/* Fixierte Aktionsleiste am unteren Rand */}
      {canAddRound ? (
        <div className="right-0 bottom-0 left-0 z-30 fixed bg-(--sf-bg)/95 backdrop-blur px-3 sm:px-6 py-3 border-(--sf-text)/10 border-t">
          <div className="mx-auto max-w-5xl">
            <button
              onClick={openNewRound}
              className="bg-(--accent) px-5 py-4 rounded-lg w-full font-black text-(--on-accent)"
              type="button"
            >
              {t.universal.newRound}
            </button>
          </div>
        </div>
      ) : null}

      {isModalOpen ? (
        <RoundModal
          players={state.players}
          roundNumber={
            editingRoundIndex === null
              ? rounds.length + 1
              : editingRoundIndex + 1
          }
          initialRound={
            editingRoundIndex === null
              ? null
              : (rounds[editingRoundIndex] ?? null)
          }
          canDelete={editingRoundIndex !== null}
          onSave={saveRound}
          onDelete={deleteRound}
          onClose={() => setIsModalOpen(false)}
        />
      ) : null}

      {showCelebration ? (
        <WinnerCelebration
          gameType="universal"
          gameLabel={state.lobbyName || t.universal.tag}
          standings={celebrationStandings}
          code={game.code}
          lobbyName={state.lobbyName}
          scoreUnit={t.celebration.pointsLabel}
          onClose={() => setCelebrationDismissed(true)}
          rematchState={isHost && !state.olympics ? state : null}
          homeHref={backHref}
          homeLabel={state.olympics ? t.olympics.backToOverview : undefined}
        />
      ) : null}
    </main>
  );
}
