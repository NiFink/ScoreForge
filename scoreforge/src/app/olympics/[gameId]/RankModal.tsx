"use client";

import { useState } from "react";

import { format, useI18n } from "@/lib/i18n";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import type { Player } from "@/types/gameTypes";

type RankModalProps = {
  players: Player[];
  onConfirm: (ranks: Record<string, number>) => void;
  onClose: () => void;
};

// Für Disziplinen ohne eigenes ScoreForge-Board: der Host tippt die Spieler
// in Zielreihenfolge an (Erster zuerst) - daraus ergeben sich die Plätze.
export function RankModal({ players, onConfirm, onClose }: RankModalProps) {
  const { t } = useI18n();
  const [order, setOrder] = useState<string[]>([]);

  const remaining = players.filter((player) => !order.includes(player.id));
  const done = remaining.length === 0;

  const addPlayer = (playerId: string) => {
    setOrder((current) => [...current, playerId]);
  };

  const undo = () => {
    setOrder((current) => current.slice(0, -1));
  };

  const confirm = () => {
    const ranks = Object.fromEntries(
      order.map((playerId, index) => [playerId, index + 1]),
    );
    onConfirm(ranks);
  };

  return (
    <div className="z-40 fixed inset-0 place-items-end sm:place-items-center grid bg-black/70 p-3">
      <div className="bg-(--sf-surface) shadow-2xl p-4 border border-(--accent)/25 rounded-lg w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-3 mb-4">
          <div>
            <p className="font-semibold text-(--accent) text-sm uppercase tracking-[0.16em]">
              {t.olympics.rankModalTitle}
            </p>
            <p className="mt-1 text-(--sf-text-subtle) text-xs">
              {t.olympics.rankModalHint}
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-2 border border-(--sf-text)/15 rounded-md text-sm"
            type="button"
          >
            {"✕"}
          </button>
        </div>

        {order.length > 0 ? (
          <div className="space-y-2 mb-4">
            {order.map((playerId, index) => {
              const player = players.find((p) => p.id === playerId);

              if (!player) {
                return null;
              }

              return (
                <div
                  key={playerId}
                  className="flex items-center gap-3 bg-(--accent)/10 px-3 py-2.5 border border-(--accent)/30 rounded-lg"
                  style={{ boxShadow: `inset 4px 0 0 ${player.color}` }}
                >
                  <span className="flex-none font-black text-(--accent-2) text-sm w-16">
                    {format(t.olympics.rankPosition, { n: index + 1 })}
                  </span>
                  <PlayerAvatar color={player.color} size="sm" />
                  <span className="flex-1 font-bold truncate">{player.name}</span>
                </div>
              );
            })}
          </div>
        ) : null}

        {!done ? (
          <div className="space-y-2">
            {remaining.map((player) => (
              <button
                key={player.id}
                onClick={() => addPlayer(player.id)}
                className="flex items-center gap-3 bg-(--sf-bg) hover:bg-(--sf-surface) px-3 py-2.5 border border-(--sf-text)/10 rounded-lg w-full text-left"
                style={{ boxShadow: `inset 4px 0 0 ${player.color}` }}
                type="button"
              >
                <PlayerAvatar color={player.color} size="sm" />
                <span className="flex-1 font-bold truncate">{player.name}</span>
              </button>
            ))}
          </div>
        ) : null}

        <div className="gap-2 grid grid-cols-2 mt-5">
          <button
            onClick={undo}
            disabled={order.length === 0}
            className="disabled:opacity-40 px-4 py-3 border border-(--sf-text)/15 rounded-md font-bold text-(--sf-text-muted) disabled:cursor-not-allowed"
            type="button"
          >
            {t.olympics.rankModalUndo}
          </button>
          <button
            onClick={confirm}
            disabled={!done}
            className="bg-(--accent) disabled:opacity-40 px-4 py-3 rounded-md font-black text-(--on-accent) disabled:cursor-not-allowed"
            type="button"
          >
            {t.olympics.rankModalConfirm}
          </button>
        </div>
      </div>
    </div>
  );
}
