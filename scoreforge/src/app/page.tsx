"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { format, useI18n } from "@/lib/i18n";
import { gameThemes } from "@/lib/gameThemes";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccountButton } from "@/components/AccountButton";
import {
  GameTypeGrid,
  UNIVERSAL_ALIAS_GAMES,
  findUniversalAlias,
  gameMatchesQuery,
  useFeaturedGame,
  useGameCatalog,
} from "@/components/GameTypeGrid";

export default function Home() {
  const router = useRouter();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const catalog = useGameCatalog();
  const hasResults = catalog.some((game) => gameMatchesQuery(game, query));
  // Gesucht wird ein Spiel ohne eigenen Rechner (Uno, Skyjo ...)? Dann aufs
  // Universal-Board hinweisen - dort werden all diese Spiele gleich gezählt.
  const aliasGame = findUniversalAlias(query);
  const showUniversalHint = !!query.trim() && (!!aliasGame || !hasResults);

  // Olympische Spiele laufen NICHT im Scoreboards-/Spiele-Grid mit, sondern
  // als eigenständige News-Kachel - bleibt aber über die Suche auffindbar.
  const featuredGame = useFeaturedGame();
  const showFeatured =
    !!featuredGame && (!query.trim() || gameMatchesQuery(featuredGame, query));
  // Ohne Treffer soll auch der Section-Header ausgeblendet bleiben (sonst
  // stünde bei einer Suche eine leere "Scoreboards"/"Spiele"-Überschrift da).
  const showScoreboards = catalog.some(
    (game) => game.category === "scoreboard" && gameMatchesQuery(game, query),
  );
  const showPartyGames = catalog.some(
    (game) => game.category === "party" && gameMatchesQuery(game, query),
  );

  return (
    <main className="bg-(--sf-bg) min-h-screen text-(--sf-text-strong)">
      <section className="flex flex-col mx-auto px-4 sm:px-6 lg:px-8 py-5 w-full max-w-6xl min-h-screen">
        {/* HERO */}
        <header className="flex flex-wrap justify-between items-center gap-x-4 gap-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <Image
              src="/Logo.png"
              alt="ScoreForge Logo"
              width={88}
              height={88}
              priority
              loading="eager"
              className="shadow-[0_0_28px_rgba(245,158,34,0.28)] border border-[#f59e22]/40 rounded-lg w-14 sm:w-16 h-14 sm:h-16 object-cover"
            />
            <div className="min-w-0">
              <p className="font-semibold text-[#f59e22] text-xs uppercase tracking-[0.18em]">
                {t.home.brand}
              </p>
              <h1 className="mt-1 font-black text-2xl sm:text-4xl">
                {t.home.title}
              </h1>
            </div>
          </div>
          <div className="flex flex-none items-center gap-2">
            <AccountButton />
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </header>

        <p className="mt-4 max-w-2xl text-(--sf-text-muted) text-base leading-7">
          {t.home.description}
        </p>

        {/* SUCHE */}
        <div className="relative mt-6 max-w-sm">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.home.searchPlaceholder}
            className="bg-(--sf-surface) px-4 py-3 border border-(--sf-text)/15 focus:border-(--accent) rounded-lg outline-none w-full text-(--sf-text-strong)"
            type="search"
            aria-label={t.home.searchPlaceholder}
          />
        </div>

        {!hasResults && !showUniversalHint ? (
          <p className="mt-8 text-(--sf-text-muted) text-sm">
            {format(t.home.noResults, { query })}
          </p>
        ) : null}

        {/* UNIVERSAL-TIPP für Spiele ohne eigenen Rechner */}
        {showUniversalHint ? (
          <button
            onClick={() => router.push("/universal/setup")}
            style={gameThemes.universal.style}
            className="bg-(--sf-surface-2)/90 hover:shadow-[0_18px_50px_rgba(0,0,0,0.35)] mt-6 p-5 border border-(--accent)/40 rounded-xl text-left transition"
            type="button"
          >
            <p className="font-semibold text-(--accent) text-xs uppercase tracking-[0.18em]">
              {t.home.universalSuggestionTag}
            </p>
            <h2 className="mt-1 font-black text-xl sm:text-2xl">
              {aliasGame
                ? format(t.home.universalSuggestionTitle, { game: aliasGame })
                : format(t.home.universalSuggestionUnknownTitle, { query })}
            </h2>
            <p className="mt-2 max-w-2xl text-(--sf-text-muted) text-sm leading-6">
              {format(t.home.universalSuggestionText, {
                examples: UNIVERSAL_ALIAS_GAMES.slice(0, 4).join(", "),
              })}
            </p>
            <span className="inline-block bg-(--accent) mt-4 px-4 py-3 rounded-lg font-black text-(--on-accent) text-sm">
              {t.home.universalSuggestionCta}
            </span>
          </button>
        ) : null}

        {/* NEWS: Olympische Spiele - eigenständig statt im Scoreboard-Grid,
            damit das neue Feature auffällt statt zwischen den Boards zu
            verschwinden. */}
        {showFeatured && featuredGame ? (
          <button
            onClick={() => router.push(featuredGame.href)}
            style={featuredGame.theme.style}
            className="group relative bg-(--sf-surface-2)/90 hover:shadow-[0_18px_50px_rgba(0,0,0,0.35)] mt-6 p-5 sm:p-6 border border-(--accent)/40 hover:border-(--accent)/70 rounded-xl overflow-hidden text-left transition"
            type="button"
          >
            <div
              className={`absolute inset-x-0 top-0 h-1.5 ${featuredGame.theme.gradient}`}
            />
            <div className="flex sm:flex-row flex-col sm:items-center gap-4">
              <div className="flex-1 min-w-0">
                <span className="inline-flex items-center gap-1.5 bg-(--accent) px-2.5 py-1 rounded-full font-black text-(--on-accent) text-[11px] uppercase tracking-[0.14em]">
                  {"\u{1F3C6} "}
                  {t.home.olympicsNewsTag}
                </span>
                <h2 className="mt-2 font-black text-(--accent) text-2xl sm:text-3xl">
                  {featuredGame.title}
                </h2>
                <p className="mt-2 max-w-2xl text-(--sf-text-muted) text-sm leading-6">
                  {featuredGame.description}
                </p>
              </div>
              <span className="inline-block flex-none bg-(--accent) group-hover:brightness-110 px-5 py-3.5 rounded-lg font-black text-(--on-accent) text-sm text-center whitespace-nowrap">
                {t.home.olympicsNewsCta}
              </span>
            </div>
          </button>
        ) : null}

        {/* SCOREBOARDS */}
        {showScoreboards ? (
          <div className="mt-10 pt-2 border-(--sf-text)/10 border-t">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex flex-none justify-center items-center bg-(--accent)/15 rounded-lg w-9 h-9 text-lg"
              >
                {"\u{1F9EE}"}
              </span>
              <div>
                <h2 className="font-black text-(--sf-text) text-xl sm:text-2xl">
                  {t.home.scoreboardsTitle}
                </h2>
                <p className="mt-0.5 text-(--sf-text-subtle) text-sm">
                  {t.home.scoreboardsSubtitle}
                </p>
              </div>
            </div>
            <GameTypeGrid category="scoreboard" query={query} className="mt-4" />
          </div>
        ) : null}

        {/* SPIELE */}
        {showPartyGames ? (
          <div className="mt-10 pt-2 border-(--sf-text)/10 border-t">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex flex-none justify-center items-center bg-[#2aa6c8]/15 rounded-lg w-9 h-9 text-lg"
              >
                {"\u{1F389}"}
              </span>
              <div>
                <h2 className="font-black text-(--sf-text) text-xl sm:text-2xl">
                  {t.home.partyGamesTitle}
                </h2>
                <p className="mt-0.5 text-(--sf-text-subtle) text-sm">
                  {t.home.partyGamesSubtitle}
                </p>
              </div>
            </div>
            <GameTypeGrid category="party" query={query} className="mt-4" />
          </div>
        ) : null}

        {/* JOIN */}
        <div className="bg-(--sf-surface-2)/90 mt-6 p-5 border border-[#2aa6c8]/30 rounded-xl">
          <div className="flex sm:flex-row flex-col sm:justify-between sm:items-center gap-3">
            <div>
              <h2 className="font-black text-xl">{t.home.joinTitle}</h2>
              <p className="mt-1 text-(--sf-text-muted) text-sm">{t.home.joinHint}</p>
            </div>
            <button
              onClick={() => router.push("/join")}
              className="bg-[#2aa6c8] hover:bg-[#3db8da] px-5 py-4 rounded-lg font-black text-[#101820] whitespace-nowrap transition"
              type="button"
            >
              {t.home.joinLobby}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
