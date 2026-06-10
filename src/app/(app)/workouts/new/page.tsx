import { createClient } from "@/lib/supabase/server";
import {
  WorkoutBuilder,
  type LastWorkout,
  type PrefillEntry,
} from "./WorkoutBuilder";

type SetRow = {
  exercise_id: string;
  set_number: number;
  reps: number;
  weight_kg: number;
  rpe: number | null;
  exercises: { name: string; muscle_group: string | null } | null;
};

export default async function NewWorkoutPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: exercises }, { data: last }] = await Promise.all([
    supabase
      .from("exercises")
      .select("id, name, muscle_group")
      .order("muscle_group")
      .order("name"),
    supabase
      .from("workouts")
      .select("id, name, performed_at")
      .eq("user_id", user!.id)
      .order("performed_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  let lastWorkout: LastWorkout | null = null;
  if (last) {
    const { data: sets } = await supabase
      .from("workout_sets")
      .select(
        "exercise_id, set_number, reps, weight_kg, rpe, exercises(name, muscle_group)",
      )
      .eq("workout_id", last.id)
      .order("set_number");

    const entries: PrefillEntry[] = [];
    for (const row of (sets ?? []) as unknown as SetRow[]) {
      let entry = entries.find((e) => e.exerciseId === row.exercise_id);
      if (!entry) {
        entry = {
          exerciseId: row.exercise_id,
          name: row.exercises?.name ?? "Esercizio",
          muscleGroup: row.exercises?.muscle_group ?? null,
          sets: [],
        };
        entries.push(entry);
      }
      entry.sets.push({
        reps: row.reps,
        weightKg: Number(row.weight_kg),
        rpe: row.rpe != null ? Number(row.rpe) : null,
      });
    }
    if (entries.length > 0) {
      lastWorkout = {
        name: last.name,
        performedAt: last.performed_at,
        entries,
      };
    }
  }

  return (
    <WorkoutBuilder exercises={exercises ?? []} lastWorkout={lastWorkout} />
  );
}
