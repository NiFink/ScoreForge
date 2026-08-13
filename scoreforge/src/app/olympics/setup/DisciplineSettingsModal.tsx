"use client";

import { useState } from "react";

import { format, useI18n } from "@/lib/i18n";
import type {
  MaexleEndCondition,
  OlympicsDiscipline,
  OlympicsDisciplineSettings,
  UniversalEndCondition,
  UniversalScoreDirection,
} from "@/types/gameTypes";

const LIVES_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1); // 1..12

type DisciplineSettingsModalProps = {
  discipline: OlympicsDiscipline;
  typeLabel: string;
  onSave: (settings: OlympicsDisciplineSettings) => void;
  onClose: () => void;
};

// Popup, in dem sich die Solo-Setup-Optionen einer bereits ausgewählten
// Olympia-Disziplin nachträglich einstellen lassen (z.B. Wizard-Modus,
// Doomlings-Addons, Universal-Endbedingung, Mäxle-Leben). Ungesetzte Felder
// verhalten sich wie bisher - siehe createDisciplineState in
// features/olympics/utils.
export function DisciplineSettingsModal({
  discipline,
  typeLabel,
  onSave,
  onClose,
}: DisciplineSettingsModalProps) {
  const { t } = useI18n();
  const settings = discipline.settings ?? {};

  const [wizardMode, setWizardMode] = useState(settings.wizardMode ?? "standard");
  const [wizardSpecialCards, setWizardSpecialCards] = useState<string[]>(
    settings.wizardSpecialCards ?? t.wizard.specialCards.map((card) => card.id),
  );

  const [doomlingsAddons, setDoomlingsAddons] = useState<string[]>(
    settings.doomlingsAddons ?? [],
  );
  const [doomlingsSecretScoring, setDoomlingsSecretScoring] = useState(
    settings.doomlingsSecretScoring ?? true,
  );

  const [universalEndCondition, setUniversalEndCondition] =
    useState<UniversalEndCondition>(settings.universalEndCondition ?? "none");
  const [universalScoreDirection, setUniversalScoreDirection] =
    useState<UniversalScoreDirection>(settings.universalScoreDirection ?? "highest");
  const [universalTargetScore, setUniversalTargetScore] = useState(
    settings.universalTargetScore ?? 100,
  );
  const [universalMaxRounds, setUniversalMaxRounds] = useState(
    settings.universalMaxRounds ?? 10,
  );

  const [maexleLivesTotal, setMaexleLivesTotal] = useState(
    settings.maexleLivesTotal ?? 3,
  );
  const [maexleEndCondition, setMaexleEndCondition] = useState<MaexleEndCondition>(
    settings.maexleEndCondition ?? "lastStanding",
  );

  const toggleWizardCard = (id: string) => {
    setWizardSpecialCards((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  const toggleDoomlingsAddon = (addon: string) => {
    setDoomlingsAddons((current) =>
      current.includes(addon)
        ? current.filter((item) => item !== addon)
        : [...current, addon],
    );
  };

  const save = () => {
    switch (discipline.type) {
      case "wizard":
        onSave({ wizardMode, wizardSpecialCards });
        break;
      case "doomlings":
        onSave({ doomlingsAddons, doomlingsSecretScoring });
        break;
      case "universal":
        onSave({
          universalEndCondition,
          universalScoreDirection,
          universalTargetScore,
          universalMaxRounds,
        });
        break;
      case "maexle":
        onSave({ maexleLivesTotal, maexleEndCondition });
        break;
      default:
        onSave({});
    }
  };

  return (
    <div className="z-50 fixed inset-0 place-items-end sm:place-items-center grid bg-black/75 p-3">
      <div className="bg-(--sf-surface) shadow-2xl p-5 border border-(--accent)/25 rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-3 mb-1">
          <p className="font-semibold text-(--accent) text-sm uppercase tracking-[0.16em]">
            {format(t.olympics.settingsModalTitle, { type: typeLabel })}
          </p>
          <button
            onClick={onClose}
            aria-label={t.common.close}
            className="px-3 py-2 border border-(--sf-text)/15 rounded-md text-sm"
            type="button"
          >
            {"✕"}
          </button>
        </div>
        <p className="mb-4 text-(--sf-text-subtle) text-xs">
          {t.olympics.settingsModalHint}
        </p>

        {discipline.type === "wizard" ? (
          <div>
            <label className="font-bold text-(--sf-text) text-sm">
              {t.wizard.modeLabel}
            </label>
            <div className="gap-2 grid grid-cols-2 mt-2">
              {(["standard", "anniversary"] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => setWizardMode(option)}
                  className={`rounded-md px-3 py-3 font-black ${
                    wizardMode === option
                      ? "bg-(--accent) text-(--on-accent)"
                      : "bg-(--sf-bg) text-(--sf-text-muted)"
                  }`}
                  type="button"
                >
                  {option === "standard"
                    ? t.wizard.modeStandard
                    : t.wizard.modeAnniversary}
                </button>
              ))}
            </div>

            {wizardMode === "anniversary" ? (
              <>
                <p className="mt-2 text-(--sf-text-subtle) text-xs">
                  {t.wizard.modeAnniversaryHint}
                </p>
                <p className="mt-4 font-bold text-(--sf-text) text-sm">
                  {t.wizard.specialCardsTitle}
                </p>
                <p className="mt-1 text-(--sf-text-subtle) text-xs">
                  {t.wizard.specialCardsHint}
                </p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {t.wizard.specialCards.map((card) => {
                    const active = wizardSpecialCards.includes(card.id);

                    return (
                      <button
                        key={card.id}
                        onClick={() => toggleWizardCard(card.id)}
                        className={`rounded-md px-3 py-2 text-sm font-bold ${
                          active
                            ? "bg-(--accent-2) text-(--on-accent)"
                            : "bg-(--sf-bg) text-(--sf-text-muted)"
                        }`}
                        type="button"
                      >
                        {card.name}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}
          </div>
        ) : null}

        {discipline.type === "doomlings" ? (
          <div>
            <p className="font-bold text-(--sf-text) text-sm">
              {t.doomlings.addons}
            </p>
            <p className="mt-1 text-(--sf-text-subtle) text-xs">
              {t.doomlings.addonsHint}
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              {["The Meaning of Life"].map((addon) => {
                const active = doomlingsAddons.includes(addon);

                return (
                  <button
                    key={addon}
                    onClick={() => toggleDoomlingsAddon(addon)}
                    className={`rounded-md px-3 py-2 text-sm font-bold ${
                      active
                        ? "bg-(--accent-2) text-(--on-accent)"
                        : "bg-(--sf-bg) text-(--sf-text-muted)"
                    }`}
                    type="button"
                  >
                    {addon}
                  </button>
                );
              })}
            </div>

            <p className="mt-5 font-bold text-(--sf-text) text-sm">
              {t.doomlings.secretModeLabel}
            </p>
            <div className="gap-2 grid grid-cols-2 mt-2">
              {(
                [
                  [true, t.doomlings.secretModeOn],
                  [false, t.doomlings.secretModeOff],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={String(value)}
                  onClick={() => setDoomlingsSecretScoring(value)}
                  className={`rounded-md px-3 py-3 text-sm font-bold ${
                    doomlingsSecretScoring === value
                      ? "bg-(--accent-2) text-(--on-accent)"
                      : "bg-(--sf-bg) text-(--sf-text-muted)"
                  }`}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-(--sf-text-subtle) text-xs">
              {t.doomlings.secretModeHint}
            </p>
          </div>
        ) : null}

        {discipline.type === "universal" ? (
          <div>
            <label className="font-bold text-(--sf-text) text-sm">
              {t.universal.endConditionLabel}
            </label>
            <div className="space-y-2 mt-2">
              {(
                [
                  ["target", t.universal.endTarget, t.universal.endTargetHint],
                  ["rounds", t.universal.endRounds, t.universal.endRoundsHint],
                  ["none", t.universal.endNone, t.universal.endNoneHint],
                ] as [UniversalEndCondition, string, string][]
              ).map(([value, label, hint]) => (
                <button
                  key={value}
                  onClick={() => setUniversalEndCondition(value)}
                  className={`w-full rounded-lg border px-4 py-3 text-left ${
                    universalEndCondition === value
                      ? "border-(--accent) bg-(--accent)/15"
                      : "border-(--sf-text)/10 bg-(--sf-bg)"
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

            {universalEndCondition === "target" ? (
              <div className="mt-3">
                <label className="font-bold text-(--sf-text) text-sm">
                  {t.universal.targetScore}
                </label>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={() =>
                      setUniversalTargetScore((current) => Math.max(1, current - 10))
                    }
                    className="bg-(--sf-bg) px-4 py-3 rounded-md font-black text-(--sf-text-muted)"
                    type="button"
                  >
                    -10
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={universalTargetScore}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setUniversalTargetScore(
                        Number.isFinite(next) ? Math.max(1, next) : 100,
                      );
                    }}
                    className="bg-(--sf-surface) px-3 py-3 border border-(--sf-text)/10 focus:border-(--accent) rounded-md outline-none w-full font-black text-lg text-center"
                  />
                  <button
                    onClick={() => setUniversalTargetScore((current) => current + 10)}
                    className="bg-(--sf-bg) px-4 py-3 rounded-md font-black text-(--sf-text-muted)"
                    type="button"
                  >
                    +10
                  </button>
                </div>
              </div>
            ) : null}

            {universalEndCondition === "rounds" ? (
              <div className="mt-3">
                <label className="font-bold text-(--sf-text) text-sm">
                  {t.universal.roundCount}
                </label>
                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={() =>
                      setUniversalMaxRounds((current) => Math.max(1, current - 1))
                    }
                    className="bg-(--sf-bg) px-4 py-3 rounded-md font-black text-(--sf-text-muted)"
                    type="button"
                  >
                    -1
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={universalMaxRounds}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setUniversalMaxRounds(
                        Number.isFinite(next) ? Math.max(1, next) : 10,
                      );
                    }}
                    className="bg-(--sf-surface) px-3 py-3 border border-(--sf-text)/10 focus:border-(--accent) rounded-md outline-none w-full font-black text-lg text-center"
                  />
                  <button
                    onClick={() => setUniversalMaxRounds((current) => current + 1)}
                    className="bg-(--sf-bg) px-4 py-3 rounded-md font-black text-(--sf-text-muted)"
                    type="button"
                  >
                    +1
                  </button>
                </div>
              </div>
            ) : null}

            <label className="block mt-5 font-bold text-(--sf-text) text-sm">
              {t.universal.winnerLabel}
            </label>
            <div className="gap-2 grid grid-cols-2 mt-2">
              {(
                [
                  ["highest", t.universal.winnerHighest, t.universal.winnerHighestHint],
                  ["lowest", t.universal.winnerLowest, t.universal.winnerLowestHint],
                ] as [UniversalScoreDirection, string, string][]
              ).map(([value, label, hint]) => (
                <button
                  key={value}
                  onClick={() => setUniversalScoreDirection(value)}
                  className={`rounded-lg border px-4 py-3 text-left ${
                    universalScoreDirection === value
                      ? "border-(--accent) bg-(--accent)/15"
                      : "border-(--sf-text)/10 bg-(--sf-bg)"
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
          </div>
        ) : null}

        {discipline.type === "maexle" ? (
          <div>
            <label className="font-bold text-(--sf-text) text-sm">
              {t.maexle.livesPerPlayer}
            </label>
            <select
              className="bg-(--sf-bg) mt-2 px-3 py-3 border border-(--sf-text)/10 focus:border-(--accent) rounded-md outline-none w-full font-black text-(--sf-text-strong)"
              value={maexleLivesTotal}
              onChange={(event) => setMaexleLivesTotal(Number(event.target.value))}
            >
              {LIVES_OPTIONS.map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>

            <label className="block mt-4 font-bold text-(--sf-text) text-sm">
              {t.maexle.endConditionLabel}
            </label>
            <div className="gap-2 grid grid-cols-2 mt-2">
              {(
                [
                  ["lastStanding", t.maexle.endConditionLastStanding],
                  ["firstElimination", t.maexle.endConditionFirstElimination],
                ] as [MaexleEndCondition, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  onClick={() => setMaexleEndCondition(value)}
                  className={`rounded-md px-3 py-3 text-sm font-bold ${
                    maexleEndCondition === value
                      ? "bg-(--accent) text-(--on-accent)"
                      : "bg-(--sf-bg) text-(--sf-text-muted)"
                  }`}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-(--sf-text-subtle) text-xs">
              {maexleEndCondition === "lastStanding"
                ? t.maexle.endConditionLastStandingHint
                : t.maexle.endConditionFirstEliminationHint}
            </p>
          </div>
        ) : null}

        <button
          onClick={save}
          className="bg-(--accent) mt-5 px-4 py-3 rounded-md w-full font-black text-(--on-accent)"
          type="button"
        >
          {t.common.save}
        </button>
      </div>
    </div>
  );
}
