"use client";

import { useRouter } from "next/navigation";

import { useI18n } from "@/lib/i18n";
import { gameThemes } from "@/lib/gameThemes";

// "scoreboard" = Spiele mit Punkte-/Wertungsboard, "party" = gesellige
// Partyspiele ohne mitlaufende Punktetabelle, "featured" = eigenständig
// beworbenes Feature (aktuell nur Olympische Spiele) - läuft NICHT in den
// beiden Katalog-Grids mit, sondern in einer eigenen News-Kachel auf der
// Startseite (siehe app/page.tsx), bleibt aber über die Suche auffindbar.
export type GameCategory = "scoreboard" | "party" | "featured";

export type GameEntry = {
  title: string;
  href: string;
  theme: (typeof gameThemes)[keyof typeof gameThemes];
  description: string;
  category: GameCategory;
  // Zusätzliche Suchbegriffe, unter denen dieses Board gefunden werden soll -
  // z.B. Spiele ohne eigenen Rechner, die man im Universal-Board zählt.
  keywords?: string[];
};

// Spiele, die ScoreForge nicht einzeln abbildet, weil sie alle gleich gezählt
// werden: Runde für Runde Punkte pro Spieler. Wer danach sucht, landet beim
// Universal-Board (siehe findUniversalAlias / Suggestion auf der Startseite).
export const UNIVERSAL_ALIAS_GAMES = [
  "Uno",
  "Skyjo",
  "Mau-Mau",
  "Rommé",
  "Canasta",
  "Skat",
  "Schwimmen",
  "Cabo",
  "6 nimmt!",
  "Tichu",
  "Ligretto",
  "Elfer raus",
  "Qwixx",
  "Rummikub",
  "Monopoly",
  "Poker",
  "Dart",
];

// Häufige alternative Schreibweisen, damit auch "skijo" oder "mau mau" trifft.
const ALIAS_SPELLINGS: Record<string, string[]> = {
  Skyjo: ["skijo", "skiyo"],
  "Mau-Mau": ["maumau"],
  Rommé: ["romme", "rommee", "rummy"],
  "6 nimmt!": ["6nimmt", "sechsnimmt"],
  "Phase 10": ["phase10"],
  "Elfer raus": ["elferraus"],
  Dart: ["darts"],
};

// Kleinschreibung ohne Akzente/Sonderzeichen - "Rommé" und "romme" sollen
// dieselbe Suche treffen.
function normalize(value: string): string {
  return (
    value
      .toLowerCase()
      // NFD trennt Akzente vom Buchstaben ab; der Filter unten wirft sie
      // zusammen mit Leer-/Sonderzeichen raus ("Rommé" -> "romme").
      .normalize("NFD")
      .replace(/[^a-z0-9]/g, "")
  );
}

// Trifft die Suche diesen Begriff? Ab 2 Zeichen, damit nicht jeder einzelne
// Buchstabe schon ein ganzes Spiel vorschlägt.
function matchesKeyword(keyword: string, query: string): boolean {
  const needle = normalize(query);

  if (needle.length < 2) {
    return false;
  }

  return [
    normalize(keyword),
    ...(ALIAS_SPELLINGS[keyword] ?? []).map(normalize),
  ].some((term) => term.includes(needle));
}

// Liefert den Spielnamen, wenn die Suche auf ein "Universal-Spiel" zeigt
// (z.B. "uno", "skijo") - sonst null.
export function findUniversalAlias(query: string): string | null {
  return (
    UNIVERSAL_ALIAS_GAMES.find((alias) => matchesKeyword(alias, query)) ?? null
  );
}

// Zentraler Spielkatalog — von der Startseite (Suche) und diesem Grid
// gemeinsam genutzt, damit beide dieselbe Liste/Filterlogik sehen.
export function useGameCatalog(): GameEntry[] {
  const { t } = useI18n();

  return [
    {
      title: "Wizard",
      href: "/wizard/setup",
      theme: gameThemes.wizard,
      description: t.home.wizardDescription,
      category: "scoreboard",
    },
    {
      title: "Doomlings",
      href: "/doomlings/setup",
      theme: gameThemes.doomlings,
      description: t.home.doomlingsDescription,
      category: "scoreboard",
    },
    {
      title: "Binokel",
      href: "/binokel/setup",
      theme: gameThemes.binokel,
      description: t.home.binokelDescription,
      category: "scoreboard",
    },
    {
      title: "Gaigel",
      href: "/gaigel/setup",
      theme: gameThemes.gaigel,
      description: t.home.gaigelDescription,
      category: "scoreboard",
    },
    {
      title: "Phase 10",
      href: "/phase10/setup",
      theme: gameThemes.phase10,
      description: t.home.phase10Description,
      category: "scoreboard",
    },
    {
      title: "Universal",
      href: "/universal/setup",
      theme: gameThemes.universal,
      description: t.home.universalDescription,
      category: "scoreboard",
      // Wer nach Uno, Skyjo & Co. sucht, soll das Universal-Board finden.
      keywords: UNIVERSAL_ALIAS_GAMES,
    },
    {
      title: "Kniffel",
      href: "/kniffel/setup",
      theme: gameThemes.kniffel,
      description: t.home.kniffelDescription,
      category: "scoreboard",
    },
    {
      title: "Mäxle",
      href: "/maexle/setup",
      theme: gameThemes.maexle,
      description: t.home.maexleDescription,
      category: "scoreboard",
    },
    {
      title: "Imposter",
      href: "/imposter/setup",
      theme: gameThemes.imposter,
      description: t.home.imposterDescription,
      category: "party",
    },
    {
      title: t.whoAmI.tag,
      href: "/whoAmI/setup",
      theme: gameThemes.whoAmI,
      description: t.home.whoAmIDescription,
      category: "party",
    },
    {
      title: "Wördle",
      href: "/wordle/setup",
      theme: gameThemes.wordle,
      description: t.home.wordleDescription,
      category: "party",
    },
    {
      title: t.olympics.tag,
      href: "/olympics/setup",
      theme: gameThemes.olympics,
      description: t.home.olympicsDescription,
      category: "featured",
    },
  ];
}

// Bequemlichkeit für die News-Kachel auf der Startseite.
export function useFeaturedGame(): GameEntry | undefined {
  return useGameCatalog().find((game) => game.category === "featured");
}

export function gameMatchesQuery(game: GameEntry, query: string): boolean {
  const needle = query.trim().toLowerCase();

  if (!needle) {
    return true;
  }

  return (
    game.title.toLowerCase().includes(needle) ||
    game.description.toLowerCase().includes(needle) ||
    !!game.keywords?.some((keyword) => matchesKeyword(keyword, query))
  );
}

type GameTypeGridProps = {
  category?: GameCategory;
  title?: string;
  query?: string;
  className?: string;
};

export function GameTypeGrid({
  category,
  title,
  query = "",
  className = "",
}: GameTypeGridProps) {
  const router = useRouter();
  const { t } = useI18n();
  const games = useGameCatalog();

  const shownGames = games.filter(
    (game) =>
      (!category || game.category === category) &&
      gameMatchesQuery(game, query),
  );

  if (shownGames.length === 0) {
    return null;
  }

  return (
    <section className={className}>
      {title ? (
        <h2 className="font-black text-(--sf-text) text-xl sm:text-2xl">
          {title}
        </h2>
      ) : null}
      <div className="gap-4 grid md:grid-cols-3 mt-4">
        {shownGames.map((game) => (
          <button
            key={game.title}
            onClick={() => router.push(game.href)}
            style={game.theme.style}
            className="group flex flex-col bg-(--sf-surface-2)/90 hover:shadow-[0_18px_50px_rgba(0,0,0,0.35)] p-5 border border-(--accent)/25 hover:border-(--accent)/60 rounded-xl text-left transition hover:-translate-y-1"
            type="button"
          >
            <div className={`h-2 rounded-full ${game.theme.gradient}`} />
            <h3 className="mt-4 font-black text-(--accent) text-2xl">
              {game.title}
            </h3>
            <p className="mt-2 text-(--sf-text-muted) text-sm leading-6">
              {game.description}
            </p>
            <span className="inline-block bg-(--accent) group-hover:brightness-110 mt-5 px-4 py-3 rounded-lg font-black text-(--on-accent) text-sm text-center">
              {t.home.playNow}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
