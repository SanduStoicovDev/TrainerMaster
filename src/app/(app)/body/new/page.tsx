"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { addMeasurement, type MeasurementFormState } from "../actions";

/** "2026-06-10T08:30" nel fuso locale, per datetime-local. */
function localNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

const optionalFields = [
  { name: "body_fat_pct", label: "Massa grassa", unit: "%" },
  { name: "muscle_mass_kg", label: "Massa muscolare", unit: "kg" },
  { name: "water_pct", label: "Acqua", unit: "%" },
  { name: "visceral_fat", label: "Grasso viscerale", unit: "" },
  { name: "bone_mass_kg", label: "Massa ossea", unit: "kg" },
  { name: "bmr_kcal", label: "Metabolismo basale", unit: "kcal" },
] as const;

export default function NewMeasurementPage() {
  const [state, formAction, pending] = useActionState<
    MeasurementFormState,
    FormData
  >(addMeasurement, { error: null });
  const dateRef = useRef<HTMLInputElement>(null);

  // Default "adesso" impostato al mount: così usa il fuso del telefono,
  // non quello del server.
  useEffect(() => {
    const input = dateRef.current;
    if (!input) return;
    const now = localNow();
    input.max = now;
    if (!input.value) input.value = now;
  }, []);

  return (
    <main className="px-4 py-6">
      <header className="animate-rise flex items-center gap-3">
        <Link
          href="/body"
          aria-label="Torna a Corpo"
          className="glass flex h-11 w-11 items-center justify-center rounded-xl text-fog active:scale-95"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <div>
          <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
            Nuova misurazione
          </p>
          <h1 className="font-display text-xl font-bold">Sali in bilancia</h1>
        </div>
      </header>

      <form action={formAction} className="mt-6 space-y-6">
        {/* Peso: campo protagonista */}
        <section className="glass animate-rise relative overflow-hidden p-5 [animation-delay:80ms]">
          <div
            aria-hidden
            className="absolute -top-12 -right-12 h-32 w-32 rounded-full bg-volt/15 blur-3xl"
          />
          <label
            htmlFor="weight_kg"
            className="text-sm font-semibold text-fog"
          >
            Peso <span className="text-volt">*</span>
          </label>
          <div className="mt-2 flex items-baseline gap-3">
            <input
              id="weight_kg"
              name="weight_kg"
              type="text"
              inputMode="decimal"
              required
              placeholder="72,5"
              aria-invalid={state.error ? true : undefined}
              aria-describedby={state.error ? "form-error" : undefined}
              className="field font-display !text-4xl font-bold !bg-transparent !rounded-none !border-0 !border-b-2 !border-b-snow/15 !px-0 !pt-0 !pb-1 !shadow-none transition-colors placeholder:text-snow/15 focus:!border-b-volt"
            />
            <span className="text-xl font-semibold text-fog">kg</span>
          </div>
          {state.error && (
            <p
              id="form-error"
              className="animate-pop mt-3 rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember"
            >
              {state.error}
            </p>
          )}
        </section>

        {/* Dati impedenziometrici opzionali */}
        <section className="animate-rise [animation-delay:140ms]">
          <h2 className="text-sm font-semibold text-fog">
            Dati bilancia{" "}
            <span className="font-normal text-fog/60">(opzionali)</span>
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {optionalFields.map((f, i) => (
              <div
                key={f.name}
                className="animate-rise"
                style={{ animationDelay: `${180 + i * 50}ms` }}
              >
                <label
                  htmlFor={f.name}
                  className="text-xs font-medium text-fog"
                >
                  {f.label}
                  {f.unit && (
                    <span className="ml-1 font-mono text-fog/60">
                      {f.unit}
                    </span>
                  )}
                </label>
                <input
                  id={f.name}
                  name={f.name}
                  type="text"
                  inputMode="decimal"
                  placeholder="—"
                  className="field mt-1"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Quando + note */}
        <section className="animate-rise space-y-3 [animation-delay:260ms]">
          <div>
            <label htmlFor="measured_at" className="text-xs font-medium text-fog">
              Data e ora
            </label>
            <input
              ref={dateRef}
              id="measured_at"
              name="measured_at"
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
              placeholder="es. a digiuno, dopo allenamento…"
              className="field mt-1"
            />
          </div>
        </section>

        <button
          type="submit"
          disabled={pending}
          className="btn-volt animate-rise w-full [animation-delay:320ms]"
        >
          {pending ? "Salvataggio…" : "Salva misurazione"}
        </button>
      </form>
    </main>
  );
}
