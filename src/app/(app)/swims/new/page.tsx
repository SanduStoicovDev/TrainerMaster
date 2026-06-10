"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatPace } from "@/lib/calc";
import { SWIM_STYLE_LABELS } from "@/lib/labels";
import { addSwim, type SwimFormState } from "../actions";

function localNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function parseNum(v: string): number {
  const n = Number.parseFloat(v.trim().replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export default function NewSwimPage() {
  const [state, formAction, pending] = useActionState<SwimFormState, FormData>(
    addSwim,
    { error: null },
  );
  const [distance, setDistance] = useState("");
  const [m, setM] = useState("");
  const [s, setS] = useState("");
  const [poolLength, setPoolLength] = useState("25");
  const dateRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = dateRef.current;
    if (!input) return;
    const now = localNow();
    input.max = now;
    if (!input.value) input.value = now;
  }, []);

  const meters = parseNum(distance);
  const durationSec = parseNum(m) * 60 + parseNum(s);
  const pace100 =
    meters > 0 && durationSec > 0 ? (durationSec / meters) * 100 : null;
  const pool = parseNum(poolLength);
  const laps = meters > 0 && pool > 0 ? Math.round(meters / pool) : null;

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
            Nuoto
          </p>
          <h1 className="font-display text-xl font-bold">Nuova nuotata</h1>
        </div>
      </header>

      <form action={formAction} className="mt-6 space-y-5">
        <section className="glass animate-rise relative overflow-hidden p-5 [animation-delay:80ms]">
          <div
            aria-hidden
            className="absolute -top-12 -right-12 h-32 w-32 rounded-full bg-ice/15 blur-3xl"
          />
          <label htmlFor="distance_m" className="text-sm font-semibold text-fog">
            Distanza <span className="text-volt">*</span>
          </label>
          <div className="mt-2 flex items-baseline gap-3">
            <input
              id="distance_m"
              name="distance_m"
              type="text"
              inputMode="numeric"
              required
              placeholder="1000"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
              className="field font-display !text-4xl font-bold !bg-transparent !rounded-none !border-0 !border-b-2 !border-b-snow/15 !px-0 !pt-0 !pb-1 !shadow-none transition-colors placeholder:text-snow/15 focus:!border-b-volt"
            />
            <span className="text-xl font-semibold text-fog">m</span>
          </div>

          <p className="mt-5 text-sm font-semibold text-fog">
            Durata <span className="text-volt">*</span>
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(
              [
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

          <div className="mt-4 flex items-center justify-between rounded-xl bg-snow/4 px-4 py-3">
            <p className="text-xs font-semibold tracking-wide text-fog uppercase">
              Pace /100m
            </p>
            <p
              className={`font-mono text-lg font-bold transition-colors ${
                pace100 ? "text-volt" : "text-fog/40"
              }`}
            >
              {pace100 ? formatPace(pace100) : "—'—\""}
            </p>
          </div>
        </section>

        <section className="animate-rise [animation-delay:140ms]">
          <label htmlFor="style" className="text-sm font-semibold text-fog">
            Stile
          </label>
          <select id="style" name="style" className="field mt-2" defaultValue="freestyle">
            {Object.entries(SWIM_STYLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </section>

        <section className="animate-rise [animation-delay:180ms]">
          <p className="text-sm font-semibold text-fog">Vasca</p>
          <div className="mt-2 flex items-center gap-2">
            {["25", "50"].map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => setPoolLength(len)}
                className={`min-h-11 flex-1 rounded-xl px-4 text-sm font-semibold transition-all ${
                  poolLength === len
                    ? "bg-volt text-carbon-950"
                    : "glass text-fog active:scale-95"
                }`}
              >
                {len} m
              </button>
            ))}
            <input
              type="text"
              inputMode="numeric"
              aria-label="Lunghezza vasca personalizzata (metri)"
              value={poolLength}
              onChange={(e) => setPoolLength(e.target.value)}
              className="field w-20 text-center font-mono"
            />
            <input type="hidden" name="pool_length_m" value={poolLength} />
          </div>
          {laps != null && laps > 0 && (
            <p className="mt-2 font-mono text-xs text-fog">
              ≈ <span className="font-bold text-snow">{laps}</span> vasche
            </p>
          )}
        </section>

        <section className="animate-rise [animation-delay:220ms]">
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
          {pending ? "Salvataggio…" : "Salva nuotata"}
        </button>
      </form>
    </main>
  );
}
