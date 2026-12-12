"use client";

import { gameThemes } from "@/lib/gameThemes";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { getClientId } from "@/lib/clientId";
import { createGame } from "@/lib/games/createGame";
import { rematchPlayers, useRematchPrefill } from "@/lib/games/rematch";
import { baseColorOptions as colorOptions } from "@/lib/colors";
import { useI18n } from "@/lib/i18n";
import { hasDuplicateNames } from "@/lib/playerValidation";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PlayerEditor } from "@/components/PlayerEditor";
import { SetupModes } from "@/components/SetupModes";
import type {
  DeviceMode,
  Phase10Mode,
  Phase10State,
  Player,
  WriteMode,
} from "@/types/gameTypes";

const PLAYER_COUNTS = [2, 3, 4, 5, 6];

const createPlayers = (count: number): Player[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `player-${i + 1}`,
    name: "",
    color: colorOptions[i % colorOptions.length].value,
  }));

export default function Phase10Setup() {
  const router = useRouter();
  const { t } = useI18n();

  const [playerCount, setPlayerCount] = useState(3);
  const [deviceMode, setDeviceMode] = useState<DeviceMode>("single");
  const [writeMode, setWriteMode] = useState<WriteMode>("host");
  const [mode, setMode] = useState<Phase10Mode>("classic");
  const [evenOnly, setEvenOnly] = useState(false);
  const [startDealerIndex, setStartDealerIndex] = useState(0);
  const [players, setPlayers] = useState<Player[]>(() => createPlayers(3));
  const [lobbyName, setLobbyName] = useState("");
  const [loading, setLoading] = useState(false);

  useRematchPrefill<Phase10State>("phase10", (previous) => {
    setPlayerCount(previous.players.length);
    setPlayers(rematchPlayers(previous.players));
    setMode(previous.mode);
    setEvenOnly(previous.evenOnly);
    // Neues Spiel: der nächste Spieler gibt zuerst.
    setStartDealerIndex(
      ((previous.startDealerIndex ?? 0) + 1) % previous.players.length,
    );
    setDeviceMode(previous.deviceMode);
    setWriteMode(previous.writeMode);
    setLobbyName(previous.lobbyName ?? "");
  });

  const allNamesFilled = players.every((player) => player.name.trim());
  const duplicateNames = hasDuplicateNames(players);
  const canStart = allNamesFilled && !duplicateNames;

  const updatePlayer = (i: number, key: "name" | "color", value: string) => {
    setPlayers((current) =>
      current.map((player, index) =>
        index === i ? { ...player, [key]: value } : player,
      ),
    );
  };

  const updatePlayerCount = (count: number) => {
    setPlayerCount(count);
    setStartDealerIndex((current) => (current < count ? current : 0));
    setPlayers((current) =>
      Array.from({ length: count }, (_, index) => {
        return (
          current[index] ?? {
            id: `player-${index + 1}`,
            name: "",
            color: colorOptions[index % colorOptions.length].value,
          }
        );
      }),
    );
  };

  const startGame = async () => {
    if (!canStart) {
      return;
    }

    setLoading(true);

    try {
      const cleanPlayers: Player[] = players.map((player) => ({
        id: player.id,
        name: player.name.trim(),
        color: player.color,
        claimedBy: null,
      }));

      const state: Phase10State = {
        gameType: "phase10",
        playerCount,
        deviceMode,
        writeMode,
        players: cleanPlayers,
        phase: deviceMode === "multi" ? "lobby" : "playing",
        lobbyName: lobbyName.trim() || undefined,
        hostId: getClientId(),
        mode,
        evenOnly,
        startDealerIndex,
        rounds: [],
      };

      const game = await createGame(state);

      if (!game) {
        return;
      }

      router.push(`/phase10/${game.id}`);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const optionClass = (active: boolean) =>
    `rounded-md px-3 py-3 text-sm font-bold ${
      active
        ? "bg-(--accent) text-(--on-accent)"
        : "bg-(--sf-surface) text-(--sf-text-muted)"
    }`;

  return (
    <main
      style={gameThemes.phase10.style}
      className="bg-(--sf-bg) px-4 sm:px-6 py-5 min-h-screen text-(--sf-text-strong)"
    >
      <div className="mx-auto max-w-5xl">
        <div className="flex justify-between items-center mb-5">
          <button
            onClick={() => router.push("/")}
            className="px-3 py-2 border border-(--sf-text)/15 rounded-md text-(--sf-text-muted) text-sm"
            type="button"
          >
            {t.common.back}
          </button>
          <LanguageSwitcher />
          <ThemeToggle />
        </div>

        <header className="flex items-center gap-4 mb-6">
          <Image
            src="/Logo.png"
            alt="ScoreForge Logo"
            width={80}
            height={80}
            className="border border-(--accent)/35 rounded-lg w-16 h-16 object-cover"
          />

          <div>
            <p className="font-semibold text-(--accent) text-sm uppercase tracking-[0.18em]">
              {t.phase10.setupTag}
            </p>
            <h1 className="mt-1 font-black text-3xl sm:text-5xl">
              {t.common.prepareGame}
            </h1>
          </div>
        </header>

        <div className="gap-4 grid lg:grid-cols-[0.85fr_1.15fr]">
          {/* LEFT */}
          <section className="bg-(--sf-surface-2)/90 p-4 border border-(--accent)/20 rounded-lg">
            <label className="font-bold text-(--sf-text) text-sm">
              {t.common.playerCount}
            </label>
            <div className="gap-2 grid grid-cols-5 mt-3">
              {PLAYER_COUNTS.map((count) => (
                <button
                  key={count}
                  onClick={() => updatePlayerCount(count)}
                  className={`rounded-md px-3 py-3 font-black ${
                    playerCount === count
                      ? "bg-(--accent) text-(--on-accent)"
                      : "bg-(--sf-surface) text-(--sf-text-muted)"
                  }`}
                  type="button"
                >
                  {count}
                </button>
              ))}
            </div>

            {/* VARIANTE */}
            <div className="mt-5">
              <label className="font-bold text-(--sf-text) text-sm">
                {t.phase10.modeLabel}
              </label>
              <div className="gap-2 grid grid-cols-2 mt-2">
                {(
                  [
                    ["classic", t.phase10.modeClassic],
                    ["fixedHands", t.phase10.modeFixed],
                  ] as [Phase10Mode, string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setMode(value)}
                    className={optionClass(mode === value)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-(--sf-text-subtle) text-xs">
                {mode === "classic"
                  ? t.phase10.modeClassicHint
                  : t.phase10.modeFixedHint}
              </p>
            </div>

            {/* PHASEN */}
            <div className="mt-5">
              <label className="font-bold text-(--sf-text) text-sm">
                {t.phase10.evenOnlyLabel}
              </label>
              <div className="gap-2 grid grid-cols-2 mt-2">
                <button
                  onClick={() => setEvenOnly(false)}
                  className={optionClass(!evenOnly)}
                  type="button"
                >
                  {t.phase10.evenOnlyOff}
                </button>
                <button
                  onClick={() => setEvenOnly(true)}
                  className={optionClass(evenOnly)}
                  type="button"
                >
                  {t.phase10.evenOnlyOn}
                </button>
              </div>
              {evenOnly ? (
                <p className="mt-1.5 text-(--sf-text-subtle) text-xs">
                  {t.phase10.evenOnlyHint}
                </p>
              ) : null}
            </div>

            {/* ERSTER GEBER */}
            <div className="mt-5">
              <label className="font-bold text-(--sf-text) text-sm">
                {t.phase10.startDealerLabel}
              </label>
              <div className="flex flex-wrap gap-2 mt-2">
                {players.map((player, index) => (
                  <button
                    key={player.id}
                    onClick={() => setStartDealerIndex(index)}
                    className={`${optionClass(startDealerIndex === index)} max-w-[10rem] truncate`}
                    style={{ boxShadow: `inset 3px 0 0 ${player.color}` }}
                    type="button"
                  >
                    {player.name.trim() || `#${index + 1}`}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-(--sf-text-subtle) text-xs">
                {t.phase10.startDealerHint}
              </p>
            </div>

            {/* MODES */}
            <div className="mt-5">
              <SetupModes
                deviceMode={deviceMode}
                writeMode={writeMode}
                onDeviceModeChange={setDeviceMode}
                onWriteModeChange={setWriteMode}
              />
            </div>

            {deviceMode === "multi" ? (
              <div className="mt-5">
                <label className="font-bold text-(--sf-text) text-sm">
                  {t.common.lobbyName}
                </label>
                <input
                  className="bg-(--sf-bg) mt-2 px-3 py-3 border border-(--sf-text)/10 focus:border-(--accent) rounded-md outline-none w-full"
                  value={lobbyName}
                  onChange={(event) => setLobbyName(event.target.value)}
                  placeholder={t.common.lobbyNamePlaceholder}
                  maxLength={40}
                />
              </div>
            ) : null}
          </section>

          {/* RIGHT */}
          <section className="bg-(--sf-surface-2)/90 p-4 border border-(--accent)/20 rounded-lg">
            <div className="flex justify-between mb-4">
              <h2 className="font-black text-xl">{t.common.players}</h2>
              <span className="text-(--sf-text-subtle) text-sm">
                {t.common.nameAndColor}
              </span>
            </div>

            <PlayerEditor
              players={players}
              onUpdate={updatePlayer}
              colorOptions={colorOptions}
            />

            <button
              onClick={startGame}
              disabled={loading || !canStart}
              className="bg-(--accent) disabled:opacity-50 mt-5 px-5 py-4 rounded-lg w-full font-black text-(--on-accent) disabled:cursor-not-allowed"
            >
              {loading ? t.common.creatingGame : t.common.startGame}
            </button>
            {!allNamesFilled ? (
              <p className="mt-2 text-(--sf-text-subtle) text-xs text-center">
                {t.common.fillAllNames}
              </p>
            ) : duplicateNames ? (
              <p className="mt-2 text-[#ef5b2a] text-xs text-center">
                {t.common.duplicateNames}
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </main>
  );
}
