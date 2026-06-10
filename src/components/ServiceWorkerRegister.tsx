"use client";

import { useEffect } from "react";

/** Registra il service worker (solo in produzione: in dev darebbe cache stale). */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // best-effort: l'app funziona comunque senza offline
    });
  }, []);

  return null;
}
