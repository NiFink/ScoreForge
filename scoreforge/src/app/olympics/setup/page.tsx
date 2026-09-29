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
import {
  OLYMPICS_DISCIPLINE_TYPES,
  pointsPreview,
} from "@/features/olympics/utils";
import { DisciplineSettingsModal } from "./DisciplineSettingsModal";
import type {
  DeviceMode,
  OlympicsDiscipline,
  OlympicsDisciplineSettings,
  OlympicsDisciplineType,
  OlympicsScoringMode,
  OlympicsState,
  Player,
  WriteMode,
} from "@/types/gameTypes";

// Disziplinen, für die es eigene Solo-Setup-Optionen gibt, die sich über das
// Einstellungen-Popup nachträglich konfigurieren lassen (Kniffel hat keine
// eigenen Optionen, "custom" wird ohnehin von Hand gewertet).
const CONFIGURABLE_DISCIPLINE_TYPES = new Set<OlympicsDisciplineType>([
  "wizard",
  "doomlings",
  "universal",
  "maexle",
]);

const createPlayers = (count: number): Player[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `player-${i + 1}`,
    name: "",
    color: colorOptions[i % colorOptions.length].value,
  }));

const makeDisciplineId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `discipline-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function OlympicsSetup() {
  const router = useRouter();
  const { t } = useI18n();

  const [playerCount, setPlayerCount] = useState(4);
  const [deviceMode, setDeviceMode] = useState<DeviceMode>("single");
  const [writeMode, setWriteMode] = useState<WriteMode>("host");
  const [scoringMode, setScoringMode] = useState<OlympicsScoringMode>("placement");
  const [disciplines, setDisciplines] = useState<OlympicsDiscipline[]>([]);
  const [players, setPlayers] = useState<Player[]>(() => createPlayers(4));
  const [lobbyName, setLobbyName] = useState("");
  const [loading, setLoading] = useState(false);

  useRematchPrefill<OlympicsState>("olympics", (previous) => {
    setPlayerCount(previous.players.length);
    setPlayers(rematchPlayers(previous.players));
    setScoringMode(previous.scoringMode);
    // Nur Aufbau übernehmen - Disziplin-Spiele und Ergebnisse starten neu.
    setDisciplines(
      previous.disciplines.map((discipline) => ({
        id: discipline.id,
        type: discipline.type,
        label: discipline.label,
        settings: discipline.settings,
      })),
    );
    setDeviceMode(previous.deviceMode);
    setWriteMode(previous.writeMode);
    setLobbyName(previous.lobbyName ?? "");
  });
  const [settingsDisciplineId, setSettingsDisciplineId] = useState<string | null>(
    null,
  );

  const allNamesFilled = players.every((player) => player.name.trim());
  const duplicateNames = hasDuplicateNames(players);
  const canStart = allNamesFilled && !duplicateNames && disciplines.length > 0;

  const typeLabels: Record<OlympicsDisciplineType, string> = {
    wizard: t.wizard.tag,
    doomlings: t.doomlings.tag,
    universal: t.universal.tag,
    kniffel: t.kniffel.tag,
    maexle: t.maexle.tag,
    custom: t.olympics.customType,
  };

  const updatePlayer = (i: number, key: "name" | "color", value: string) => {
    setPlayers((current) =>
      current.map((player, index) =>
        index === i ? { ...player, [key]: value } : player,
      ),
    );
  };

  const addDiscipline = (type: OlympicsDisciplineType) => {
    setDisciplines((current) => [
      ...current,
      {
        id: makeDisciplineId(),
        type,
        label: type === "custom" || type === "universal" ? "" : undefined,
      },
    ]);
  };

  const removeDiscipline = (id: string) => {
    setDisciplines((current) => current.filter((d) => d.id !== id));
  };

  const setDisciplineLabel = (id: string, label: string) => {
    setDisciplines((current) =>
      current.map((d) => (d.id === id ? { ...d, label } : d)),
    );
  };

  const setDisciplineSettings = (
    id: string,
    settings: OlympicsDisciplineSettings,
  ) => {
    setDisciplines((current) =>
      current.map((d) => (d.id === id ? { ...d, settings } : d)),
    );
    setSettingsDisciplineId(null);
  };

  const settingsDiscipline = disciplines.find(
    (d) => d.id === settingsDisciplineId,
  );

  const moveDiscipline = (index: number, direction: -1 | 1) => {
    setDisciplines((current) => {
      const target = index + direction;

      if (target < 0 || target >= current.length) {
        return current;
      }

      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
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

      const state: OlympicsState = {
        gameType: "olympics",
        playerCount,
        deviceMode,
        writeMode,
        players: cleanPlayers,
        phase: deviceMode === "multi" ? "lobby" : "playing",
        lobbyName: lobbyName.trim() || undefined,
        hostId: getClientId(),
        disciplines,
        currentIndex: 0,
        scoringMode,
      };

      const game = await createGame(state);

      if (!game) {
        return;
      }

      router.push(`/olympics/${game.id}`);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const preview = pointsPreview(scoringMode, playerCount);

  return (
    <main
      style={gameThemes.olympics.style}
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
              {t.olympics.setupTag}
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

            <div className="gap-2 grid grid-cols-4 mt-3">
              {[2, 3, 4, 5, 6, 7, 8].map((count) => (
                <button
                  key={count}
                  onClick={() => {
                    setPlayerCount(count);
                    setPlayers((current) =>
                      Array.from({ length: count }, (_, index) => {
                        return (
                          current[index] ?? {
                            id: `player-${index + 1}`,
                            name: "",
                            color:
                              colorOptions[index % colorOptions.length].value,
                          }
                        );
                      }),
                    );
                  }}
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

            {/* DISCIPLINES */}
            <div className="mt-5">
              <label className="font-bold text-(--sf-text) text-sm">
                {t.olympics.disciplinesLabel}
              </label>
              <p className="mt-1 text-(--sf-text-subtle) text-xs">
                {t.olympics.disciplinesHint}
              </p>

              <div className="flex flex-wrap gap-2 mt-3">
                {OLYMPICS_DISCIPLINE_TYPES.map((type) => (
                  <button
                    key={type}
                    onClick={() => addDiscipline(type)}
                    className="bg-(--sf-surface) px-3 py-2 rounded-md font-bold text-(--sf-text-muted) text-sm"
                    type="button"
                  >
                    {"+ "}
                    {typeLabels[type]}
                  </button>
                ))}
              </div>

              {disciplines.length === 0 ? (
                <p className="mt-4 text-(--sf-text-subtle) text-sm">
                  {t.olympics.noDisciplinesHint}
                </p>
              ) : (
                <ol className="space-y-2 mt-4">
                  {disciplines.map((discipline, index) => (
                    <li
                      key={discipline.id}
                      className="flex items-center gap-2 bg-(--sf-surface) p-3 border border-(--sf-text)/10 rounded-lg"
                    >
                      <span className="flex-none font-black text-(--sf-text-subtle) text-sm w-6 text-center">
                        {index + 1}.
                      </span>

                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm">
                          {typeLabels[discipline.type]}
                        </p>
                        {discipline.type === "custom" ||
                        discipline.type === "universal" ? (
                          <input
                            value={discipline.label ?? ""}
                            onChange={(event) =>
                              setDisciplineLabel(discipline.id, event.target.value)
                            }
                            placeholder={
                              discipline.type === "custom"
                                ? t.olympics.customLabelPlaceholder
                                : t.olympics.universalLabelPlaceholder
                            }
                            className="bg-(--sf-bg) mt-1 px-2 py-1.5 border border-(--sf-text)/10 focus:border-(--accent) rounded-md outline-none w-full text-sm"
                            maxLength={30}
                          />
                        ) : null}
                      </div>

                      <div className="flex flex-none items-center gap-1">
                        {CONFIGURABLE_DISCIPLINE_TYPES.has(discipline.type) ? (
                          <button
                            onClick={() => setSettingsDisciplineId(discipline.id)}
                            aria-label={t.olympics.settingsButton}
                            title={t.olympics.settingsButton}
                            className={`px-2 py-1.5 rounded-md border ${
                              discipline.settings
                                ? "border-(--accent) text-(--accent-2)"
                                : "border-(--sf-text)/15 text-(--sf-text-muted)"
                            }`}
                            type="button"
                          >
                            {"⚙"}
                          </button>
                        ) : null}
                        <button
                          onClick={() => moveDiscipline(index, -1)}
                          disabled={index === 0}
                          aria-label={t.olympics.moveUpButton}
                          className="disabled:opacity-30 px-2 py-1.5 border border-(--sf-text)/15 rounded-md text-(--sf-text-muted)"
                          type="button"
                        >
                          {"↑"}
                        </button>
                        <button
                          onClick={() => moveDiscipline(index, 1)}
                          disabled={index === disciplines.length - 1}
                          aria-label={t.olympics.moveDownButton}
                          className="disabled:opacity-30 px-2 py-1.5 border border-(--sf-text)/15 rounded-md text-(--sf-text-muted)"
                          type="button"
                        >
                          {"↓"}
                        </button>
                        <button
                          onClick={() => removeDiscipline(discipline.id)}
                          aria-label={t.olympics.removeDisciplineButton}
                          className="px-2 py-1.5 border border-[#ef5b2a]/40 rounded-md text-[#ef5b2a]"
                          type="button"
                        >
                          {"✕"}
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {/* SCORING MODE */}
            <div className="mt-5">
              <label className="font-bold text-(--sf-text) text-sm">
                {t.olympics.scoringModeLabel}
              </label>
              <div className="space-y-2 mt-2">
                {(
                  [
                    [
                      "placement",
                      t.olympics.scoringModePlacement,
                      t.olympics.scoringModePlacementHint,
                    ],
                    [
                      "olympic",
                      t.olympics.scoringModeOlympic,
                      t.olympics.scoringModeOlympicHint,
                    ],
                  ] as const
                ).map(([value, label, hint]) => (
                  <button
                    key={value}
                    onClick={() => setScoringMode(value)}
                    className={`w-full rounded-lg border px-4 py-3 text-left ${
                      scoringMode === value
                        ? "border-(--accent) bg-(--accent)/15"
                        : "border-(--sf-text)/10 bg-(--sf-surface)"
                    }`}
                    type="button"
                  >
                    <span className="block font-bold">{label}</span>
                    <span className="block mt-0.5 text-(--sf-text-subtle) text-xs">
                      {hint}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-(--sf-text-subtle) text-xs">
                {t.olympics.pointsPreviewLabel}: {preview.join(" · ")}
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
            ) : disciplines.length === 0 ? (
              <p className="mt-2 text-(--sf-text-subtle) text-xs text-center">
                {t.olympics.noDisciplinesHint}
              </p>
            ) : null}
          </section>
        </div>
      </div>

      {settingsDiscipline ? (
        <DisciplineSettingsModal
          discipline={settingsDiscipline}
          typeLabel={typeLabels[settingsDiscipline.type]}
          onSave={(settings) =>
            setDisciplineSettings(settingsDiscipline.id, settings)
          }
          onClose={() => setSettingsDisciplineId(null)}
        />
      ) : null}
    </main>
  );
}
