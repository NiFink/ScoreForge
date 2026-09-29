"use client";

import { useState } from "react";

import { format, useI18n } from "@/lib/i18n";
import type { GaigelParty } from "@/features/gaigel/utils";
import type { GaigelRound } from "@/types/gameTypes";

type RoundModalProps = {
  parties: GaigelParty[];
  roundNumber: number;
  initialRound: GaigelRound | null;
  // Neue Runde gehört zur Rückrunde (bestehende behalten ihre Zuordnung).
  cleanup: boolean;
  canDelete: boolean;
  onSave: (round: GaigelRound) => void;
  onDelete: () => void;
  onClose: () => void;
};

export function RoundModal({
  parties,
  roundNumber,
  initialRound,
  cleanup,
  canDelete,
  onSave,
  onDelete,
  onClose,
}: RoundModalProps) {
  const { t } = useI18n();
  const [winnerId, setWinnerId] = useState<string | null>(
    initialRound?.winnerPartyId ?? null,
  );
  const [gigackelIds, setGigackelIds] = useState<string[]>(
    initialRound?.gigackelPartyIds ?? [],
  );
  const isCleanup = initialRound ? !!initialRound.cleanup : cleanup;

  const chooseWinner = (partyId: string) => {
    setWinnerId(partyId);
    // Wer gewinnt, hat zwangsläufig Stiche gemacht - kein Gigackel.
    setGigackelIds((current) => current.filter((id) => id !== partyId));
  };

  const toggleGigackel = (partyId: string) => {
    setGigackelIds((current) =>
      current.includes(partyId)
        ? current.filter((id) => id !== partyId)
        : [...current, partyId],
    );
  };

  const save = () => {
    if (!winnerId) {
      return;
    }

    onSave({
      winnerPartyId: winnerId,
      gigackelPartyIds: gigackelIds.filter((id) => id !== winnerId),
      cleanup: isCleanup || undefined,
    });
  };

  const losers = parties.filter((party) => party.id !== winnerId);

  return (
    <div className="z-40 fixed inset-0 place-items-end sm:place-items-center grid bg-black/70 p-3">
      <div className="bg-(--sf-surface) shadow-2xl p-4 border border-(--accent)/25 rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-3 mb-4">
          <div>
            <p className="font-semibold text-(--accent) text-sm uppercase tracking-[0.16em]">
              {format(t.wizard.roundLabel, { n: roundNumber })}
              {isCleanup ? ` · ${t.gaigel.cleanupBadge}` : ""}
            </p>
            <h2 className="mt-1 font-black text-2xl">{t.gaigel.whoWon}</h2>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-2 border border-(--sf-text)/15 rounded-md text-sm"
            type="button"
          >
            X
          </button>
        </div>

        <div className="space-y-2">
          {parties.map((party) => {
            const selected = winnerId === party.id;

            return (
              <button
                key={party.id}
                onClick={() => chooseWinner(party.id)}
                className={`flex items-center gap-3 p-3 border rounded-lg w-full text-left font-bold ${
                  selected
                    ? "border-(--accent) bg-(--accent)/15"
                    : "border-(--sf-text)/10 bg-(--sf-bg)"
                }`}
                style={{ boxShadow: `inset 4px 0 0 ${party.color}` }}
                type="button"
              >
                <span className="flex-1 truncate">{party.name}</span>
                {selected ? <span aria-hidden>{"\u{1F3C6}"}</span> : null}
              </button>
            );
          })}
        </div>

        {winnerId && losers.length > 0 ? (
          <div className="mt-5">
            <p className="font-bold text-sm">{t.gaigel.whoGigackel}</p>
            <p className="text-(--sf-text-subtle) text-xs">
              {t.gaigel.whoGigackelHint}
            </p>
            <div className="flex flex-wrap gap-2 mt-2">
              {losers.map((party) => {
                const active = gigackelIds.includes(party.id);

                return (
                  <button
                    key={party.id}
                    onClick={() => toggleGigackel(party.id)}
                    className={`px-3 py-2 border rounded-md text-sm font-bold ${
                      active
                        ? "border-(--accent-2) bg-(--accent-2)/20 text-(--sf-text-strong)"
                        : "border-(--sf-text)/15 text-(--sf-text-muted)"
                    }`}
                    style={{ boxShadow: `inset 3px 0 0 ${party.color}` }}
                    aria-pressed={active}
                    type="button"
                  >
                    {active ? "\u{1F414} " : ""}
                    {party.name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <button
          onClick={save}
          disabled={!winnerId}
          className="bg-(--accent) disabled:opacity-50 mt-5 px-5 py-4 rounded-lg w-full font-black text-(--on-accent) disabled:cursor-not-allowed"
          type="button"
        >
          {t.common.save}
        </button>

        {canDelete ? (
          <button
            onClick={onDelete}
            className="mt-3 px-4 py-2 border border-[#ef5b2a]/40 rounded-md w-full font-bold text-[#ef5b2a] text-sm"
            type="button"
          >
            {t.gaigel.deleteRound}
          </button>
        ) : null}
      </div>
    </div>
  );
}
