"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type RunFormState = { error: string | null };

function num(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const n = Number.parseFloat(raw.trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export async function addRun(
  _prev: RunFormState,
  formData: FormData,
): Promise<RunFormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const distance = num(formData, "distance_km");
  if (distance == null || distance <= 0 || distance > 500) {
    return { error: "Inserisci una distanza valida (in km)." };
  }

  const h = num(formData, "duration_h") ?? 0;
  const m = num(formData, "duration_m") ?? 0;
  const s = num(formData, "duration_s") ?? 0;
  const durationSec = Math.round(h * 3600 + m * 60 + s);
  if (durationSec <= 0) {
    return { error: "Inserisci la durata della corsa." };
  }

  const performedAtRaw = formData.get("performed_at");
  const performedAt =
    typeof performedAtRaw === "string" && performedAtRaw !== ""
      ? new Date(performedAtRaw)
      : new Date();
  if (Number.isNaN(performedAt.getTime())) {
    return { error: "Data non valida." };
  }

  const notesRaw = formData.get("notes");
  const notes =
    typeof notesRaw === "string" && notesRaw.trim() !== ""
      ? notesRaw.trim()
      : null;

  const { error } = await supabase.from("runs").insert({
    user_id: user.id,
    performed_at: performedAt.toISOString(),
    distance_km: distance,
    duration_sec: durationSec,
    avg_hr: num(formData, "avg_hr"),
    max_hr: num(formData, "max_hr"),
    elevation_gain_m: num(formData, "elevation_gain_m"),
    notes,
  });

  if (error) {
    return { error: "Salvataggio non riuscito. Riprova." };
  }

  revalidatePath("/workouts");
  revalidatePath("/dashboard");
  redirect("/workouts");
}

export async function deleteRun(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase.from("runs").delete().eq("id", id).eq("user_id", user.id);

  revalidatePath("/workouts");
  revalidatePath("/dashboard");
}
