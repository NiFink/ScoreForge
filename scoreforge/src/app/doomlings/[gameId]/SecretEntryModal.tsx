"use client";

import { useState } from "react";

import { format, useI18n } from "@/lib/i18n";
import { ScoreNumberInput } from "@/components/ScoreNumberInput";
import { SCORE_KEY_ICONS } from "@/features/doomlings/utils";
import type { DoomlingsScores } from "@/types/gameTypes";

type SecretEntryModalProps = {
  playerName: string;
  scoreKeys: (keyof DoomlingsScores)[];
  labels: Record<keyof DoomlingsScores, { title: string; hint: string }>;
  initialScores: DoomlingsScores;
  onSubmit: (scores: DoomlingsScores) => void;
  onCancel: () => void;
};

// Pass-and-play auf einem Gerät: erst bestätigen, wer das Gerät gerade in der
// Hand hat, dann die eigenen Punkte eintragen - niemand sonst sieht sie.
export function SecretEntryModal({
  playerName,
  scoreKeys,
  labels,
  initialScores,
  onSubmit,
  onCancel,
}: SecretEntryModalProps) {
  const { t } = useI18n();
  const [confirmed, setConfirmed] = useState(false);
  const [draft, setDraft] = useState<DoomlingsScores>(initialScores);

  const total = scoreKeys.reduce((sum, key) => sum + (draft[key] ?? 0), 0);

  return (
    <div className="z-50 fixed inset-0 place-items-center grid bg-black/80 p-3">
      <div className="bg-(--sf-surface) shadow-2xl p-6 border border-(--accent)/25 rounded-lg w-full max-w-md max-h-[92vh] overflow-y-auto">
        {!confirmed ? (
          <div className="text-center">
            <h2 className="font-black text-2xl">
              {format(t.doomlings.secretConfirmTitle, { name: playerName })}
            </h2>
            <p className="mt-2 text-(--sf-text-muted) text-sm">
              {t.doomlings.secretConfirmHint}
            </p>
            <div className="gap-2 grid grid-cols-2 mt-5">
              <button
                onClick={onCancel}
                className="px-4 py-3 border border-(--sf-text)/15 rounded-md font-bold text-(--sf-text-muted)"
                type="button"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={() => setConfirmed(true)}
                className="bg-(--accent) px-4 py-3 rounded-md font-black text-(--on-accent)"
                type="button"
              >
                {format(t.doomlings.secretConfirmButton, { name: playerName })}
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="font-semibold text-(--accent) text-sm uppercase tracking-[0.16em]">
              {playerName}
            </p>
            <h2 className="mt-1 font-black text-2xl">
              {t.doomlings.secretEntryTitle}
            </h2>
            <p className="mt-1 text-(--sf-text-subtle) text-xs">
              {t.doomlings.secretEntryHint}
            </p>

            <div className="space-y-3 mt-4">
              {scoreKeys.map((key) => (
                <div key={key}>
                  <p className="font-bold text-sm">
                    {SCORE_KEY_ICONS[key]} {labels[key].title}
                  </p>
                  <p className="mt-0.5 text-(--sf-text-subtle) text-xs">
                    {labels[key].hint}
                  </p>
                  <ScoreNumberInput
                    className="mt-2"
                    value={draft[key] ?? 0}
                    ariaLabel={labels[key].title}
                    onCommit={(value) =>
                      setDraft((current) => ({ ...current, [key]: value ?? 0 }))
                    }
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center bg-(--sf-bg) mt-4 px-3 py-3 border border-(--sf-text)/10 rounded-md">
              <span className="font-bold text-(--sf-text-muted) text-sm">
                {t.common.total}
              </span>
              <span className="font-black text-2xl">{total}</span>
            </div>

            <button
              onClick={() => onSubmit(draft)}
              className="bg-(--accent) mt-4 px-4 py-3.5 rounded-md w-full font-black text-(--on-accent)"
              type="button"
            >
              {t.doomlings.secretSubmitButton}
            </button>
            <button
              onClick={onCancel}
              className="mt-2 px-4 py-2 border border-(--sf-text)/15 rounded-md w-full font-bold text-(--sf-text-muted) text-sm"
              type="button"
            >
              {t.common.cancel}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
