"use client";

import { useState } from "react";

import { format, useI18n } from "@/lib/i18n";
import {
  EMPTY_CARD_COUNTS,
  PHASE10_CARD_POINTS,
  cardCountsToPoints,
} from "@/features/phase10/utils";
import type {
  Phase10CardCounts,
  Phase10Round,
  Player,
} from "@/types/gameTypes";

type CardKey = keyof Phase10CardCounts;

const CARD_KEYS: CardKey[] = ["low", "high", "skip", "wild"];

type HandModalProps = {
  players: Player[];
  handNumber: number;
  // playerId -> Phasennummer, die der Spieler in dieser Hand spielt
  // (null = hat schon alle Phasen).
  phaseByPlayer: Record<string, number | null>;
  dealerId: string | null;
  initialRound: Phase10Round | null;
  canDelete: boolean;
  onSave: (round: Phase10Round) => void;
  onDelete: () => void;
  onClose: () => void;
};

export function HandModal({
  players,
  handNumber,
  phaseByPlayer,
  dealerId,
  initialRound,
  canDelete,
  onSave,
  onDelete,
  onClose,
}: HandModalProps) {
  const { t } = useI18n();

  const [wentOutId, setWentOutId] = useState<string | null>(
    initialRound?.wentOutId ?? null,
  );
  const [completed, setCompleted] = useState<Record<string, boolean>>(
    () => ({ ...(initialRound?.completed ?? {}) }),
  );
  const [points, setPoints] = useState<Record<string, number>>(() => ({
    ...(initialRound?.points ?? {}),
  }));
  // Per Rechner gezählte Karten; fehlt der Eintrag, wurde die Summe getippt.
  const [cards, setCards] = useState<Record<string, Phase10CardCounts>>(
    () => ({ ...(initialRound?.cards ?? {}) }),
  );
  // Reihenfolge der angetippten Karten pro Spieler (für "zurück").
  const [history, setHistory] = useState<Record<string, CardKey[]>>({});

  const cardLabels: Record<CardKey, string> = {
    low: t.phase10.cardLow,
    high: t.phase10.cardHigh,
    skip: t.phase10.cardSkip,
    wild: t.phase10.cardWild,
  };

  const chooseWentOut = (playerId: string) => {
    setWentOutId(playerId);
    // Wer rausgeht, hat zwangsläufig seine Phase gelegt und 0 Punkte.
    setCompleted((current) => ({ ...current, [playerId]: true }));
    setPoints((current) => ({ ...current, [playerId]: 0 }));
    setCards((current) => {
      const next = { ...current };
      delete next[playerId];
      return next;
    });
  };

  const toggleCompleted = (playerId: string) => {
    if (playerId === wentOutId) {
      return;
    }

    setCompleted((current) => ({ ...current, [playerId]: !current[playerId] }));
  };

  const applyCounts = (playerId: string, counts: Phase10CardCounts) => {
    setCards((current) => ({ ...current, [playerId]: counts }));
    setPoints((current) => ({
      ...current,
      [playerId]: cardCountsToPoints(counts),
    }));
  };

  const addCard = (playerId: string, key: CardKey) => {
    const base = cards[playerId] ?? {
      ...EMPTY_CARD_COUNTS,
    };
    // Wurde vorher eine Summe getippt, rechnet der Rechner darauf weiter:
    // die getippten Punkte bleiben als Sockel erhalten.
    if (!cards[playerId] && (points[playerId] ?? 0) > 0) {
      const typed = points[playerId] ?? 0;
      setPoints((current) => ({
        ...current,
        [playerId]: typed + PHASE10_CARD_POINTS[key],
      }));
      setHistory((current) => ({
        ...current,
        [playerId]: [...(current[playerId] ?? []), key],
      }));
      return;
    }

    applyCounts(playerId, { ...base, [key]: base[key] + 1 });
    setHistory((current) => ({
      ...current,
      [playerId]: [...(current[playerId] ?? []), key],
    }));
  };

  const undoCard = (playerId: string) => {
    const stack = history[playerId] ?? [];
    const last = stack[stack.length - 1];

    if (!last) {
      return;
    }

    setHistory((current) => ({
      ...current,
      [playerId]: stack.slice(0, -1),
    }));

    const counts = cards[playerId];

    if (counts && counts[last] > 0) {
      applyCounts(playerId, { ...counts, [last]: counts[last] - 1 });
    } else {
      setPoints((current) => ({
        ...current,
        [playerId]: Math.max(0, (current[playerId] ?? 0) - PHASE10_CARD_POINTS[last]),
      }));
    }
  };

  const resetPlayer = (playerId: string) => {
    setPoints((current) => ({ ...current, [playerId]: 0 }));
    setCards((current) => {
      const next = { ...current };
      delete next[playerId];
      return next;
    });
    setHistory((current) => ({ ...current, [playerId]: [] }));
  };

  const typePoints = (playerId: string, raw: string) => {
    const digits = raw.replace(/[^0-9]/g, "").slice(0, 4);
    setPoints((current) => ({
      ...current,
      [playerId]: digits === "" ? 0 : Number(digits),
    }));
    // Getippte Summe ersetzt die gezählten Karten.
    setCards((current) => {
      const next = { ...current };
      delete next[playerId];
      return next;
    });
    setHistory((current) => ({ ...current, [playerId]: [] }));
  };

  const save = () => {
    if (!wentOutId) {
      return;
    }

    const nextCompleted: Record<string, boolean> = {};
    const nextPoints: Record<string, number> = {};
    const nextCards: Record<string, Phase10CardCounts> = {};

    for (const player of players) {
      const out = player.id === wentOutId;
      nextCompleted[player.id] = out || !!completed[player.id];
      nextPoints[player.id] = out ? 0 : Math.max(0, points[player.id] ?? 0);

      if (!out && cards[player.id]) {
        nextCards[player.id] = cards[player.id];
      }
    }

    onSave({
      wentOutId,
      completed: nextCompleted,
      points: nextPoints,
      ...(Object.keys(nextCards).length > 0 ? { cards: nextCards } : {}),
    });
  };

  const phaseText = (playerId: string) => {
    const phase = phaseByPlayer[playerId];

    return phase === null || phase === undefined
      ? t.phase10.allDone
      : `${format(t.phase10.phaseLabel, { n: phase })} · ${t.phase10.phases[phase - 1]}`;
  };

  return (
    <div className="z-40 fixed inset-0 place-items-end sm:place-items-center grid bg-black/70 p-3">
      <div className="bg-(--sf-surface) shadow-2xl p-4 border border-(--accent)/25 rounded-lg w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="flex justify-between items-start gap-3 mb-4">
          <div>
            <p className="font-semibold text-(--accent) text-sm uppercase tracking-[0.16em]">
              {format(t.phase10.handLabel, { n: handNumber })}
            </p>
            <h2 className="mt-1 font-black text-2xl">{t.phase10.whoWentOut}</h2>
            <p className="text-(--sf-text-subtle) text-xs">
              {t.phase10.whoWentOutHint}
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-3 py-2 border border-(--sf-text)/15 rounded-md text-sm"
            type="button"
          >
            X
          </button>
        </div>

        <div className="gap-2 grid grid-cols-2">
          {players.map((player) => {
            const selected = wentOutId === player.id;

            return (
              <button
                key={player.id}
                onClick={() => chooseWentOut(player.id)}
                className={`flex items-center gap-2 p-3 border rounded-lg text-left font-bold ${
                  selected
                    ? "border-(--accent) bg-(--accent)/15"
                    : "border-(--sf-text)/10 bg-(--sf-bg)"
                }`}
                style={{ boxShadow: `inset 4px 0 0 ${player.color}` }}
                aria-pressed={selected}
                type="button"
              >
                <span className="flex-1 truncate">{player.name}</span>
                {player.id === dealerId ? (
                  <span className="text-(--sf-text-subtle) text-[10px] uppercase">
                    {t.phase10.dealer}
                  </span>
                ) : null}
                {selected ? <span aria-hidden>{"\u{1F3C1}"}</span> : null}
              </button>
            );
          })}
        </div>

        {wentOutId ? (
          <div className="mt-5">
            <p className="font-bold text-sm">{t.phase10.whoCompleted}</p>
            <p className="text-(--sf-text-subtle) text-xs">
              {t.phase10.whoCompletedHint} {t.phase10.pointsHint}
            </p>

            <div className="space-y-2 mt-3">
              {players.map((player) => {
                const out = player.id === wentOutId;
                const done = out || !!completed[player.id];
                const counts = cards[player.id];
                const canUndo = (history[player.id] ?? []).length > 0;

                return (
                  <div
                    key={player.id}
                    className="bg-(--sf-bg) p-3 border border-(--sf-text)/10 rounded-lg"
                    style={{ boxShadow: `inset 4px 0 0 ${player.color}` }}
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate">{player.name}</p>
                        <p className="text-(--sf-text-subtle) text-xs truncate">
                          {phaseText(player.id)}
                        </p>
                      </div>
                      <button
                        onClick={() => toggleCompleted(player.id)}
                        disabled={out}
                        className={`shrink-0 px-3 py-2 border rounded-md text-sm font-bold ${
                          done
                            ? "border-(--accent) bg-(--accent)/20 text-(--sf-text-strong)"
                            : "border-(--sf-text)/15 text-(--sf-text-muted)"
                        }`}
                        aria-pressed={done}
                        type="button"
                      >
                        {done ? "✓ " : ""}
                        {format(t.phase10.phaseLabel, {
                          n: phaseByPlayer[player.id] ?? "–",
                        })}
                      </button>
                    </div>

                    {out ? (
                      <p className="mt-2 font-bold text-(--accent) text-sm">
                        {"\u{1F3C1} "}
                        {t.phase10.wentOutBadge} · 0 {t.phase10.points}
                      </p>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 mt-3">
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            autoComplete="off"
                            value={String(points[player.id] ?? 0)}
                            onFocus={(event) => event.target.select()}
                            onChange={(event) =>
                              typePoints(player.id, event.target.value)
                            }
                            aria-label={`${player.name} ${t.phase10.points}`}
                            className="bg-(--sf-surface) px-2 py-2 border border-(--sf-text)/10 focus:border-(--accent) rounded-md outline-none w-24 font-black text-xl text-center"
                          />
                          <span className="text-(--sf-text-subtle) text-sm">
                            {t.phase10.points}
                          </span>
                          <div className="flex gap-1 ml-auto">
                            <button
                              onClick={() => undoCard(player.id)}
                              disabled={!canUndo}
                              className="disabled:opacity-30 px-2 py-2 border border-(--sf-text)/15 rounded-md text-sm"
                              title={t.phase10.undoCard}
                              aria-label={t.phase10.undoCard}
                              type="button"
                            >
                              {"↶"}
                            </button>
                            <button
                              onClick={() => resetPlayer(player.id)}
                              className="px-2 py-2 border border-(--sf-text)/15 rounded-md text-(--sf-text-muted) text-xs"
                              type="button"
                            >
                              {t.phase10.resetPoints}
                            </button>
                          </div>
                        </div>
                        <div className="gap-1.5 grid grid-cols-4 mt-2">
                          {CARD_KEYS.map((key) => (
                            <button
                              key={key}
                              onClick={() => addCard(player.id, key)}
                              className="flex flex-col items-center bg-(--sf-surface) active:bg-(--accent)/25 px-1 py-2 border border-(--sf-text)/10 rounded-md leading-tight"
                              type="button"
                            >
                              <span className="font-bold text-xs truncate max-w-full">
                                {cardLabels[key]}
                              </span>
                              <span className="font-black text-(--accent) text-sm">
                                +{PHASE10_CARD_POINTS[key]}
                              </span>
                              {counts && counts[key] > 0 ? (
                                <span className="text-(--sf-text-subtle) text-[10px]">
                                  ×{counts[key]}
                                </span>
                              ) : null}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        <button
          onClick={save}
          disabled={!wentOutId}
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
            {t.phase10.deleteHand}
          </button>
        ) : null}
      </div>
    </div>
  );
}
