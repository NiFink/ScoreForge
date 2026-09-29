"use client";

import { gameThemes } from "@/lib/gameThemes";

import Image from "next/image";
import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { useGame } from "@/lib/useGame";
import { format, useI18n } from "@/lib/i18n";
import { getClientId } from "@/lib/clientId";
import { createGame } from "@/lib/games/createGame";
import { resolveGameResult } from "@/lib/stats/gameStats";
import { Lobby } from "@/components/Lobby";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WakeLockToggle } from "@/components/WakeLockToggle";
import { CodeBadge } from "@/components/CodeBadge";
import { GameSettingsModal } from "@/components/GameSettingsModal";
import { GameSkeleton } from "@/components/GameSkeleton";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { WinnerCelebration } from "@/components/WinnerCelebration";
import { computeRanks } from "@/lib/ranking";
import { RankModal } from "./RankModal";
import {
  createDisciplineState,
  disciplineTitle,
  getMedalCounts,
  getOlympicsTotals,
  pointsFromRanks,
  ranksFromScores,
  readDisciplineResult,
} from "@/features/olympics/utils";
import type {
  BaseGameState,
  DeviceMode,
  OlympicsDisciplineType,
  OlympicsState,
  WriteMode,
} from "@/types/gameTypes";

const medals = ["\u{1F947}", "\u{1F948}", "\u{1F949}"];

export default function OlympicsGame({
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
    mutateState,
    claimSlot,
    deleteGame,
  } = useGame<OlympicsState>(gameId);

  const [showSettings, setShowSettings] = useState(false);
  const [rankModalOpen, setRankModalOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);

  const currentDiscipline = state?.disciplines[state.currentIndex] ?? null;

  // Live-Status der gerade laufenden Disziplin (leerer Platzhalter, solange
  // keine Disziplin gestartet ist - useGame verlangt eine stabile gameId).
  const { state: disciplineState } = useGame<BaseGameState>(
    currentDiscipline?.gameId ?? "",
  );

  const typeLabels: Record<OlympicsDisciplineType, string> = useMemo(
    () => ({
      wizard: t.wizard.tag,
      doomlings: t.doomlings.tag,
      universal: t.universal.tag,
      kniffel: t.kniffel.tag,
      maexle: t.maexle.tag,
      custom: t.olympics.customType,
    }),
    [t],
  );

  const totals = useMemo(
    () => (state ? getOlympicsTotals(state) : {}),
    [state],
  );
  const medalCounts = useMemo(
    () => (state ? getMedalCounts(state) : {}),
    [state],
  );

  const rankedPlayers = useMemo(() => {
    if (!state) {
      return [];
    }

    return [...state.players].sort(
      (left, right) => (totals[right.id] ?? 0) - (totals[left.id] ?? 0),
    );
  }, [state, totals]);

  const leaderboardRanks = useMemo(
    () => computeRanks(rankedPlayers.map((player) => totals[player.id] ?? 0)),
    [rankedPlayers, totals],
  );

  const disciplineFinished =
    !!currentDiscipline &&
    currentDiscipline.type !== "custom" &&
    !!disciplineState &&
    resolveGameResult(currentDiscipline.type, disciplineState).finished;

  const applyDisciplineResult = (
    disciplineId: string,
    ranks: Record<string, number>,
    scores: Record<string, number> | null,
  ) => {
    mutateState(
      (current) => {
        const playerIds = current.players.map((player) => player.id);
        const points = pointsFromRanks(ranks, playerIds, current.scoringMode);
        const nextDisciplines = current.disciplines.map((discipline) =>
          discipline.id === disciplineId
            ? { ...discipline, ranks, points, scores, done: true }
            : discipline,
        );
        const nextIndex = nextDisciplines.findIndex(
          (discipline) => !discipline.done,
        );
        const allDone = nextIndex === -1;

        return {
          ...current,
          disciplines: nextDisciplines,
          currentIndex: allDone ? nextDisciplines.length : nextIndex,
          phase: allDone ? "finished" : current.phase,
        };
      },
      (next) => next.phase === "finished",
    );

    setCelebrationDismissed(false);
  };

  const startDiscipline = async () => {
    if (
      !state ||
      !game ||
      !currentDiscipline ||
      currentDiscipline.type === "custom"
    ) {
      return;
    }

    setStarting(true);

    try {
      const disciplineState = createDisciplineState(
        state,
        state.currentIndex,
        game.id,
        getClientId(),
        state.lobbyName?.trim() || t.olympics.tag,
      );
      const created = await createGame(disciplineState);

      if (!created) {
        return;
      }

      const disciplineId = currentDiscipline.id;
      mutateState((current) => ({
        ...current,
        disciplines: current.disciplines.map((discipline) =>
          discipline.id === disciplineId
            ? { ...discipline, gameId: created.id }
            : discipline,
        ),
      }));

      router.push(`/${currentDiscipline.type}/${created.id}`);
    } finally {
      setStarting(false);
    }
  };

  const takeOverResult = () => {
    if (!state || !currentDiscipline || !disciplineState) {
      return;
    }

    const playerIds = state.players.map((player) => player.id);
    const result = readDisciplineResult(
      currentDiscipline.type,
      disciplineState,
      playerIds,
    );

    if (!result) {
      return;
    }

    const ranks = ranksFromScores(result.scores, playerIds, result.higherIsBetter);
    applyDisciplineResult(currentDiscipline.id, ranks, result.scores);
  };

  const confirmCustomRanking = (ranks: Record<string, number>) => {
    if (!currentDiscipline) {
      return;
    }

    applyDisciplineResult(currentDiscipline.id, ranks, null);
    setRankModalOpen(false);
  };

  // --- Host-Einstellungen im laufenden Spiel ---

  const changeWriteMode = (writeMode: WriteMode) => {
    mutateState((current) => ({ ...current, writeMode }));
  };

  const changeDeviceMode = (deviceMode: DeviceMode) => {
    mutateState((current) => ({
      ...current,
      deviceMode,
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
      <main style={gameThemes.olympics.style} className="place-items-center grid bg-(--sf-bg) px-4 min-h-screen text-(--sf-text-strong)">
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
    return <GameSkeleton gameType="olympics" />;
  }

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
            <p className="text-(--sf-text-subtle)">{t.olympics.disciplinesHeader}</p>
            <p className="font-black">
              {state.disciplines.filter((d) => d.done).length}/
              {state.disciplines.length}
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
      <main style={gameThemes.olympics.style} className="bg-(--sf-bg) px-3 sm:px-6 py-4 min-h-screen text-(--sf-text-strong)">
        <div className="mx-auto max-w-5xl">
          {header(t.olympics.lobbyTag, t.lobby.header)}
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

  const winner = rankedPlayers[0] ?? null;
  const isTie =
    rankedPlayers.length > 1 &&
    (totals[rankedPlayers[0].id] ?? 0) === (totals[rankedPlayers[1].id] ?? 0);
  const showCelebration =
    state.phase === "finished" && !celebrationDismissed && !!winner;
  const celebrationStandings = rankedPlayers.map((player) => ({
    id: player.id,
    name: player.name,
    color: player.color,
    score: totals[player.id] ?? 0,
  }));

  return (
    <main style={gameThemes.olympics.style} className="bg-(--sf-bg) px-3 sm:px-6 py-4 min-h-screen text-(--sf-text-strong)">
      <div className="mx-auto max-w-4xl">
        {header(t.olympics.tag, t.olympics.overviewTitle)}

        {state.phase === "finished" ? (
          <button
            onClick={() => setCelebrationDismissed(false)}
            className="bg-(--accent)/10 hover:bg-(--accent)/20 mb-4 px-4 py-3 border border-(--accent)/40 rounded-lg w-full font-black text-(--accent-2) text-lg text-center"
            type="button"
          >
            {"\u{1F3C6} "}
            {isTie
              ? t.olympics.championTie
              : winner
                ? format(t.olympics.championTitle, { name: winner.name })
                : t.olympics.allDoneBanner}
            <span className="block mt-0.5 font-semibold text-(--sf-text-subtle) text-xs">
              {t.celebration.showResult}
            </span>
          </button>
        ) : null}

        {/* GESAMTWERTUNG */}
        <section className="bg-(--sf-surface-2)/90 mb-4 p-4 border border-(--accent)/20 rounded-lg">
          <h2 className="mb-3 font-black text-xl">{t.olympics.overviewTitle}</h2>

          <ol className="space-y-2">
            {rankedPlayers.map((player, index) => {
              const rank = leaderboardRanks[index] ?? index + 1;
              const medalCount = medalCounts[player.id];

              return (
                <li
                  key={player.id}
                  className="flex items-center gap-3 bg-(--sf-surface) px-3 py-3 border border-(--sf-text)/10 rounded-lg min-w-0"
                  style={{ boxShadow: `inset 5px 0 0 ${player.color}` }}
                >
                  <span className="flex-none w-8 text-2xl text-center">
                    {medals[rank - 1] ?? `${rank}.`}
                  </span>
                  <PlayerAvatar color={player.color} size="lg" />
                  <span className="flex-1 min-w-0 font-bold text-lg truncate">
                    {player.name}
                    {medalCount ? (
                      <span className="block font-normal text-(--sf-text-subtle) text-xs">
                        {"\u{1F947}"} {medalCount.gold} · {"\u{1F948}"}{" "}
                        {medalCount.silver} · {"\u{1F949}"} {medalCount.bronze}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex-none font-black text-3xl">
                    {totals[player.id] ?? 0}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        {/* DISZIPLINEN */}
        <section className="bg-(--sf-surface-2)/90 p-4 border border-(--accent)/20 rounded-lg">
          <h2 className="mb-3 font-black text-xl">{t.olympics.disciplinesHeader}</h2>

          <div className="space-y-3">
            {state.disciplines.map((discipline, index) => {
              const isCurrent = index === state.currentIndex && !discipline.done;
              const title = disciplineTitle(discipline, typeLabels[discipline.type]);

              return (
                <div
                  key={discipline.id}
                  className={`rounded-lg border p-4 ${
                    discipline.done
                      ? "border-(--sf-text)/10 bg-(--sf-surface)"
                      : isCurrent
                        ? "border-(--accent) bg-(--accent)/10"
                        : "border-(--sf-text)/10 bg-(--sf-surface) opacity-60"
                  }`}
                >
                  <div className="flex justify-between items-center gap-3">
                    <div className="min-w-0">
                      <p className="font-bold truncate">
                        {index + 1}. {title}
                      </p>
                      <p className="text-(--sf-text-subtle) text-xs">
                        {discipline.done
                          ? t.olympics.statusDone
                          : isCurrent
                            ? t.olympics.statusCurrent
                            : t.olympics.statusPending}
                      </p>
                    </div>
                  </div>

                  {discipline.done ? (
                    <ol className="gap-2 grid grid-cols-2 sm:grid-cols-3 mt-3">
                      {[...state.players]
                        .sort(
                          (left, right) =>
                            (discipline.ranks?.[left.id] ?? 99) -
                            (discipline.ranks?.[right.id] ?? 99),
                        )
                        .map((player) => (
                          <li
                            key={player.id}
                            className="flex items-center gap-1.5 bg-(--sf-bg) px-2 py-1.5 rounded-md text-xs"
                          >
                            <PlayerAvatar color={player.color} size="sm" />
                            <span className="flex-1 min-w-0 font-bold truncate">
                              {player.name}
                            </span>
                            <span className="flex-none text-(--sf-text-subtle)">
                              {format(t.olympics.disciplineDoneBadge, {
                                rank: discipline.ranks?.[player.id] ?? "-",
                                points: discipline.points?.[player.id] ?? 0,
                              })}
                            </span>
                          </li>
                        ))}
                    </ol>
                  ) : isCurrent && isHost ? (
                    <div className="mt-3">
                      {discipline.type === "custom" ? (
                        <button
                          onClick={() => setRankModalOpen(true)}
                          className="bg-(--accent) px-4 py-3 rounded-md w-full font-black text-(--on-accent)"
                          type="button"
                        >
                          {t.olympics.enterCustomResultButton}
                        </button>
                      ) : !discipline.gameId ? (
                        <button
                          onClick={startDiscipline}
                          disabled={starting}
                          className="bg-(--accent) disabled:opacity-60 px-4 py-3 rounded-md w-full font-black text-(--on-accent)"
                          type="button"
                        >
                          {starting
                            ? t.common.creatingGame
                            : t.olympics.startDisciplineButton}
                        </button>
                      ) : disciplineFinished ? (
                        <button
                          onClick={takeOverResult}
                          className="bg-(--accent) px-4 py-3 rounded-md w-full font-black text-(--on-accent)"
                          type="button"
                        >
                          {t.olympics.enterResultButton}
                        </button>
                      ) : (
                        <div className="space-y-2">
                          <button
                            onClick={() =>
                              router.push(`/${discipline.type}/${discipline.gameId}`)
                            }
                            className="px-4 py-3 border border-(--accent)/40 rounded-md w-full font-bold text-(--accent-2)"
                            type="button"
                          >
                            {t.olympics.continueDisciplineButton}
                          </button>
                          <p className="text-(--sf-text-subtle) text-xs text-center">
                            {t.olympics.disciplineInProgressHint}
                          </p>
                        </div>
                      )}
                    </div>
                  ) : isCurrent && discipline.type !== "custom" && discipline.gameId ? (
                    <div className="mt-3">
                      <button
                        onClick={() =>
                          router.push(`/${discipline.type}/${discipline.gameId}`)
                        }
                        className="px-4 py-3 border border-(--accent)/40 rounded-md w-full font-bold text-(--accent-2)"
                        type="button"
                      >
                        {t.olympics.continueDisciplineButton}
                      </button>
                      <p className="mt-2 text-(--sf-text-subtle) text-xs text-center">
                        {t.olympics.waitingForHostHint}
                      </p>
                    </div>
                  ) : isCurrent ? (
                    <p className="mt-2 text-(--sf-text-subtle) text-xs">
                      {t.olympics.waitingForHostHint}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {rankModalOpen && currentDiscipline ? (
        <RankModal
          players={state.players}
          onConfirm={confirmCustomRanking}
          onClose={() => setRankModalOpen(false)}
        />
      ) : null}

      {showCelebration ? (
        <WinnerCelebration
          gameType="olympics"
          gameLabel={state.lobbyName || t.olympics.tag}
          standings={celebrationStandings}
          code={game.code}
          lobbyName={state.lobbyName}
          scoreUnit={t.celebration.pointsLabel}
          onClose={() => setCelebrationDismissed(true)}
          rematchState={isHost && !state.olympics ? state : null}
        />
      ) : null}
    </main>
  );
}
