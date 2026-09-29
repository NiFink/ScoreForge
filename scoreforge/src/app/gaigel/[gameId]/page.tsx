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
import { RoundModal } from "./RoundModal";
import type {
  DeviceMode,
  GaigelRound,
  GaigelState,
  WriteMode,
} from "@/types/gameTypes";
import {
  countHinrundeRounds,
  getGaigelParties,
  getGaigelMarks,
  isCleanupActive,
  isGaigelGameOver,
  rankGaigelParties,
  tallyMarks,
} from "@/features/gaigel/utils";

export default function GaigelGame({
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
  } = useGame<GaigelState>(gameId);

  const [editingRoundIndex, setEditingRoundIndex] = useState<number | null>(
    null,
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);

  const parties = useMemo(
    () => (state ? getGaigelParties(state.players, state.teams) : []),
    [state],
  );
  const rounds = useMemo(() => state?.rounds ?? [], [state]);
  const marks = useMemo(
    () => getGaigelMarks(rounds, parties),
    [rounds, parties],
  );
  const tallies = useMemo(
    () =>
      Object.fromEntries(
        parties.map((party) => [party.id, tallyMarks(marks[party.id] ?? [])]),
      ),
    [marks, parties],
  );
  const ranked = useMemo(
    () => rankGaigelParties(parties, tallies),
    [parties, tallies],
  );

  const gameOver = !!state && isGaigelGameOver(state);
  const cleanupActive = !!state && isCleanupActive(state);
  const leader = ranked[0] ?? null;
  const showCelebration = gameOver && !celebrationDismissed && !!leader;

  const celebrationStandings: CelebrationStanding[] = ranked.map((party) => ({
    id: party.id,
    name: party.name,
    color: party.color,
    score: tallies[party.id]?.striche ?? 0,
    detail:
      (tallies[party.id]?.gigackel ?? 0) > 0
        ? `\u{1F414} ${tallies[party.id]?.gigackel} ${t.gaigel.gigackel}`
        : undefined,
  }));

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

  const saveRound = (round: GaigelRound) => {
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
      (next) => isGaigelGameOver(next),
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
      (next) => isGaigelGameOver(next),
    );

    setIsModalOpen(false);
  };

  const startCleanup = () => {
    mutateState((current) => ({ ...current, cleanupStarted: true }));
  };

  const setFinished = (finished: boolean) => {
    mutateState(
      (current) => ({
        ...current,
        phase: finished ? "finished" : "playing",
      }),
      (next) => isGaigelGameOver(next),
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
        style={gameThemes.gaigel.style}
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
    return <GameSkeleton gameType="gaigel" />;
  }

  const hinrundeCount = countHinrundeRounds(rounds);
  const progressLabel =
    state.mode === "putzen"
      ? cleanupActive
        ? t.gaigel.rueckrunde
        : state.roundLimit !== null
          ? `${t.gaigel.hinrunde} · ${format(t.gaigel.roundProgress, {
              n: Math.min(hinrundeCount + 1, state.roundLimit),
              total: state.roundLimit,
            })}`
          : t.gaigel.hinrunde
      : state.roundLimit !== null
        ? format(t.gaigel.roundProgress, {
            n: Math.min(rounds.length + 1, state.roundLimit),
            total: state.roundLimit,
          })
        : `${t.common.round} ${rounds.length + 1}`;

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
          totals={{}}
          minPlayers={2}
          maxPlayers={5}
          // Runden hängen an festen Spielern/Teams -> kein Hinzufügen/Entfernen.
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
            <p className="text-(--sf-text-subtle)">{t.gaigel.modeShort}</p>
            <p className="font-black">
              {state.mode === "putzen"
                ? t.gaigel.modePutzen
                : t.gaigel.modeFewest}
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
        style={gameThemes.gaigel.style}
        className="bg-(--sf-bg) px-3 sm:px-6 py-4 min-h-screen text-(--sf-text-strong)"
      >
        <div className="mx-auto max-w-5xl">
          {header(t.gaigel.lobbyTag, t.lobby.header)}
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
            groups={
              state.teams && state.players.length === 4
                ? [
                    { title: t.gaigel.team1, indexes: [0, 2] },
                    { title: t.gaigel.team2, indexes: [1, 3] },
                  ]
                : undefined
            }
          />
        </div>
      </main>
    );
  }

  const canAddRound = canWrite && !gameOver;
  const canStartCleanup =
    canWrite && state.mode === "putzen" && !cleanupActive && !gameOver;

  return (
    <main
      style={gameThemes.gaigel.style}
      className="bg-(--sf-bg) px-3 sm:px-6 py-4 min-h-screen text-(--sf-text-strong)"
    >
      <div className={`mx-auto max-w-5xl ${canAddRound ? "pb-28" : ""}`}>
        {header(t.gaigel.tag, t.gaigel.striche)}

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
            {format(
              state.mode === "putzen" && (tallies[leader.id]?.striche ?? 0) === 0
                ? t.gaigel.cleanWinnerBanner
                : t.gaigel.winnerBanner,
              { name: leader.name },
            )}
            <span className="block mt-0.5 font-semibold text-(--sf-text-subtle) text-xs">
              {t.celebration.showResult}
            </span>
          </button>
        ) : (
          <div className="flex flex-wrap justify-between items-center gap-2 bg-(--sf-surface) mb-4 px-4 py-3 border border-(--accent)/25 rounded-lg">
            <div>
              <p className="font-black">{progressLabel}</p>
              {cleanupActive ? (
                <p className="text-(--sf-text-subtle) text-xs">
                  {rounds.some((round) => round.cleanup)
                    ? t.gaigel.cleanupHint
                    : t.gaigel.cleanupNext}
                </p>
              ) : null}
            </div>
            {canStartCleanup ? (
              <button
                onClick={startCleanup}
                className="px-3 py-2 border border-(--accent)/50 rounded-md font-bold text-sm"
                type="button"
              >
                {t.gaigel.startCleanup}
              </button>
            ) : null}
          </div>
        )}

        {/* ÜBERSICHT: Spieler untereinander, pro Runde geht es rechts weiter
            (I = Strich, V = Gigackel). Geputztes bleibt durchgestrichen stehen. */}
        <section className="bg-(--sf-surface-2)/90 mb-4 p-4 border border-(--accent)/20 rounded-lg">
          <h2 className="mb-3 font-black text-xl">{t.gaigel.overviewHeader}</h2>
          <div className="space-y-2">
            {parties.map((party) => {
              const list = marks[party.id] ?? [];
              const tally = tallies[party.id] ?? { striche: 0, gigackel: 0 };

              return (
                <div
                  key={party.id}
                  className="flex items-center gap-3 bg-(--sf-bg) p-3 border border-(--sf-text)/10 rounded-lg"
                  style={{ boxShadow: `inset 4px 0 0 ${party.color}` }}
                >
                  <p className="w-24 sm:w-40 font-bold truncate shrink-0">
                    {party.name}
                  </p>
                  <p className="flex-1 min-w-0 font-mono font-black text-xl break-all tracking-[0.2em]">
                    {list.length === 0 ? (
                      <span className="text-(--sf-text-subtle)">–</span>
                    ) : (
                      list.map((mark, index) => (
                        <span
                          key={index}
                          className={
                            mark.cleaned
                              ? "line-through decoration-2 decoration-[#ef5b2a] opacity-40"
                              : mark.kind === "V"
                                ? "text-(--accent)"
                                : ""
                          }
                        >
                          {mark.kind}
                        </span>
                      ))
                    )}
                  </p>
                  <div className="text-right shrink-0">
                    <p className="font-black text-2xl leading-none">
                      {tally.striche}
                    </p>
                    {tally.gigackel > 0 ? (
                      <p className="mt-1 text-(--sf-text-subtle) text-xs whitespace-nowrap">
                        {"\u{1F414} "}
                        {tally.gigackel}
                      </p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* RUNDEN (zum Bearbeiten) */}
        <section className="bg-(--sf-surface-2)/90 p-4 border border-(--accent)/20 rounded-lg">
          <h2 className="mb-3 font-black text-xl">{t.gaigel.roundHistory}</h2>

          {rounds.length === 0 ? (
            <p className="py-6 text-(--sf-text-subtle) text-sm text-center">
              {t.gaigel.noRounds}
            </p>
          ) : (
            <div className="space-y-1">
              {rounds.map((round, index) => {
                const winner = parties.find(
                  (party) => party.id === round.winnerPartyId,
                );
                const gigackelNames = parties
                  .filter((party) => round.gigackelPartyIds.includes(party.id))
                  .map((party) => party.name);

                return (
                  <button
                    key={index}
                    onClick={() => openExistingRound(index)}
                    disabled={!canWrite}
                    className="flex items-center gap-3 enabled:hover:bg-(--sf-surface) px-3 py-2 border-(--sf-text)/10 border-t w-full text-sm text-left"
                    style={
                      winner
                        ? { boxShadow: `inset 3px 0 0 ${winner.color}` }
                        : undefined
                    }
                    type="button"
                  >
                    <span className="w-6 font-black">{index + 1}</span>
                    <span className="flex-1 min-w-0 truncate">
                      {"\u{1F3C6} "}
                      <span className="font-bold">{winner?.name ?? "?"}</span>{" "}
                      {t.gaigel.wins}
                      {gigackelNames.length > 0 ? (
                        <span className="text-(--sf-text-subtle)">
                          {" · \u{1F414} "}
                          {gigackelNames.join(", ")} {t.gaigel.noTrick}
                        </span>
                      ) : null}
                    </span>
                    {round.cleanup ? (
                      <span className="bg-(--accent)/15 px-2 py-0.5 rounded-md font-bold text-[10px] uppercase shrink-0">
                        {t.gaigel.cleanupBadge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
          {canWrite ? (
            state.phase === "finished" ? (
              <button
                onClick={() => setFinished(false)}
                className="mt-4 px-4 py-3 border border-(--sf-text)/15 rounded-md w-full font-black text-(--sf-text-muted)"
                type="button"
              >
                {t.gaigel.resumeGameButton}
              </button>
            ) : !gameOver ? (
              <button
                onClick={() => setFinished(true)}
                className="mt-4 px-4 py-3 border border-(--accent-2)/40 rounded-md w-full font-bold text-(--sf-text-subtle) text-sm"
                type="button"
              >
                {t.gaigel.endGameButton}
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
              {t.gaigel.newRound}
            </button>
          </div>
        </div>
      ) : null}

      {isModalOpen ? (
        <RoundModal
          parties={parties}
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
          cleanup={cleanupActive}
          canDelete={editingRoundIndex !== null}
          onSave={saveRound}
          onDelete={deleteRound}
          onClose={() => setIsModalOpen(false)}
        />
      ) : null}

      {showCelebration ? (
        <WinnerCelebration
          gameType="gaigel"
          gameLabel={state.lobbyName || t.gaigel.tag}
          standings={celebrationStandings}
          code={game.code}
          lobbyName={state.lobbyName}
          scoreUnit={t.gaigel.striche}
          onClose={() => setCelebrationDismissed(true)}
          rematchState={isHost ? state : null}
        />
      ) : null}
    </main>
  );
}
