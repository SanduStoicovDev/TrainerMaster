"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type WorkoutSetInput = {
  reps: number;
  weightKg: number;
  rpe: number | null;
};

export type WorkoutEntryInput = {
  /** null = esercizio nuovo da creare con newExerciseName */
  exerciseId: string | null;
  newExerciseName?: string;
  muscleGroup?: string | null;
  sets: WorkoutSetInput[];
};

export type WorkoutInput = {
  name: string | null;
  performedAt: string; // datetime-local locale del telefono
  durationMin: number | null;
  entries: WorkoutEntryInput[];
};

export type WorkoutResult = { error: string } | undefined;

export async function createWorkout(
  input: WorkoutInput,
): Promise<WorkoutResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const performedAt = new Date(input.performedAt);
  if (Number.isNaN(performedAt.getTime())) {
    return { error: "Data non valida." };
  }

  const entries = input.entries
    .map((e) => ({
      ...e,
      sets: e.sets.filter(
        (s) =>
          Number.isFinite(s.reps) &&
          s.reps > 0 &&
          Number.isFinite(s.weightKg) &&
          s.weightKg >= 0,
      ),
    }))
    .filter((e) => e.sets.length > 0);

  if (entries.length === 0) {
    return { error: "Aggiungi almeno un esercizio con una serie valida." };
  }

  // Crea gli eventuali esercizi personalizzati
  for (const entry of entries) {
    if (entry.exerciseId) continue;
    const name = entry.newExerciseName?.trim();
    if (!name) return { error: "Nome esercizio mancante." };
    const { data: created, error } = await supabase
      .from("exercises")
      .insert({
        user_id: user.id,
        name,
        muscle_group: entry.muscleGroup ?? null,
      })
      .select("id")
      .single();
    if (error || !created) {
      return { error: "Creazione esercizio non riuscita. Riprova." };
    }
    entry.exerciseId = created.id;
  }

  const { data: workout, error: workoutError } = await supabase
    .from("workouts")
    .insert({
      user_id: user.id,
      performed_at: performedAt.toISOString(),
      name: input.name?.trim() || null,
      duration_min:
        input.durationMin && input.durationMin > 0
          ? Math.round(input.durationMin)
          : null,
    })
    .select("id")
    .single();

  if (workoutError || !workout) {
    return { error: "Salvataggio non riuscito. Riprova." };
  }

  // set_number progressivo sull'intero workout: preserva l'ordine di inserimento
  let setNumber = 0;
  const rows = entries.flatMap((entry) =>
    entry.sets.map((s) => ({
      user_id: user.id,
      workout_id: workout.id,
      exercise_id: entry.exerciseId!,
      set_number: ++setNumber,
      reps: Math.round(s.reps),
      weight_kg: s.weightKg,
      rpe: s.rpe,
    })),
  );

  const { error: setsError } = await supabase
    .from("workout_sets")
    .insert(rows);

  if (setsError) {
    await supabase.from("workouts").delete().eq("id", workout.id);
    return { error: "Salvataggio delle serie non riuscito. Riprova." };
  }

  revalidatePath("/workouts");
  revalidatePath("/dashboard");
  redirect(`/workouts/${workout.id}`);
}

export async function deleteWorkout(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // workout_sets cascano via FK
  await supabase.from("workouts").delete().eq("id", id).eq("user_id", user.id);

  revalidatePath("/workouts");
  revalidatePath("/dashboard");
  redirect("/workouts");
}
