"use client";

import { gameThemes } from "@/lib/gameThemes";

import Image from "next/image";
import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useGame } from "@/lib/useGame";
import { format, useI18n } from "@/lib/i18n";
import { Lobby } from "@/components/Lobby";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WakeLockToggle } from "@/components/WakeLockToggle";
import { CodeBadge } from "@/components/CodeBadge";
import { GameSettingsModal } from "@/components/GameSettingsModal";
import { GameSkeleton } from "@/components/GameSkeleton";
import {
  WinnerCelebration,
  type CelebrationStanding,
} from "@/components/WinnerCelebration";
import { HandModal } from "./HandModal";
import { Phase10Rules } from "./Phase10Rules";
import type {
  DeviceMode,
  Phase10Round,
  Phase10State,
  WriteMode,
} from "@/types/gameTypes";
import {
  getCompletedCounts,
  getDealerIndex,
  getPhase10HandLimit,
  getPhase10Totals,
  getPhaseList,
  getPhaseNumberAt,
  isPhase10GameOver,
  rankPhase10,
} from "@/features/phase10/utils";

export default function Phase10Game({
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
  } = useGame<Phase10State>(gameId);

  const [editingRoundIndex, setEditingRoundIndex] = useState<number | null>(
    null,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);

  const rounds = useMemo(() => state?.rounds ?? [], [state]);
  const players = useMemo(() => state?.players ?? [], [state]);
  const totals = useMemo(
    () => getPhase10Totals(players, rounds),
    [players, rounds],
  );
  const completedCounts = useMemo(
    () => getCompletedCounts(players, rounds),
    [players, rounds],
  );
  const standings = useMemo(() => (state ? rankPhase10(state) : []), [state]);

  const gameOver = !!state && isPhase10GameOver(state);
  const winners = standings.filter((entry) => entry.rank === 1);
  const leader = standings[0] ?? null;
  const showCelebration = gameOver && !celebrationDismissed && !!leader;

  const phaseCount = state ? getPhaseList(state.evenOnly).length : 10;

  const celebrationStandings: CelebrationStanding[] = standings.map(
    (entry) => ({
      id: entry.player.id,
      name: entry.player.name,
      color: entry.player.color,
      score: entry.total,
      detail: format(t.phase10.phasesDone, {
        n: entry.completed,
        total: phaseCount,
      }),
    }),
  );

  const openNewRound = () => {
    if (!canWrite) {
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

  const saveRound = (round: Phase10Round) => {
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
      (next) => isPhase10GameOver(next),
    );

    setIsModalOpen(false);
    setCelebrationDismissed(false);
  };

  const deleteRound = () => {
    if (editingRoundIndex === null) {
      return;
    }

    mutateState(
      (current) => ({
        ...current,
        rounds: (current.rounds ?? []).filter(
          (_, index) => index !== editingRoundIndex,
        ),
      }),
      (next) => isPhase10GameOver(next),
    );

    setIsModalOpen(false);
  };

  const setFinished = (finished: boolean) => {
    mutateState(
      (current) => ({
        ...current,
        phase: finished ? "finished" : "playing",
      }),
      (next) => isPhase10GameOver(next),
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

  if (notFound) {
    return (
      <main
        style={gameThemes.phase10.style}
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
    return <GameSkeleton gameType="phase10" />;
  }

  const handLimit = getPhase10HandLimit(state);
  const nextHandIndex = rounds.length;
  const dealer = players[getDealerIndex(state, nextHandIndex)] ?? null;
  const starter = players[getDealerIndex(state, nextHandIndex + 1)] ?? null;
  const progressLabel =
    handLimit !== null
      ? format(t.phase10.handProgress, {
          n: Math.min(nextHandIndex + 1, handLimit),
          total: handLimit,
        })
      : format(t.phase10.handLabel, { n: nextHandIndex + 1 });

  const modalHandIndex = editingRoundIndex ?? nextHandIndex;
  const modalPhases: Record<string, number | null> = Object.fromEntries(
    players.map((player) => [
      player.id,
      getPhaseNumberAt(state, player.id, modalHandIndex),
    ]),
  );
  const modalDealer = players[getDealerIndex(state, modalHandIndex)] ?? null;

  const header = (tag: string, title: string) => (
    <header className="mb-5">
      <div className="flex justify-between items-center mb-3">
        <button
          onClick={() => router.push("/")}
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
          <button
            onClick={() => setShowRules(true)}
            className="px-3 py-2 border border-(--sf-text)/15 rounded-md text-sm"
            type="button"
          >
            {"\u{1F4D6} "}
            {t.phase10.rulesButton}
          </button>
          <WakeLockToggle />
          <ThemeToggle />
        </div>
      </div>
      {showSettings && isHost ? (
        <GameSettingsModal
          state={state}
          totals={{}}
          minPlayers={2}
          maxPlayers={6}
          // Hände hängen an festen Spielern (Phasenfortschritt) -> kein Hinzufügen/Entfernen.
          allowPlayerChanges={false}
          expiresAt={game.expires_at}
          onChangeWriteMode={changeWriteMode}
          onChangeDeviceMode={changeDeviceMode}
          onBackToLobby={backToLobby}
          onPause={pauseGame}
          onResume={resumeGame}
          onAddPlayer={() => {}}
          onRemovePlayer={() => {}}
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
            <p className="text-(--sf-text-subtle)">{t.phase10.modeShort}</p>
            <p className="font-black truncate">
              {state.mode === "fixedHands"
                ? t.phase10.modeFixed
                : t.phase10.modeClassic}
              {state.evenOnly ? " · 2/4/6/8/10" : ""}
            </p>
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
        style={gameThemes.phase10.style}
        className="bg-(--sf-bg) px-3 sm:px-6 py-4 min-h-screen text-(--sf-text-strong)"
      >
        <div className="mx-auto max-w-5xl">
          {header(t.phase10.lobbyTag, t.lobby.header)}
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

  const canAddRound = canWrite && !gameOver;
  const isTie = gameOver && winners.length > 1;
  const finishedIds = new Set(
    players
      .filter((player) => (completedCounts[player.id] ?? 0) >= phaseCount)
      .map((player) => player.id),
  );

  return (
    <main
      style={gameThemes.phase10.style}
      className="bg-(--sf-bg) px-3 sm:px-6 py-4 min-h-screen text-(--sf-text-strong)"
    >
      <div className={`mx-auto max-w-5xl ${canAddRound ? "pb-28" : ""}`}>
        {header(t.phase10.tag, t.phase10.standingsHeader)}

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
            {isTie ? "\u{1F91D} " : "\u{1F3C6} "}
            {isTie
              ? format(t.phase10.tieBanner, {
                  names: winners.map((entry) => entry.player.name).join(" & "),
                })
              : format(t.phase10.winnerBanner, { name: leader.player.name })}
            <span className="block mt-0.5 font-semibold text-(--sf-text-subtle) text-xs">
              {isTie && state.mode === "classic"
                ? t.phase10.tieHint
                : t.celebration.showResult}
            </span>
          </button>
        ) : (
          <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-1 bg-(--sf-surface) mb-4 px-4 py-3 border border-(--accent)/25 rounded-lg">
            <p className="font-black">{progressLabel}</p>
            <p className="text-(--sf-text-muted) text-sm">
              {dealer ? (
                <>
                  {"\u{1F0CF} "}
                  {t.phase10.dealer}:{" "}
                  <span className="font-bold text-(--sf-text-strong)">
                    {dealer.name}
                  </span>
                </>
              ) : null}
              {starter ? (
                <>
                  {" · "}
                  {t.phase10.starts}:{" "}
                  <span className="font-bold text-(--sf-text-strong)">
                    {starter.name}
                  </span>
                </>
              ) : null}
            </p>
          </div>
        )}

        {/* STAND: aktuelle Phase je Spieler, sortiert nach Rang */}
        <section className="gap-2 grid sm:grid-cols-2 mb-4">
          {standings.map((entry) => {
            const phase = getPhaseNumberAt(state, entry.player.id, nextHandIndex);
            const allDone = finishedIds.has(entry.player.id);
            const isDealer = !gameOver && dealer?.id === entry.player.id;

            return (
              <div
                key={entry.player.id}
                className="flex items-center gap-3 bg-(--sf-surface-2)/90 p-3 border border-(--accent)/20 rounded-lg"
                style={{ boxShadow: `inset 4px 0 0 ${entry.player.color}` }}
              >
                <div className="place-items-center grid bg-(--accent)/15 border border-(--accent)/40 rounded-lg w-14 h-14 shrink-0">
                  <span className="font-black text-2xl leading-none">
                    {allDone ? "\u{2705}" : (phase ?? "–")}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="flex items-center gap-1.5 font-bold truncate">
                    <span className="text-(--sf-text-subtle) text-xs">
                      {entry.rank}.
                    </span>
                    <span className="truncate">{entry.player.name}</span>
                    {isDealer ? (
                      <span className="bg-(--accent-2)/20 px-1.5 py-0.5 rounded font-bold text-[10px] uppercase shrink-0">
                        {t.phase10.dealer}
                      </span>
                    ) : null}
                  </p>
                  <p className="text-(--sf-text-muted) text-sm truncate">
                    {allDone || phase === null
                      ? t.phase10.allDone
                      : t.phase10.phases[phase - 1]}
                  </p>
                  <div
                    className="flex gap-0.5 mt-1.5"
                    aria-label={format(t.phase10.phasesDone, {
                      n: entry.completed,
                      total: phaseCount,
                    })}
                  >
                    {Array.from({ length: phaseCount }, (_, index) => (
                      <span
                        key={index}
                        className={`h-1.5 flex-1 rounded-full ${
                          index < entry.completed
                            ? "bg-(--accent)"
                            : "bg-(--sf-text)/10"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-black text-2xl leading-none">
                    {entry.total}
                  </p>
                  <p className="mt-1 text-(--sf-text-subtle) text-xs">
                    {t.phase10.points}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* SPIELZETTEL wie auf Papier: Zeile = Hand, Spalte = Spieler */}
        <section className="bg-(--sf-surface-2)/90 p-4 border border-(--accent)/20 rounded-lg">
          <div className="flex flex-wrap justify-between items-baseline gap-2 mb-3">
            <h2 className="font-black text-xl">{t.phase10.scoresheetHeader}</h2>
            <span className="text-(--sf-text-subtle) text-xs">
              {t.phase10.scoresheetHint}
            </span>
          </div>

          {rounds.length === 0 ? (
            <p className="py-6 text-(--sf-text-subtle) text-sm text-center">
              {t.phase10.noHands}
            </p>
          ) : (
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr>
                    <th className="sticky left-0 bg-(--sf-surface-2) px-2 py-2 w-10 text-left">
                      #
                    </th>
                    {players.map((player) => (
                      <th
                        key={player.id}
                        className="px-2 py-2 min-w-16 max-w-28 font-bold truncate"
                        style={{ boxShadow: `inset 0 -3px 0 ${player.color}` }}
                      >
                        {player.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rounds.map((round, index) => (
                    <tr
                      key={index}
                      onClick={() => openExistingRound(index)}
                      className={`border-(--sf-text)/10 border-t ${
                        canWrite ? "cursor-pointer hover:bg-(--sf-surface)" : ""
                      }`}
                    >
                      <td className="sticky left-0 bg-(--sf-surface-2) px-2 py-2 font-black">
                        {index + 1}
                      </td>
                      {players.map((player) => {
                        const out = round.wentOutId === player.id;
                        const done = !!round.completed[player.id];
                        const phase = getPhaseNumberAt(state, player.id, index);

                        return (
                          <td key={player.id} className="px-2 py-2 text-center">
                            <span className="font-black">
                              {out ? "\u{1F3C1}" : (round.points[player.id] ?? 0)}
                            </span>
                            <span
                              className={`block text-[10px] ${
                                done
                                  ? "font-bold text-(--accent)"
                                  : "text-(--sf-text-subtle)"
                              }`}
                            >
                              {done ? "✓ " : ""}
                              {phase !== null ? `P${phase}` : ""}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-(--accent)/40 border-t-2">
                    <td className="sticky left-0 bg-(--sf-surface-2) px-2 py-2 font-black">
                      {"\u03A3"}
                    </td>
                    {players.map((player) => (
                      <td
                        key={player.id}
                        className="px-2 py-2 font-black text-base text-center"
                      >
                        {totals[player.id] ?? 0}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {canWrite ? (
            state.phase === "finished" ? (
              <button
                onClick={() => setFinished(false)}
                className="mt-4 px-4 py-3 border border-(--sf-text)/15 rounded-md w-full font-black text-(--sf-text-muted)"
                type="button"
              >
                {t.phase10.resumeGameButton}
              </button>
            ) : !gameOver && rounds.length > 0 ? (
              <button
                onClick={() => setFinished(true)}
                className="mt-4 px-4 py-3 border border-(--accent-2)/40 rounded-md w-full font-bold text-(--sf-text-subtle) text-sm"
                type="button"
              >
                {t.phase10.endGameButton}
              </button>
            ) : null
          ) : null}
        </section>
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
              {t.phase10.newHand}
            </button>
          </div>
        </div>
      ) : null}

      {isModalOpen ? (
        <HandModal
          players={players}
          handNumber={modalHandIndex + 1}
          phaseByPlayer={modalPhases}
          dealerId={modalDealer?.id ?? null}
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

      {showRules ? (
        <Phase10Rules
          evenOnly={state.evenOnly}
          onClose={() => setShowRules(false)}
        />
      ) : null}

      {showCelebration ? (
        <WinnerCelebration
          gameType="phase10"
          gameLabel={state.lobbyName || t.phase10.tag}
          standings={celebrationStandings}
          ranks={standings.map((entry) => entry.rank)}
          code={game.code}
          lobbyName={state.lobbyName}
          scoreUnit={t.phase10.points}
          onClose={() => setCelebrationDismissed(true)}
          rematchState={isHost ? state : null}
        />
      ) : null}
    </main>
  );
}
