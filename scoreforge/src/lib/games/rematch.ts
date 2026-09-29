"use client";

import { useEffect, useRef } from "react";

import type { BaseGameState, GameType, Player } from "@/types/gameTypes";

// "Neues Spiel" von der Siegerehrung aus: der Endstand-State des alten Spiels
// wird kurz in der sessionStorage abgelegt und die Setup-Seite desselben
// Spiels liest ihn beim Öffnen einmalig aus, um Spieler + Einstellungen
// vorzubefüllen. Gestartet wird erst dort - so lässt sich noch alles ändern.

const STORAGE_KEY = "scoreforge:rematch";

export function setupHrefForGameType(gameType: GameType): string {
  return `/${gameType}/setup`;
}

export function saveRematch(state: BaseGameState) {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.error("Rematch konnte nicht gespeichert werden", error);
  }
}

function takeRematch<S extends BaseGameState>(gameType: GameType): S | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return null;
    }

    window.sessionStorage.removeItem(STORAGE_KEY);
    const state = JSON.parse(raw) as S;

    return state?.gameType === gameType && Array.isArray(state.players)
      ? state
      : null;
  } catch {
    return null;
  }
}

// Spieler fürs neue Spiel: Name/Farbe bleiben, Geräte-Zuordnungen nicht
// (in der neuen Lobby wird neu beigetreten).
export function rematchPlayers(players: Player[]): Player[] {
  return players.map((player) => ({
    id: player.id,
    name: player.name,
    color: player.color,
  }));
}

// Übernimmt nach dem Mount (sessionStorage gibt es nur im Client) einmalig
// den gespeicherten State in die Setup-Formularfelder.
export function useRematchPrefill<S extends BaseGameState>(
  gameType: GameType,
  apply: (previous: S) => void,
) {
  const applyRef = useRef(apply);

  useEffect(() => {
    applyRef.current = apply;
  });

  useEffect(() => {
    const previous = takeRematch<S>(gameType);

    if (previous) {
      applyRef.current(previous);
    }
  }, [gameType]);
}
