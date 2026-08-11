"use client";

import { useEffect, useRef, useState } from "react";

import { useI18n } from "@/lib/i18n";

type ScoreNumberInputProps = {
  value: number | null;
  // Wird beim Verlassen des Feldes / Enter / Vorzeichenwechsel aufgerufen -
  // nicht bei jedem Tastendruck (sonst würde jede Ziffer gespeichert).
  onCommit: (value: number | null) => void;
  // true: leeres Feld bleibt leer (null). false: leer wird als 0 übernommen.
  allowEmpty?: boolean;
  className?: string;
  ariaLabel?: string;
};

// Erlaubt genau ein führendes Minus und danach Ziffern.
function sanitize(raw: string): string {
  const negative = raw.trimStart().startsWith("-");
  const digits = raw.replace(/[^0-9]/g, "");
  return negative ? `-${digits}` : digits;
}

// Zahlenfeld für Punkte, das AUCH negative Werte zulässt.
//
// Warum kein <input type="number">: viele Android-Tastaturen zeigen dort nur
// den Ziffernblock ohne Minus-Taste, sodass sich Minuspunkte gar nicht
// eintippen lassen. Deshalb ein Textfeld mit numerischer Tastatur (inputMode)
// plus eine +/--Taste, die das Vorzeichen umschaltet.
export function ScoreNumberInput({
  value,
  onCommit,
  allowEmpty = false,
  className = "",
  ariaLabel,
}: ScoreNumberInputProps) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(() => (value === null ? "" : String(value)));
  const inputRef = useRef<HTMLInputElement>(null);
  const focusedRef = useRef(false);

  // Änderungen von außen (z.B. ein anderes Gerät trägt etwas ein) übernehmen,
  // solange gerade niemand in diesem Feld tippt.
  useEffect(() => {
    if (!focusedRef.current) {
      setDraft(value === null ? "" : String(value));
    }
  }, [value]);

  const commit = (raw: string) => {
    const trimmed = raw.trim();

    if (trimmed === "" || trimmed === "-") {
      const next = allowEmpty ? null : 0;
      setDraft(next === null ? "" : String(next));

      if (next !== value) {
        onCommit(next);
      }

      return;
    }

    const parsed = Number(trimmed);
    const next = Number.isFinite(parsed) ? parsed : (allowEmpty ? null : 0);
    setDraft(next === null ? "" : String(next));

    if (next !== value) {
      onCommit(next);
    }
  };

  const toggleSign = () => {
    const next = draft.startsWith("-") ? draft.slice(1) : `-${draft}`;
    setDraft(next);

    // Ein alleinstehendes "-" ist noch keine Zahl: dann nur anzeigen und
    // darauf warten, dass Ziffern folgen.
    if (next !== "-" && next !== "") {
      commit(next);
    }

    inputRef.current?.focus();
  };

  return (
    <div className={`flex items-stretch gap-1 ${className}`}>
      <button
        onClick={toggleSign}
        className="flex-none bg-(--sf-surface) px-2 border border-(--sf-text)/10 rounded-md font-black text-(--sf-text-muted) text-sm"
        title={t.common.toggleSign}
        aria-label={t.common.toggleSign}
        tabIndex={-1}
        type="button"
      >
        {"±"}
      </button>
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        // Blendet auf iOS die Zifferntastatur ein; Minus kommt über die ±-Taste.
        pattern="-?[0-9]*"
        autoComplete="off"
        value={draft}
        aria-label={ariaLabel}
        onFocus={(event) => {
          focusedRef.current = true;
          event.target.select();
        }}
        onChange={(event) => setDraft(sanitize(event.target.value))}
        onBlur={(event) => {
          focusedRef.current = false;
          commit(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }
        }}
        className="bg-(--sf-bg) px-2 py-2 border border-(--sf-text)/10 focus:border-(--accent) rounded-md outline-none w-full min-w-0 font-black text-center"
      />
    </div>
  );
}
