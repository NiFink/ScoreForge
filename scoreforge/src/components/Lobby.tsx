"use client";

import { useState } from "react";

import { colorOptions } from "@/lib/colors";
import { useI18n } from "@/lib/i18n";
import { isNameTaken } from "@/lib/playerValidation";
import { CopyLinkField } from "./CopyLinkField";
import { PlayerAvatar } from "./PlayerAvatar";
import { QrCode } from "./QrCode";
import type { BaseGameState, GameRecord, Player } from "@/types/gameTypes";

export type LobbyGroup = {
  title: string;
  indexes: number[];
};

type LobbyProps = {
  game: GameRecord<BaseGameState>;
  clientId: string;
  isHost: boolean;
  onClaim: (
    playerId: string,
    name?: string,
    color?: string,
  ) => Promise<number | null>;
  onStart: () => void;
  // Optional: Plätze gruppiert anzeigen (z.B. Binokel-Teams)
  groups?: LobbyGroup[];
  // Host darf Name/Farbe/Emoji jedes Spielers ändern, nicht nur den eigenen.
  onHostUpdatePlayer?: (
    playerId: string,
    patch: { name: string; color: string },
  ) => void;
};

export function Lobby({
  game,
  clientId,
  isHost,
  onClaim,
  onStart,
  groups,
  onHostUpdatePlayer,
}: LobbyProps) {
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(null);
  const [busyPlayerId, setBusyPlayerId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [colorDraft, setColorDraft] = useState("");
  const [draftPlayerId, setDraftPlayerId] = useState<string | null>(null);
  const [hostEditId, setHostEditId] = useState<string | null>(null);
  const [hostNameDraft, setHostNameDraft] = useState("");
  const [hostColorDraft, setHostColorDraft] = useState("");

  const players = game.state.players;
  const myPlayer = players.find((player) => player.claimedBy === clientId);
  const claimedCount = players.filter((player) => player.claimedBy).length;

  // Namensentwurf zurücksetzen, sobald ein anderer Platz übernommen wurde
  if (myPlayer && myPlayer.id !== draftPlayerId) {
    setDraftPlayerId(myPlayer.id);
    setNameDraft(myPlayer.name);
    setColorDraft(myPlayer.color);
  }

  const claim = async (playerId: string, name?: string, color?: string) => {
    setBusyPlayerId(playerId);
    setError(null);

    const status = await onClaim(playerId, name, color);

    if (status !== null) {
      setError(
        status === 409
          ? t.lobby.slotTaken
          : status === 0
            ? t.lobby.connectionFailed
            : t.lobby.claimFailed,
      );
    }

    setBusyPlayerId(null);
  };

  const startHostEdit = (player: Player) => {
    setHostEditId(player.id);
    setHostNameDraft(player.name);
    setHostColorDraft(player.color);
  };

  const saveHostEdit = () => {
    if (!hostEditId || !onHostUpdatePlayer) {
      return;
    }

    const target = players.find((player) => player.id === hostEditId);

    onHostUpdatePlayer(hostEditId, {
      name: hostNameDraft.trim() || target?.name || "",
      color: hostColorDraft,
    });
    setHostEditId(null);
  };

  const colorSwatches = (
    value: string,
    onChange: (color: string) => void,
    excludeId: string,
  ) => (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {colorOptions.map((color) => {
        const taken = players.some(
          (player) => player.color === color.value && player.id !== excludeId,
        );
        const selected = value === color.value;

        return (
          <button
            key={color.value}
            disabled={taken}
            onClick={() => onChange(color.value)}
            title={taken ? t.common.colorTaken : color.name}
            aria-label={taken ? t.common.colorTaken : color.name}
            className={`relative flex h-8 w-8 items-center justify-center rounded-md text-base ${
              taken ? "cursor-not-allowed opacity-25" : "cursor-pointer"
            }`}
            style={{
              backgroundColor: `${color.value}26`,
              boxShadow: selected
                ? `inset 0 0 0 2px ${color.value}`
                : `inset 0 0 0 1px ${color.value}55`,
            }}
            type="button"
          >
            {taken ? (
              <span
                aria-hidden="true"
                className="absolute inset-0 flex justify-center items-center font-black text-(--sf-text) text-xs"
              >
                {"✕"}
              </span>
            ) : (
              <span aria-hidden="true">{color.emoji}</span>
            )}
          </button>
        );
      })}
    </div>
  );

  const renderSlot = (player: Player) => {
    const isMine = player.claimedBy === clientId;
    const isTaken = !!player.claimedBy && !isMine;
    const nameDraftTaken =
      isMine &&
      isNameTaken(
        nameDraft,
        players.filter((p) => p.id !== player.id),
      );

    return (
      <div
        key={player.id}
        className="bg-(--sf-surface) p-3 border border-(--sf-text)/10 rounded-lg"
        style={{ boxShadow: `inset 4px 0 0 ${player.color}` }}
      >
        <div className="flex justify-between items-center gap-3">
          <p className="flex items-center gap-2 min-w-0 font-bold">
            <PlayerAvatar color={player.color} size="lg" />
            <span className="truncate">{player.name}</span>
          </p>
          <div className="flex flex-none items-center gap-1.5">
            <span
              className={`rounded-md px-2 py-1 text-xs font-bold whitespace-nowrap ${
                isMine
                  ? "bg-(--accent) text-(--on-accent)"
                  : isTaken
                    ? "bg-(--accent-2)/20 text-(--sf-text-subtle)"
                    : "bg-(--sf-text)/10 text-(--sf-text-muted)"
              }`}
            >
              {isMine ? t.lobby.you : isTaken ? t.lobby.taken : t.lobby.free}
            </span>
            {isHost && onHostUpdatePlayer && !isMine ? (
              <button
                onClick={() =>
                  hostEditId === player.id
                    ? setHostEditId(null)
                    : startHostEdit(player)
                }
                aria-label={t.lobby.editPlayer}
                title={t.lobby.editPlayer}
                className="px-2 py-1.5 border border-(--sf-text)/15 rounded-md"
                type="button"
              >
                {"✏️"}
              </button>
            ) : null}
          </div>
        </div>

        {isMine ? (
          <div className="mt-3">
            <div className="flex gap-2">
              <input
                className={`w-full rounded-md border bg-(--sf-bg) px-3 py-2 outline-none ${
                  nameDraftTaken
                    ? "border-[#ef5b2a] focus:border-[#ef5b2a]"
                    : "border-transparent"
                }`}
                value={nameDraft}
                onChange={(event) => setNameDraft(event.target.value)}
                placeholder={t.lobby.yourName}
                maxLength={15}
              />
              <button
                onClick={() => claim(player.id, nameDraft, colorDraft)}
                disabled={busyPlayerId === player.id || nameDraftTaken}
                className="bg-(--accent-2) disabled:opacity-50 px-4 py-2 rounded-md font-bold text-(--on-accent) text-sm whitespace-nowrap"
                type="button"
              >
                {t.common.save}
              </button>
            </div>
            {nameDraftTaken ? (
              <p className="mt-1 text-[#ef5b2a] text-xs">
                {t.common.nameTaken}
              </p>
            ) : null}
            <p className="mt-3 text-(--sf-text-subtle) text-xs">
              {t.lobby.chooseColor}
            </p>
            {colorSwatches(colorDraft, setColorDraft, player.id)}
          </div>
        ) : !isTaken ? (
          <button
            onClick={() => claim(player.id)}
            disabled={busyPlayerId === player.id}
            className="disabled:opacity-50 mt-3 px-4 py-2 border border-(--sf-text)/15 rounded-md w-full font-bold text-(--sf-text-muted) text-sm"
            type="button"
          >
            {busyPlayerId === player.id ? t.lobby.claiming : t.lobby.claimSlot}
          </button>
        ) : null}

        {isHost && onHostUpdatePlayer && hostEditId === player.id ? (
          <div className="bg-(--sf-bg) mt-3 p-3 border border-(--accent)/25 rounded-lg">
            <input
              className="bg-(--sf-surface) px-3 py-2 border border-(--sf-text)/10 focus:border-(--accent) rounded-md outline-none w-full"
              value={hostNameDraft}
              onChange={(event) => setHostNameDraft(event.target.value)}
              placeholder={t.lobby.yourName}
              maxLength={15}
            />
            <p className="mt-3 text-(--sf-text-subtle) text-xs">
              {t.lobby.chooseColor}
            </p>
            {colorSwatches(hostColorDraft, setHostColorDraft, player.id)}
            <div className="flex gap-2 mt-3">
              <button
                onClick={saveHostEdit}
                className="flex-1 bg-(--accent) px-3 py-2 rounded-md font-bold text-(--on-accent) text-sm"
                type="button"
              >
                {t.common.save}
              </button>
              <button
                onClick={() => setHostEditId(null)}
                className="flex-1 px-3 py-2 border border-(--sf-text)/15 rounded-md font-bold text-(--sf-text-muted) text-sm"
                type="button"
              >
                {t.common.cancel}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <div className="gap-4 grid lg:grid-cols-[0.9fr_1.1fr]">
      {/* CODE + STATUS */}
      <section className="bg-(--sf-surface-2)/90 p-5 border border-(--accent)/20 rounded-lg">
        <p className="font-semibold text-(--sf-text-subtle) text-sm uppercase tracking-[0.16em]">
          {t.lobby.joinCode}
        </p>
        <p className="bg-(--sf-bg) mt-3 py-5 rounded-lg font-black text-(--accent) text-5xl text-center tracking-[0.35em]">
          {game.code}
        </p>

        {typeof window !== "undefined" ? (
          <div className="flex flex-col items-center mt-4">
            <QrCode value={window.location.href} size={180} />
            <p className="mt-2 text-(--sf-text-subtle) text-xs">{t.common.scanToJoin}</p>
            <div className="mt-3 w-full">
              <CopyLinkField url={window.location.href} />
            </div>
          </div>
        ) : null}

        <p className="mt-3 text-(--sf-text-muted) text-sm">{t.lobby.shareHint}</p>

        <div className="bg-(--sf-surface) mt-5 p-4 rounded-lg">
          <p className="text-(--sf-text-subtle) text-sm">{t.lobby.claimedSlots}</p>
          <p className="mt-1 font-black text-4xl">
            {claimedCount}/{players.length}
          </p>
        </div>

        {isHost ? (
          <button
            onClick={onStart}
            className="bg-(--accent) mt-5 px-5 py-4 rounded-lg w-full font-black text-(--on-accent)"
            type="button"
          >
            {t.common.startGame}
          </button>
        ) : (
          <p className="mt-5 py-4 text-(--sf-text-subtle) text-sm text-center animate-pulse">
            {t.lobby.waitingForHost}
          </p>
        )}
      </section>

      {/* SLOTS */}
      <section className="bg-(--sf-surface-2)/90 p-5 border border-(--accent)/20 rounded-lg">
        <div className="flex justify-between mb-4">
          <h2 className="font-black text-xl">{t.lobby.slotsTitle}</h2>
          <span className="text-(--sf-text-subtle) text-sm">{t.lobby.chooseSlot}</span>
        </div>

        {isHost && onHostUpdatePlayer ? (
          <p className="mb-3 text-(--sf-text-subtle) text-xs">
            {t.lobby.hostEditHint}
          </p>
        ) : null}

        {error ? <p className="mb-3 text-[#ef5b2a] text-sm">{error}</p> : null}

        {groups ? (
          <div className="space-y-5">
            {groups.map((group) => (
              <div key={group.title}>
                <p className="mb-2 font-black text-(--accent) text-sm uppercase tracking-[0.14em]">
                  {group.title}
                </p>
                <div className="space-y-3">
                  {group.indexes.map((index) => {
                    const player = players[index];
                    return player ? renderSlot(player) : null;
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">{players.map(renderSlot)}</div>
        )}
      </section>
    </div>
  );
}
