/*
 * Service worker TrainerMaster — scritto a mano: Next 16 builda con
 * Turbopack e @serwist/next (plugin webpack) non è utilizzabile.
 *
 * Strategia:
 * - asset immutabili (/_next/static, /icons) → cache-first
 * - navigazioni → solo rete, fallback /offline (le pagine contengono dati
 *   personali: non vengono MAI scritte in Cache Storage)
 * - API, RSC e tutto il resto → solo rete
 *
 * VERSION viene riscritta dal prebuild (scripts/stamp-sw.mjs): byte diversi
 * a ogni build → il browser reinstalla il SW e rinfresca /offline.
 */

const VERSION = "v1781106542500";
const STATIC_CACHE = `tm-static-${VERSION}`;
const SHELL_CACHE = `tm-shell-${VERSION}`;
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await cache.addAll([OFFLINE_URL]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // butta le cache delle versioni precedenti
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== SHELL_CACHE)
          .map((k) => caches.delete(k)),
      );
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable();
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // App-shell: asset con hash nel nome, sicuri da servire dalla cache
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // Navigazioni: solo rete; offline → fallback statico
  if (request.mode === "navigate") {
    event.respondWith(navigationWithOfflineFallback(event));
    return;
  }

  // Tutto il resto (API, payload RSC, immagini remote) → solo rete
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(STATIC_CACHE);
    cache.put(request, response.clone());
  }
  return response;
}

async function navigationWithOfflineFallback(event) {
  try {
    const preload = await event.preloadResponse;
    return preload ?? (await fetch(event.request));
  } catch {
    const offline = await caches.match(OFFLINE_URL);
    return (
      offline ??
      new Response("Offline", { status: 503, statusText: "Offline" })
    );
  }
}
