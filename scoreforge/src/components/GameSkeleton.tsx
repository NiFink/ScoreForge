import Image from "next/image";

import { gameThemes, type GameThemeKey } from "@/lib/gameThemes";

type GameSkeletonProps = {
  gameType: GameThemeKey;
};

function Bar({ className = "" }: { className?: string }) {
  return (
    <div className={`bg-(--sf-text)/10 rounded-md animate-pulse ${className}`} />
  );
}

// Platzhalter während Spiel/Status noch laden — bildet grob das Layout der
// Spielseiten nach (Header, Punktestand-Karten, Runden-Panel), damit der
// Übergang zum echten Inhalt nicht springt.
export function GameSkeleton({ gameType }: GameSkeletonProps) {
  const theme = gameThemes[gameType];

  return (
    <main
      style={theme.style}
      className="bg-(--sf-bg) px-3 sm:px-6 py-4 min-h-screen text-(--sf-text-strong)"
    >
      <div className="mx-auto max-w-5xl">
        <header className="mb-5">
          <div className="flex justify-between items-center mb-3">
            <Bar className="w-16 h-9" />
            <Bar className="w-9 h-9" />
          </div>
          <div className="flex items-center gap-3">
            <Image
              src="/Logo.png"
              alt="ScoreForge Logo"
              width={72}
              height={72}
              loading="eager"
              className="opacity-60 border border-(--accent)/35 rounded-lg w-14 h-14 object-cover"
            />
            <div className="space-y-2">
              <Bar className="w-24 h-3" />
              <Bar className="w-40 h-7" />
            </div>
          </div>
        </header>

        <section className="gap-2 grid grid-cols-3 mb-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="bg-(--sf-surface-2)/90 p-3 border border-(--sf-text)/10 rounded-lg"
            >
              <Bar className="w-3/4 h-3" />
              <Bar className="mt-2 w-1/2 h-6" />
            </div>
          ))}
        </section>

        <section className="bg-(--sf-surface-2)/90 p-4 border border-(--accent)/20 rounded-lg">
          <Bar className="mb-4 w-28 h-6" />
          <div className="space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <Bar key={i} className="w-full h-10" />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
