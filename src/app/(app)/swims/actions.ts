"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SwimFormState = { error: string | null };

const STYLES = [
  "freestyle",
  "breaststroke",
  "backstroke",
  "butterfly",
  "mixed",
] as const;

function num(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const n = Number.parseFloat(raw.trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export async function addSwim(
  _prev: SwimFormState,
  formData: FormData,
): Promise<SwimFormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const distance = num(formData, "distance_m");
  if (distance == null || distance <= 0 || distance > 50000) {
    return { error: "Inserisci una distanza valida (in metri)." };
  }

  const m = num(formData, "duration_m") ?? 0;
  const s = num(formData, "duration_s") ?? 0;
  const durationSec = Math.round(m * 60 + s);
  if (durationSec <= 0) {
    return { error: "Inserisci la durata della nuotata." };
  }

  const styleRaw = formData.get("style");
  const style = STYLES.includes(styleRaw as (typeof STYLES)[number])
    ? (styleRaw as string)
    : null;

  const poolLength = num(formData, "pool_length_m");
  const laps =
    poolLength && poolLength > 0
      ? Math.round(distance / poolLength)
      : null;

  const performedAtRaw = formData.get("performed_at");
  const performedAt =
    typeof performedAtRaw === "string" && performedAtRaw !== ""
      ? new Date(performedAtRaw)
      : new Date();
  if (Number.isNaN(performedAt.getTime())) {
    return { error: "Data non valida." };
  }

  const { error } = await supabase.from("swims").insert({
    user_id: user.id,
    performed_at: performedAt.toISOString(),
    distance_m: Math.round(distance),
    duration_sec: durationSec,
    style,
    pool_length_m: poolLength ? Math.round(poolLength) : null,
    laps,
  });

  if (error) {
    return { error: "Salvataggio non riuscito. Riprova." };
  }

  revalidatePath("/workouts");
  revalidatePath("/dashboard");
  redirect("/workouts");
}

export async function deleteSwim(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase.from("swims").delete().eq("id", id).eq("user_id", user.id);

  revalidatePath("/workouts");
  revalidatePath("/dashboard");
}
