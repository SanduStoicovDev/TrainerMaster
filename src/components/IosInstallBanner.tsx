"use client";

import { useState, useSyncExternalStore } from "react";

const DISMISS_KEY = "tm-ios-install-dismissed";

// iOS non ha beforeinstallprompt: l'unico modo è spiegare
// Condividi → "Aggiungi alla schermata Home".
function computeEligible(): boolean {
  const ua = navigator.userAgent;
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    // iPadOS si spaccia per macOS ma è touch
    (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  if (!isIos) return false;

  // Su Chrome/Firefox/Edge iOS il flusso di installazione è diverso:
  // le istruzioni per Safari sarebbero sbagliate
  if (/crios|fxios|edgios|opios/i.test(ua)) return false;

  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator &&
      (navigator as { standalone?: boolean }).standalone === true);
  if (standalone) return false;

  try {
    return localStorage.getItem(DISMISS_KEY) !== "1";
  } catch {
    return false;
  }
}

const subscribeNoop = () => () => {};

export function IosInstallBanner() {
  // SSR: false (niente banner nel markup server, niente mismatch)
  const eligible = useSyncExternalStore(
    subscribeNoop,
    computeEligible,
    () => false,
  );
  const [dismissed, setDismissed] = useState(false);

  if (!eligible || dismissed) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // localStorage non disponibile: il banner resta dismesso per la sessione
    }
    setDismissed(true);
  }

  return (
    <div className="animate-rise fixed inset-x-4 bottom-[calc(max(env(safe-area-inset-bottom),--spacing(3))+--spacing(21))] z-40 mx-auto max-w-lg">
      <div className="glass flex items-start gap-3 p-4 shadow-[0_12px_40px_-12px_rgb(0_0_0/0.8)]">
        <span className="mt-0.5 text-xl" aria-hidden>
          📲
        </span>
        <p className="flex-1 text-sm leading-relaxed text-snow">
          <span className="font-bold">Installa TrainerMaster:</span>{" "}
          <span className="text-fog">
            tocca{" "}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="inline h-4 w-4 align-[-2px] text-volt"
              aria-label="Condividi"
            >
              <path d="M12 3v12M8 7l4-4 4 4" />
              <path d="M5 11v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9" />
            </svg>{" "}
            Condividi e poi &laquo;Aggiungi alla schermata Home&raquo;.
          </span>
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Chiudi avviso installazione"
          className="-m-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-fog active:text-snow"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4.5 w-4.5">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
