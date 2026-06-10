"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type MeasurementFormState = { error: string | null };

/** Parsa un numero accettando la virgola decimale italiana. Stringa vuota → null. */
function num(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const n = Number.parseFloat(raw.trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export async function addMeasurement(
  _prev: MeasurementFormState,
  formData: FormData,
): Promise<MeasurementFormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const weight = num(formData, "weight_kg");
  if (weight == null || weight <= 0 || weight > 400) {
    return { error: "Inserisci un peso valido (in kg)." };
  }

  const measuredAtRaw = formData.get("measured_at");
  const measuredAt =
    typeof measuredAtRaw === "string" && measuredAtRaw !== ""
      ? new Date(measuredAtRaw)
      : new Date();
  if (Number.isNaN(measuredAt.getTime())) {
    return { error: "Data non valida." };
  }
  if (measuredAt.getTime() > Date.now() + 5 * 60 * 1000) {
    return { error: "La data della misurazione non può essere nel futuro." };
  }

  const notesRaw = formData.get("notes");
  const notes =
    typeof notesRaw === "string" && notesRaw.trim() !== ""
      ? notesRaw.trim()
      : null;

  const { error } = await supabase.from("body_measurements").insert({
    user_id: user.id,
    measured_at: measuredAt.toISOString(),
    weight_kg: weight,
    body_fat_pct: num(formData, "body_fat_pct"),
    muscle_mass_kg: num(formData, "muscle_mass_kg"),
    water_pct: num(formData, "water_pct"),
    visceral_fat: num(formData, "visceral_fat"),
    bone_mass_kg: num(formData, "bone_mass_kg"),
    bmr_kcal: num(formData, "bmr_kcal"),
    bmi: num(formData, "bmi"),
    notes,
  });

  if (error) {
    return { error: "Salvataggio non riuscito. Riprova." };
  }

  revalidatePath("/body");
  revalidatePath("/dashboard");
  redirect("/body");
}

export async function deleteMeasurement(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("body_measurements")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  revalidatePath("/body");
  revalidatePath("/dashboard");
}
