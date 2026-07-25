"use client";

import { useWakeLock } from "@/lib/useWakeLock";
import { useI18n } from "@/lib/i18n";

// Knopf, der den Bildschirm über die Wake Lock API wachhält (z.B. während einer
// langen Partie, damit das Handy nicht ständig zusperrt). Wird ausgeblendet,
// wenn der Browser die API nicht unterstützt.
export function WakeLockToggle() {
  const { enabled, supported, toggle } = useWakeLock();
  const { t } = useI18n();

  if (!supported) {
    return null;
  }

  const label = enabled ? t.common.keepAwakeOff : t.common.keepAwakeOn;

  return (
    <button
      onClick={toggle}
      title={label}
      aria-label={label}
      aria-pressed={enabled}
      className={`flex justify-center items-center rounded-md w-8 h-8 text-base border ${
        enabled
          ? "border-(--accent) bg-(--accent)/15 text-(--accent)"
          : "border-(--sf-text)/15 bg-(--sf-surface)"
      }`}
      type="button"
    >
      <span aria-hidden="true">{enabled ? "🖥️" : "💤"}</span>
    </button>
  );
}
