"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { muscleLabel } from "@/lib/labels";
import { createWorkout, type WorkoutInput } from "../actions";

export type ExerciseOption = {
  id: string;
  name: string;
  muscle_group: string | null;
};

export type PrefillEntry = {
  exerciseId: string;
  name: string;
  muscleGroup: string | null;
  sets: { reps: number; weightKg: number; rpe: number | null }[];
};

export type LastWorkout = {
  name: string | null;
  performedAt: string;
  entries: PrefillEntry[];
};

type SetDraft = { key: number; reps: string; weight: string; rpe: string };
type EntryDraft = {
  key: number;
  exerciseId: string | null; // null = esercizio nuovo
  name: string;
  muscleGroup: string | null;
  sets: SetDraft[];
};

/** "2026-06-10T08:30" nel fuso locale, per datetime-local. */
function localNow() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function parseNum(v: string): number {
  const n = Number.parseFloat(v.trim().replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

export function WorkoutBuilder({
  exercises,
  lastWorkout,
}: {
  exercises: ExerciseOption[];
  lastWorkout: LastWorkout | null;
}) {
  const keyRef = useRef(0);
  const nextKey = () => ++keyRef.current;

  const [name, setName] = useState("");
  const [durationMin, setDurationMin] = useState("");
  const [entries, setEntries] = useState<EntryDraft[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dateRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  // Scroll-lock della pagina mentre il picker è aperto + chiusura con Escape
  useEffect(() => {
    if (!pickerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePicker();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [pickerOpen]);

  function closePicker() {
    setPickerOpen(false);
    setQuery("");
    addButtonRef.current?.focus();
  }

  // Default "adesso" col fuso del telefono
  useEffect(() => {
    const input = dateRef.current;
    if (!input) return;
    const now = localNow();
    input.max = now;
    if (!input.value) input.value = now;
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? exercises.filter((e) => e.name.toLowerCase().includes(q))
      : exercises;
    const groups = new Map<string, ExerciseOption[]>();
    for (const e of list) {
      const g = muscleLabel(e.muscle_group);
      groups.set(g, [...(groups.get(g) ?? []), e]);
    }
    return [...groups.entries()];
  }, [exercises, query]);

  const canCreateCustom =
    query.trim().length >= 3 &&
    !exercises.some(
      (e) => e.name.toLowerCase() === query.trim().toLowerCase(),
    );

  function addExercise(ex: ExerciseOption | { name: string }) {
    setEntries((prev) => [
      ...prev,
      {
        key: nextKey(),
        exerciseId: "id" in ex ? ex.id : null,
        name: ex.name,
        muscleGroup: "muscle_group" in ex ? ex.muscle_group : null,
        sets: [{ key: nextKey(), reps: "", weight: "", rpe: "" }],
      },
    ]);
    closePicker();
  }

  function addSet(entryKey: number) {
    setEntries((prev) =>
      prev.map((e) => {
        if (e.key !== entryKey) return e;
        const last = e.sets[e.sets.length - 1];
        return {
          ...e,
          sets: [
            ...e.sets,
            {
              key: nextKey(),
              reps: last?.reps ?? "",
              weight: last?.weight ?? "",
              rpe: last?.rpe ?? "",
            },
          ],
        };
      }),
    );
  }

  function updateSet(
    entryKey: number,
    setKey: number,
    field: "reps" | "weight" | "rpe",
    value: string,
  ) {
    setEntries((prev) =>
      prev.map((e) =>
        e.key === entryKey
          ? {
              ...e,
              sets: e.sets.map((s) =>
                s.key === setKey ? { ...s, [field]: value } : s,
              ),
            }
          : e,
      ),
    );
  }

  function removeSet(entryKey: number, setKey: number) {
    setEntries((prev) =>
      prev
        .map((e) =>
          e.key === entryKey
            ? { ...e, sets: e.sets.filter((s) => s.key !== setKey) }
            : e,
        )
        .filter((e) => e.sets.length > 0),
    );
  }

  function removeEntry(entryKey: number) {
    setEntries((prev) => prev.filter((e) => e.key !== entryKey));
  }

  function repeatLast() {
    if (!lastWorkout) return;
    setName(lastWorkout.name ?? "");
    setEntries(
      lastWorkout.entries.map((entry) => ({
        key: nextKey(),
        exerciseId: entry.exerciseId,
        name: entry.name,
        muscleGroup: entry.muscleGroup,
        sets: entry.sets.map((s) => ({
          key: nextKey(),
          reps: String(s.reps),
          weight: s.weightKg.toLocaleString("it-IT", { useGrouping: false }),
          rpe:
            s.rpe != null
              ? s.rpe.toLocaleString("it-IT", { useGrouping: false })
              : "",
        })),
      })),
    );
    setError(null);
  }

  function submit() {
    // Serie compilate ma non valide → errore esplicito, non scarto silenzioso
    for (const e of entries) {
      for (let i = 0; i < e.sets.length; i++) {
        const s = e.sets[i];
        const touched =
          s.reps.trim() !== "" || s.weight.trim() !== "" || s.rpe.trim() !== "";
        if (!touched) continue;
        const reps = parseNum(s.reps);
        const weight = s.weight.trim() === "" ? 0 : parseNum(s.weight);
        const rpe = s.rpe.trim() === "" ? null : parseNum(s.rpe);
        if (
          !Number.isFinite(reps) ||
          reps <= 0 ||
          !Number.isFinite(weight) ||
          weight < 0 ||
          (rpe != null && (!Number.isFinite(rpe) || rpe < 1 || rpe > 10))
        ) {
          setError(
            `La serie ${i + 1} di «${e.name}» ha un valore non valido. Controlla ripetizioni, kg e RPE (1-10).`,
          );
          return;
        }
      }
    }

    const payload: WorkoutInput = {
      name: name.trim() || null,
      performedAt: dateRef.current?.value || localNow(),
      durationMin: durationMin ? parseNum(durationMin) : null,
      entries: entries.map((e) => ({
        exerciseId: e.exerciseId,
        newExerciseName: e.exerciseId ? undefined : e.name,
        muscleGroup: e.muscleGroup,
        sets: e.sets
          .map((s) => ({
            reps: parseNum(s.reps),
            weightKg: s.weight.trim() === "" ? 0 : parseNum(s.weight),
            rpe: s.rpe.trim() === "" ? null : parseNum(s.rpe),
          }))
          .filter(
            (s) =>
              Number.isFinite(s.reps) &&
              s.reps > 0 &&
              Number.isFinite(s.weightKg) &&
              s.weightKg >= 0,
          ),
      })),
    };

    if (!payload.entries.some((e) => e.sets.length > 0)) {
      setError(
        "Aggiungi almeno un esercizio con una serie completa (ripetizioni).",
      );
      return;
    }

    setError(null);
    startTransition(async () => {
      const result = await createWorkout(payload);
      if (result?.error) setError(result.error);
    });
  }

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
            Palestra
          </p>
          <h1 className="font-display text-xl font-bold">Nuovo allenamento</h1>
        </div>
      </header>

      {lastWorkout && entries.length === 0 && (
        <button
          type="button"
          onClick={repeatLast}
          className="glass animate-rise mt-5 flex w-full items-center gap-3 p-4 text-left transition-transform active:scale-[0.98] [animation-delay:60ms]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-volt/12 text-volt">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </span>
          <span className="flex-1">
            <span className="block text-sm font-bold text-snow">
              Ripeti ultimo allenamento
            </span>
            <span className="mt-0.5 block text-xs text-fog">
              {lastWorkout.name ?? "Senza nome"} ·{" "}
              {new Date(lastWorkout.performedAt).toLocaleDateString("it-IT", {
                day: "numeric",
                month: "short",
              })}{" "}
              · {lastWorkout.entries.length} esercizi
            </span>
          </span>
        </button>
      )}

      <section className="animate-rise mt-5 grid grid-cols-[1fr_auto] gap-3 [animation-delay:100ms]">
        <div className="col-span-2">
          <label htmlFor="w-name" className="text-xs font-medium text-fog">
            Nome allenamento
          </label>
          <input
            id="w-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="es. Push day, Gambe…"
            className="field mt-1"
          />
        </div>
        <div className="min-w-0">
          <label htmlFor="w-date" className="text-xs font-medium text-fog">
            Data e ora
          </label>
          <input
            ref={dateRef}
            id="w-date"
            type="datetime-local"
            className="field mt-1"
          />
        </div>
        <div className="w-28">
          <label htmlFor="w-duration" className="text-xs font-medium text-fog">
            Durata <span className="font-mono text-fog/60">min</span>
          </label>
          <input
            id="w-duration"
            type="text"
            inputMode="numeric"
            value={durationMin}
            onChange={(e) => setDurationMin(e.target.value)}
            placeholder="60"
            className="field mt-1"
          />
        </div>
      </section>

      {/* Esercizi */}
      <section className="mt-6 space-y-3">
        {entries.map((entry, i) => (
          <article
            key={entry.key}
            className="glass animate-pop p-4"
            style={{ animationDelay: `${Math.min(i, 3) * 40}ms` }}
          >
            <header className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-snow">{entry.name}</h2>
                <p className="text-[0.65rem] font-semibold tracking-wide text-fog uppercase">
                  {muscleLabel(entry.muscleGroup)}
                  {entry.exerciseId == null && (
                    <span className="ml-2 rounded-full bg-volt/12 px-1.5 py-0.5 text-volt normal-case">
                      nuovo
                    </span>
                  )}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Rimuovi ${entry.name}`}
                onClick={() => removeEntry(entry.key)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-fog active:bg-ember/15 active:text-ember"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4.5 w-4.5">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </header>

            <div className="mt-2 grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)_3.5rem_2.75rem] items-center gap-x-2 gap-y-1.5">
              <span className="font-mono text-[0.6rem] text-fog/60">#</span>
              <span className="text-[0.65rem] font-semibold text-fog uppercase">
                Kg
              </span>
              <span className="text-[0.65rem] font-semibold text-fog uppercase">
                Reps
              </span>
              <span className="text-[0.65rem] font-semibold text-fog uppercase">
                RPE
              </span>
              <span />

              {entry.sets.map((set, si) => (
                <SetRow
                  key={set.key}
                  index={si + 1}
                  set={set}
                  onChange={(field, value) =>
                    updateSet(entry.key, set.key, field, value)
                  }
                  onRemove={() => removeSet(entry.key, set.key)}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={() => addSet(entry.key)}
              className="btn-ghost mt-3 w-full text-volt"
            >
              + Serie
            </button>
          </article>
        ))}
      </section>

      <button
        ref={addButtonRef}
        type="button"
        onClick={() => setPickerOpen(true)}
        className={`animate-rise mt-4 w-full [animation-delay:140ms] ${
          entries.length === 0
            ? "btn-volt"
            : "btn-ghost border-dashed text-snow"
        }`}
      >
        + Aggiungi esercizio
      </button>

      {error && (
        <p className="animate-pop mt-4 rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember">
          {error}
        </p>
      )}

      {entries.length > 0 && (
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="btn-volt animate-rise mt-4 w-full"
        >
          {pending ? "Salvataggio…" : "Salva allenamento"}
        </button>
      )}

      {/* Picker esercizi */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col bg-carbon-950/80 backdrop-blur-sm">
          <div className="flex-1" onClick={closePicker} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Scegli esercizio"
            className="glass animate-rise mx-auto flex max-h-[80dvh] w-full max-w-lg flex-col rounded-b-none rounded-t-3xl border-b-0 p-4 pb-[max(env(safe-area-inset-bottom),--spacing(4))]"
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-snow/20" />
            <div className="mt-4 flex items-center gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  // Invio = primo risultato, o crea l'esercizio personalizzato
                  const first = filtered[0]?.[1]?.[0];
                  if (first) addExercise(first);
                  else if (canCreateCustom) addExercise({ name: query.trim() });
                }}
                placeholder="Cerca esercizio…"
                enterKeyHint="go"
                autoFocus
                className="field flex-1"
              />
              <button
                type="button"
                onClick={closePicker}
                className="btn-ghost shrink-0"
              >
                Chiudi
              </button>
            </div>

            <div className="mt-3 flex-1 overflow-y-auto overscroll-contain">
              {canCreateCustom && (
                <button
                  type="button"
                  onClick={() => addExercise({ name: query.trim() })}
                  className="flex min-h-12 w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-semibold text-volt active:bg-volt/10"
                >
                  + Crea &laquo;{query.trim()}&raquo;
                </button>
              )}
              {filtered.map(([group, list]) => (
                <div key={group} className="mt-2">
                  <p className="px-3 font-mono text-[0.6rem] tracking-[0.2em] text-fog/70 uppercase">
                    {group}
                  </p>
                  {list.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => addExercise(ex)}
                      className="flex min-h-12 w-full items-center rounded-xl px-3 py-3 text-left text-sm font-medium text-snow active:bg-volt/10"
                    >
                      {ex.name}
                    </button>
                  ))}
                </div>
              ))}
              {filtered.length === 0 && !canCreateCustom && (
                <p className="px-3 py-6 text-center text-sm text-fog">
                  Nessun esercizio trovato.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function SetRow({
  index,
  set,
  onChange,
  onRemove,
}: {
  index: number;
  set: SetDraft;
  onChange: (field: "reps" | "weight" | "rpe", value: string) => void;
  onRemove: () => void;
}) {
  return (
    <>
      <span className="font-mono text-xs text-fog/70">{index}</span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={`Peso serie ${index} (kg)`}
        value={set.weight}
        onChange={(e) => onChange("weight", e.target.value)}
        placeholder="0"
        className="field !px-3"
      />
      <input
        type="text"
        inputMode="numeric"
        aria-label={`Ripetizioni serie ${index}`}
        value={set.reps}
        onChange={(e) => onChange("reps", e.target.value)}
        placeholder="10"
        className="field !px-3"
      />
      <input
        type="text"
        inputMode="decimal"
        aria-label={`RPE serie ${index}`}
        value={set.rpe}
        onChange={(e) => onChange("rpe", e.target.value)}
        placeholder="—"
        className="field !px-2 text-center"
      />
      <button
        type="button"
        aria-label={`Rimuovi serie ${index}`}
        onClick={onRemove}
        className="flex h-11 w-11 items-center justify-center rounded-xl text-fog/60 active:bg-ember/15 active:text-ember"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </>
  );
}
