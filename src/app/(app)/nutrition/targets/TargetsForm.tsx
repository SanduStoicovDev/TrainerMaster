"use client";

import { useActionState } from "react";
import Link from "next/link";
import { saveTargets, type TargetsFormState } from "../actions";

type Current = {
  kcal_target: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
} | null;

export function TargetsForm({ current }: { current: Current }) {
  const [state, formAction, pending] = useActionState<
    TargetsFormState,
    FormData
  >(saveTargets, { error: null });

  return (
    <main className="px-4 py-6">
      <header className="animate-rise flex items-center gap-3">
        <Link
          href="/nutrition"
          aria-label="Torna al diario"
          className="glass flex h-11 w-11 items-center justify-center rounded-xl text-fog active:scale-95"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <div>
          <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
            Obiettivi giornalieri
          </p>
          <h1 className="font-display text-xl font-bold">Target</h1>
        </div>
      </header>

      <form action={formAction} className="mt-6 space-y-5">
        <section className="glass animate-rise relative overflow-hidden p-5 [animation-delay:80ms]">
          <div
            aria-hidden
            className="absolute -top-12 -right-12 h-32 w-32 rounded-full bg-volt/15 blur-3xl"
          />
          <label htmlFor="kcal_target" className="text-sm font-semibold text-fog">
            Calorie al giorno <span className="text-volt">*</span>
          </label>
          <div className="mt-2 flex items-baseline gap-3">
            <input
              id="kcal_target"
              name="kcal_target"
              type="text"
              inputMode="numeric"
              required
              placeholder="2200"
              defaultValue={current?.kcal_target ?? ""}
              className="field font-display !text-4xl font-bold !bg-transparent !rounded-none !border-0 !border-b-2 !border-b-snow/15 !px-0 !pt-0 !pb-1 !shadow-none transition-colors placeholder:text-snow/15 focus:!border-b-volt"
            />
            <span className="text-xl font-semibold text-fog">kcal</span>
          </div>
        </section>

        <section className="animate-rise [animation-delay:140ms]">
          <h2 className="text-sm font-semibold text-fog">
            Macro <span className="font-normal text-fog/60">(opzionali, g/giorno)</span>
          </h2>
          <div className="mt-3 grid grid-cols-3 gap-3">
            {(
              [
                {
                  name: "protein_g",
                  label: "Proteine",
                  value: current?.protein_g,
                },
                { name: "carbs_g", label: "Carboidrati", value: current?.carbs_g },
                { name: "fat_g", label: "Grassi", value: current?.fat_g },
              ] as const
            ).map((f) => (
              <div key={f.name}>
                <label htmlFor={f.name} className="text-xs font-medium text-fog">
                  {f.label}
                </label>
                <input
                  id={f.name}
                  name={f.name}
                  type="text"
                  inputMode="numeric"
                  placeholder="—"
                  defaultValue={f.value ?? ""}
                  className="field mt-1 text-center font-mono"
                />
              </div>
            ))}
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
          className="btn-volt animate-rise w-full [animation-delay:200ms]"
        >
          {pending ? "Salvataggio…" : "Salva target"}
        </button>

        <p className="animate-rise text-center text-xs text-fog/60 [animation-delay:240ms]">
          Il nuovo target vale da oggi in avanti: i giorni passati mantengono
          il target che avevano. Questi valori non sono un consiglio medico o
          dietetico: per obiettivi personalizzati rivolgiti a un
          professionista.
        </p>
      </form>
    </main>
  );
}
