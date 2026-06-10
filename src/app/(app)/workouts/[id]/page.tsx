import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { epley1RM } from "@/lib/calc";
import { muscleLabel } from "@/lib/labels";
import { deleteWorkout } from "../actions";

type SetRow = {
  exercise_id: string;
  set_number: number;
  reps: number;
  weight_kg: number;
  rpe: number | null;
  exercises: { name: string; muscle_group: string | null } | null;
};

function kg(n: number) {
  return n.toLocaleString("it-IT", { maximumFractionDigits: 1 });
}

export default async function WorkoutDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: workout } = await supabase
    .from("workouts")
    .select("id, name, performed_at, duration_min, notes")
    .eq("id", id)
    .eq("user_id", user!.id)
    .maybeSingle();

  if (!workout) notFound();

  const { data: setsRaw } = await supabase
    .from("workout_sets")
    .select(
      "exercise_id, set_number, reps, weight_kg, rpe, exercises(name, muscle_group)",
    )
    .eq("workout_id", id)
    .order("set_number");

  const sets = (setsRaw ?? []) as unknown as SetRow[];

  const groups: {
    exerciseId: string;
    name: string;
    muscleGroup: string | null;
    sets: SetRow[];
  }[] = [];
  for (const row of sets) {
    let g = groups.find((x) => x.exerciseId === row.exercise_id);
    if (!g) {
      g = {
        exerciseId: row.exercise_id,
        name: row.exercises?.name ?? "Esercizio",
        muscleGroup: row.exercises?.muscle_group ?? null,
        sets: [],
      };
      groups.push(g);
    }
    g.sets.push(row);
  }

  const totalVolume = sets.reduce(
    (sum, s) => sum + s.reps * Number(s.weight_kg),
    0,
  );

  return (
    <main className="px-4 py-6">
      <header className="animate-rise flex items-center gap-3">
        <Link
          href="/workouts"
          aria-label="Torna a Sport"
          className="glass flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-fog active:scale-95"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
            {new Date(workout.performed_at).toLocaleDateString("it-IT", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "Europe/Rome",
            })}
          </p>
          <h1 className="font-display truncate text-xl font-bold">
            {workout.name ?? "Allenamento"}
          </h1>
        </div>
        <ConfirmDeleteButton
          action={deleteWorkout.bind(null, workout.id)}
          ariaLabel="Elimina allenamento"
        />
      </header>

      {/* Riepilogo */}
      <section className="animate-rise mt-5 grid grid-cols-3 gap-2 [animation-delay:80ms]">
        {[
          { label: "Esercizi", value: String(groups.length) },
          { label: "Serie", value: String(sets.length) },
          {
            label: "Volume",
            value: `${kg(totalVolume)} kg`,
          },
        ].map((s, i) => (
          <div
            key={s.label}
            className="glass animate-rise px-3 py-3 text-center"
            style={{ animationDelay: `${120 + i * 70}ms` }}
          >
            <p className="font-mono text-sm font-bold text-snow">{s.value}</p>
            <p className="mt-0.5 text-[0.65rem] font-semibold tracking-wide text-fog uppercase">
              {s.label}
            </p>
          </div>
        ))}
      </section>

      {workout.duration_min != null && (
        <p className="animate-rise mt-3 text-center font-mono text-xs text-fog [animation-delay:200ms]">
          Durata: {workout.duration_min} min
        </p>
      )}

      {/* Esercizi */}
      <section className="mt-6 space-y-3">
        {groups.map((g, i) => {
          const best = Math.max(
            ...g.sets.map((s) => epley1RM(Number(s.weight_kg), s.reps)),
          );
          return (
            <article
              key={g.exerciseId}
              className="glass animate-rise p-4"
              style={{ animationDelay: `${180 + i * 70}ms` }}
            >
              <header className="flex items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-snow">{g.name}</h2>
                  <p className="text-[0.65rem] font-semibold tracking-wide text-fog uppercase">
                    {muscleLabel(g.muscleGroup)}
                  </p>
                </div>
                {best > 0 && (
                  <p className="font-mono text-xs font-bold text-volt">
                    e1RM {kg(best)} kg
                  </p>
                )}
              </header>
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="text-left text-[0.65rem] font-semibold tracking-wide text-fog uppercase">
                    <th className="w-8 pb-1 font-mono font-normal">#</th>
                    <th className="pb-1">Kg</th>
                    <th className="pb-1">Reps</th>
                    <th className="pb-1 text-right">RPE</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  {g.sets.map((s, si) => (
                    <tr key={s.set_number} className="border-t border-line">
                      <td className="py-1.5 text-xs text-fog/70">{si + 1}</td>
                      <td className="py-1.5 font-bold text-snow">
                        {kg(Number(s.weight_kg))}
                      </td>
                      <td className="py-1.5 text-snow">{s.reps}</td>
                      <td className="py-1.5 text-right text-fog">
                        {s.rpe != null ? kg(Number(s.rpe)) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </article>
          );
        })}
      </section>

      {workout.notes && (
        <p className="glass animate-rise mt-4 px-4 py-3 text-sm text-fog [animation-delay:300ms]">
          {workout.notes}
        </p>
      )}
    </main>
  );
}
