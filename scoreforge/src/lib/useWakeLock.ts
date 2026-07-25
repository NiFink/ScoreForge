"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Hält den Bildschirm über die Screen Wake Lock API wach. Das System gibt den
// Lock automatisch frei, sobald die Seite in den Hintergrund wechselt - darum
// fordern wir ihn beim Zurückkehren (visibilitychange) erneut an, solange der
// Nutzer ihn eingeschaltet gelassen hat.
type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
};

type WakeLockNavigator = Navigator & {
  wakeLock?: {
    request: (type: "screen") => Promise<WakeLockSentinelLike>;
  };
};

export function useWakeLock() {
  const [enabled, setEnabled] = useState(false);
  const [supported, setSupported] = useState(true);
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null);

  // Client-seitige Feature-Erkennung erst nach dem Mount, damit Server- und
  // Client-Render übereinstimmen (kein Hydration-Mismatch).
  useEffect(() => {
    const nav = navigator as WakeLockNavigator;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- bewusst: navigator gibt es nur im Client
    setSupported(typeof nav.wakeLock?.request === "function");
  }, []);

  const acquire = useCallback(async () => {
    const nav = navigator as WakeLockNavigator;

    if (!nav.wakeLock?.request) {
      setSupported(false);
      return false;
    }

    try {
      const sentinel = await nav.wakeLock.request("screen");
      sentinelRef.current = sentinel;
      // Falls das System den Lock von sich aus freigibt, spiegeln wir das im UI.
      sentinel.addEventListener("release", () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
        }
      });
      return true;
    } catch {
      // z.B. wenn die Seite gerade nicht sichtbar ist - dann später erneut versuchen.
      return false;
    }
  }, []);

  const release = useCallback(async () => {
    const sentinel = sentinelRef.current;
    sentinelRef.current = null;

    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // Freigabe-Fehler sind unkritisch.
      }
    }
  }, []);

  const toggle = useCallback(async () => {
    if (enabled) {
      setEnabled(false);
      await release();
    } else {
      const ok = await acquire();
      setEnabled(ok);
    }
  }, [enabled, acquire, release]);

  // Beim Zurückkehren in den Vordergrund neu anfordern, solange aktiviert.
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const onVisible = () => {
      if (document.visibilityState === "visible" && !sentinelRef.current) {
        void acquire();
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [enabled, acquire]);

  // Beim Verlassen der Seite aufräumen.
  useEffect(() => {
    return () => {
      void release();
    };
  }, [release]);

  return { enabled, supported, toggle };
}
