"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";

import { format, useI18n } from "@/lib/i18n";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccountButton } from "@/components/AccountButton";
import {
  GameTypeGrid,
  gameMatchesQuery,
  useGameCatalog,
} from "@/components/GameTypeGrid";

export default function Home() {
  const router = useRouter();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const catalog = useGameCatalog();
  const hasResults = catalog.some((game) => gameMatchesQuery(game, query));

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

        {!hasResults ? (
          <p className="mt-8 text-(--sf-text-muted) text-sm">
            {format(t.home.noResults, { query })}
          </p>
        ) : null}

        {/* SCOREBOARDS */}
        <GameTypeGrid
          category="scoreboard"
          title={t.home.scoreboardsTitle}
          query={query}
          className="mt-8"
        />

        {/* SPIELE */}
        <GameTypeGrid
          category="party"
          title={t.home.partyGamesTitle}
          query={query}
          className="mt-10"
        />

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
