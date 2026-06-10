"use client";

import { useEffect, useRef, useState } from "react";
import {
  BrowserMultiFormatReader,
  type IScannerControls,
} from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";

/**
 * Scanner barcode con la fotocamera posteriore (EAN-13 / EAN-8 / UPC-A).
 *
 * Lo stream viene aperto e attaccato al <video> da noi, PRIMA di avviare
 * il decoder: la preview compare appena getUserMedia risolve, senza
 * aspettare l'inizializzazione di ZXing. I track vengono fermati sempre
 * nel cleanup (regge anche il doppio mount dello StrictMode in dev).
 *
 * Richiede HTTPS: in locale da telefono non funziona, usare una preview Vercel.
 */
export function BarcodeScanner({
  onDetected,
  active,
}: {
  onDetected: (code: string) => void;
  active: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [starting, setStarting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const onDetectedRef = useRef(onDetected);
  useEffect(() => {
    onDetectedRef.current = onDetected;
  });

  useEffect(() => {
    if (!active) return;
    const maybeVideo = videoRef.current;
    if (!maybeVideo) return;
    // const già narrowata: le funzioni hoistate sotto la vedono non-null
    const video = maybeVideo;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let controls: IScannerControls | undefined;
    let lastCode = "";
    let lastTs = 0;

    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
    ]);
    // 200ms tra i tentativi di decode (default 500): lettura più reattiva
    const reader = new BrowserMultiFormatReader(hints, {
      delayBetweenScanAttempts: 200,
    });

    function stopAll() {
      controls?.stop();
      controls = undefined;
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      video.srcObject = null;
    }

    async function start() {
      setStarting(true);
      try {
        // Risoluzione contenuta: l'init è molto più rapido che col default
        // nativo del sensore, e per un barcode 720p basta e avanza
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        if (cancelled) {
          stopAll();
          return;
        }

        // Preview subito visibile, il decoder parte dopo
        video.srcObject = stream;
        await video.play();
        if (cancelled) {
          stopAll();
          return;
        }
        setStarting(false);

        controls = await reader.decodeFromStream(stream, video, (result) => {
          if (!result) return;
          const code = result.getText();
          const now = Date.now();
          // de-bounce a finestra: lo stesso codice può essere ritentato dopo 3s
          if (code === lastCode && now - lastTs < 3000) return;
          lastCode = code;
          lastTs = now;
          onDetectedRef.current(code);
        });
        if (cancelled) stopAll();
      } catch {
        if (!cancelled) {
          setStarting(false);
          setError(
            "Fotocamera non disponibile. Controlla i permessi o inserisci il codice a mano qui sotto.",
          );
        }
      }
    }

    // iOS PWA: tornando dal background lo stream resta spesso frozen →
    // stop quando l'app va in background, restart al rientro
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        stopAll();
      } else if (!cancelled && !stream) {
        start();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      stopAll();
    };
  }, [active]);

  if (error) {
    return (
      <div className="glass flex aspect-[4/3] items-center justify-center px-6 text-center">
        <p className="text-sm text-fog">{error}</p>
      </div>
    );
  }

  return (
    <div className="glass relative aspect-[4/3] overflow-hidden !rounded-3xl">
      {/* playsInline: obbligatorio su iOS per non andare in fullscreen */}
      <video
        ref={videoRef}
        className="h-full w-full object-cover"
        playsInline
        muted
      />
      {starting && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-carbon-900/60">
          <span className="h-7 w-7 animate-spin rounded-full border-2 border-snow/15 border-t-volt" />
          <p className="text-xs font-semibold text-fog">Avvio fotocamera…</p>
        </div>
      )}
      {/* Mirino */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="relative h-28 w-64 max-w-[80%]">
          <span className="absolute top-0 left-0 h-6 w-6 rounded-tl-lg border-t-2 border-l-2 border-volt" />
          <span className="absolute top-0 right-0 h-6 w-6 rounded-tr-lg border-t-2 border-r-2 border-volt" />
          <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-lg border-b-2 border-l-2 border-volt" />
          <span className="absolute right-0 bottom-0 h-6 w-6 rounded-br-lg border-r-2 border-b-2 border-volt" />
          <span className="animate-pulse-glow absolute top-1/2 right-2 left-2 h-0.5 bg-volt/70 shadow-[0_0_12px_rgb(201_247_58/0.8)]" />
        </div>
      </div>
      <p className="absolute right-0 bottom-3 left-0 text-center text-xs font-medium text-snow/80">
        Inquadra il codice a barre
      </p>
    </div>
  );
}
