"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatPace } from "@/lib/calc";
import { addRun, type RunFormState } from "../actions";

function localNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function parseNum(v: string): number {
  const n = Number.parseFloat(v.trim().replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export default function NewRunPage() {
  const [state, formAction, pending] = useActionState<RunFormState, FormData>(
    addRun,
    { error: null },
  );
  const [distance, setDistance] = useState("");
  const [h, setH] = useState("");
  const [m, setM] = useState("");
  const [s, setS] = useState("");
  const dateRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = dateRef.current;
    if (!input) return;
    const now = localNow();
    input.max = now;
    if (!input.value) input.value = now;
  }, []);

  const km = parseNum(distance);
  const durationSec = parseNum(h) * 3600 + parseNum(m) * 60 + parseNum(s);
  const pace = km > 0 && durationSec > 0 ? durationSec / km : null;

  return (
    <main className="px-4 py-6">
      <header className="animate-rise flex items-center gap-3">
        <Link
          href="/workouts"
          aria-label="Torna a Sport"
          className="glass flex h-11 w-11 items-center justify-center rounded-xl text-fog active:scale-95"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <div>
          <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
            Corsa
          </p>
          <h1 className="font-display text-xl font-bold">Nuova corsa</h1>
        </div>
      </header>

      <form action={formAction} className="mt-6 space-y-5">
        {/* Distanza + durata + pace live */}
        <section className="glass animate-rise relative overflow-hidden p-5 [animation-delay:80ms]">
          <div
            aria-hidden
            className="absolute -top-12 -right-12 h-32 w-32 rounded-full bg-ice/15 blur-3xl"
          />
          <label htmlFor="distance_km" className="text-sm font-semibold text-fog">
            Distanza <span className="text-volt">*</span>
          </label>
          <div className="mt-2 flex items-baseline gap-3">
            <input
              id="distance_km"
              name="distance_km"
              type="text"
              inputMode="decimal"
              required
              placeholder="5,0"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              className="field font-display !text-4xl font-bold !bg-transparent !rounded-none !border-0 !border-b-2 !border-b-snow/15 !px-0 !pt-0 !pb-1 !shadow-none transition-colors placeholder:text-snow/15 focus:!border-b-volt"
            />
            <span className="text-xl font-semibold text-fog">km</span>
          </div>

          <p className="mt-5 text-sm font-semibold text-fog">
            Durata <span className="text-volt">*</span>
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(
              [
                { id: "duration_h", label: "ore", value: h, set: setH },
                { id: "duration_m", label: "min", value: m, set: setM },
                { id: "duration_s", label: "sec", value: s, set: setS },
              ] as const
            ).map((f) => (
              <div key={f.id}>
                <input
                  id={f.id}
                  name={f.id}
                  type="text"
                  inputMode="numeric"
                  placeholder="0"
                  aria-label={`Durata: ${f.label}`}
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  className="field text-center font-mono"
                />
                <p className="mt-1 text-center font-mono text-[0.6rem] text-fog/70 uppercase">
                  {f.label}
                </p>
              </div>
            ))}
          </div>

          {/* Pace calcolato live */}
          <div className="mt-4 flex items-center justify-between rounded-xl bg-snow/4 px-4 py-3">
            <p className="text-xs font-semibold tracking-wide text-fog uppercase">
              Pace medio
            </p>
            <p
              className={`font-mono text-lg font-bold transition-colors ${
                pace ? "text-volt" : "text-fog/40"
              }`}
            >
              {pace ? `${formatPace(pace)}/km` : "—'—\"/km"}
            </p>
          </div>
        </section>

        {/* Dettagli opzionali */}
        <section className="animate-rise [animation-delay:140ms]">
          <h2 className="text-sm font-semibold text-fog">
            Dettagli <span className="font-normal text-fog/60">(opzionali)</span>
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {[
              { name: "avg_hr", label: "FC media", unit: "bpm" },
              { name: "max_hr", label: "FC max", unit: "bpm" },
              { name: "elevation_gain_m", label: "Dislivello", unit: "m" },
            ].map((f) => (
              <div key={f.name}>
                <label htmlFor={f.name} className="text-xs font-medium text-fog">
                  {f.label}{" "}
                  <span className="font-mono text-fog/60">{f.unit}</span>
                </label>
                <input
                  id={f.name}
                  name={f.name}
                  type="text"
                  inputMode="numeric"
                  placeholder="—"
                  className="field mt-1"
                />
              </div>
            ))}
          </div>
        </section>

        <section className="animate-rise space-y-3 [animation-delay:200ms]">
          <div>
            <label htmlFor="performed_at" className="text-xs font-medium text-fog">
              Data e ora
            </label>
            <input
              ref={dateRef}
              id="performed_at"
              name="performed_at"
              type="datetime-local"
              className="field mt-1"
            />
          </div>
          <div>
            <label htmlFor="notes" className="text-xs font-medium text-fog">
              Note
            </label>
            <input
              id="notes"
              name="notes"
              type="text"
              placeholder="es. fartlek, gara, lungo lento…"
              className="field mt-1"
            />
          </div>
        </section>

        {state.error && (
          <p className="animate-pop rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember">
            {state.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="btn-volt animate-rise w-full [animation-delay:260ms]"
        >
          {pending ? "Salvataggio…" : "Salva corsa"}
        </button>
      </form>
    </main>
  );
}
