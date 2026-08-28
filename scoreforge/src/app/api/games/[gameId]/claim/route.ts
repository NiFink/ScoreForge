import { NextResponse } from "next/server";

import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getAuthedUser } from "@/lib/supabase/server";
import {
  GAME_CLIENT_COLUMNS,
  MAX_PLAYER_NAME_LENGTH,
} from "@/lib/games/records";
import { colorOptions } from "@/lib/colors";
import type { GameState } from "@/types/wizardTypes";

const validColors = new Set(colorOptions.map((option) => option.value));

type RouteParams = { params: Promise<{ gameId: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  const { gameId } = await params;
  const body = await request.json().catch(() => null);

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 },
    );
  }

  const { playerId, clientId, name, color } = body as {
    playerId?: string;
    clientId?: string;
    name?: string;
    color?: string;
  };

  if (!playerId || !clientId) {
    return NextResponse.json(
      { error: "Missing playerId or clientId." },
      { status: 400 },
    );
  }

  const supabase = getSupabaseAdmin();
  // Eingeloggtes Konto des beitretenden Geräts (falls vorhanden) - damit das
  // Spiel später auch diesem Konto in der Historie zugeordnet werden kann,
  // nicht nur dem Ersteller (siehe game_results-Upsert in [gameId]/route.ts).
  const user = await getAuthedUser();

  const { data: existing, error: fetchError } = await supabase
    .from("games")
    .select("state")
    .eq("id", gameId)
    .maybeSingle();

  if (fetchError || !existing) {
    return NextResponse.json({ error: "Game not found." }, { status: 404 });
  }

  const state = existing.state as GameState;
  const target = state.players.find((player) => player.id === playerId);

  if (!target) {
    return NextResponse.json({ error: "Unknown player slot." }, { status: 400 });
  }

  if (target.claimedBy && target.claimedBy !== clientId) {
    return NextResponse.json(
      { error: "Dieser Platz ist bereits vergeben." },
      { status: 409 },
    );
  }

  // Namen kappen: ein Client könnte sonst beliebig lange Strings in den
  // gemeinsam sichtbaren Spielstand schreiben.
  const trimmedName = name?.trim().slice(0, MAX_PLAYER_NAME_LENGTH);

  // Farbe (= Emoji) nur übernehmen, wenn gültig und nicht schon von jemand
  // anderem belegt - sonst bleibt die bisherige Farbe des Spielers stehen.
  const colorTakenByOther = state.players.some(
    (player) => player.id !== playerId && player.color === color,
  );
  const nextColor =
    color && validColors.has(color) && !colorTakenByOther ? color : undefined;

  const nextState: GameState = {
    ...state,
    players: state.players.map((player) => {
      if (player.id === playerId) {
        return {
          ...player,
          claimedBy: clientId,
          claimedByUserId: user?.id ?? null,
          name: trimmedName || player.name,
          color: nextColor ?? player.color,
        };
      }

      // Ein Gerät kann nur einen Platz halten - alten Platz freigeben
      if (player.claimedBy === clientId) {
        return { ...player, claimedBy: null, claimedByUserId: null };
      }

      return player;
    }),
  };

  const { data, error } = await supabase
    .from("games")
    .update({ state: nextState })
    .eq("id", gameId)
    .select(GAME_CLIENT_COLUMNS)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ game: data });
}
