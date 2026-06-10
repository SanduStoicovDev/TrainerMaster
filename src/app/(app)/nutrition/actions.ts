"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { todayInRome } from "@/lib/calc";
import { MEAL_TYPES, type MealType } from "@/lib/labels";

export type MealActionResult = { error: string } | undefined;
export type TargetsFormState = { error: string | null };

function validMealType(v: unknown): v is MealType {
  return MEAL_TYPES.includes(v as MealType);
}

function validDate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
}

/** Scala un valore per-100g sulla quantità; null resta null (dato mancante ≠ 0). */
function scale(per100: number | null, quantityG: number): number | null {
  if (per100 == null) return null;
  return Math.round(((per100 * quantityG) / 100) * 10) / 10;
}

/**
 * Logga un prodotto della cache: lo snapshot macro viene calcolato dal DB.
 * Se il prodotto non è in cache (upsert best-effort della route fallito),
 * usa `fallback` e salva come voce custom_name (la FK barcode richiederebbe
 * la riga in food_products).
 */
export async function logProductMeal(input: {
  barcode: string;
  quantityG: number;
  mealType: string;
  eatenOn?: string;
  fallback?: {
    name: string;
    kcalPer100: number | null;
    proteinPer100: number | null;
    carbsPer100: number | null;
    fatPer100: number | null;
  };
}): Promise<MealActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (!Number.isFinite(input.quantityG) || input.quantityG <= 0) {
    return { error: "Inserisci una quantità valida (in grammi)." };
  }
  if (!validMealType(input.mealType)) {
    return { error: "Tipo pasto non valido." };
  }

  const { data: product } = await supabase
    .from("food_products")
    .select("barcode, kcal_per_100g, protein_g, carbs_g, fat_g")
    .eq("barcode", input.barcode)
    .maybeSingle();

  const q = input.quantityG;
  const eatenOn = validDate(input.eatenOn) ? input.eatenOn : todayInRome();

  if (!product) {
    const fb = input.fallback;
    if (!fb || fb.kcalPer100 == null) {
      return { error: "Prodotto non trovato. Riprova la scansione." };
    }
    const { error } = await supabase.from("meal_logs").insert({
      user_id: user.id,
      eaten_on: eatenOn,
      meal_type: input.mealType,
      custom_name: fb.name,
      quantity_g: q,
      kcal: scale(fb.kcalPer100, q),
      protein_g: scale(fb.proteinPer100, q),
      carbs_g: scale(fb.carbsPer100, q),
      fat_g: scale(fb.fatPer100, q),
    });
    if (error) return { error: "Salvataggio non riuscito. Riprova." };
    revalidatePath("/nutrition");
    revalidatePath("/dashboard");
    redirect("/nutrition");
  }

  const { error } = await supabase.from("meal_logs").insert({
    user_id: user.id,
    eaten_on: eatenOn,
    meal_type: input.mealType,
    barcode: product.barcode,
    quantity_g: q,
    kcal: scale(
      product.kcal_per_100g != null ? Number(product.kcal_per_100g) : null,
      q,
    ),
    protein_g: scale(
      product.protein_g != null ? Number(product.protein_g) : null,
      q,
    ),
    carbs_g: scale(
      product.carbs_g != null ? Number(product.carbs_g) : null,
      q,
    ),
    fat_g: scale(product.fat_g != null ? Number(product.fat_g) : null, q),
  });

  if (error) {
    return { error: "Salvataggio non riuscito. Riprova." };
  }

  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  redirect("/nutrition");
}

/**
 * Inserimento manuale: valori dichiarati per 100g, snapshot scalato sulla
 * quantità. Salvataggio anche in user_foods (libreria personale), così un
 * barcode sconosciuto a OFF viene riconosciuto alla prossima scansione.
 */
export async function logManualMeal(input: {
  name: string;
  quantityG: number;
  mealType: string;
  kcalPer100: number;
  proteinPer100: number | null;
  carbsPer100: number | null;
  fatPer100: number | null;
  eatenOn?: string;
  /** barcode sconosciuto a OFF da associare all'alimento personale */
  barcode?: string | null;
}): Promise<MealActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = input.name.trim();
  if (!name) return { error: "Inserisci il nome dell'alimento." };
  if (!Number.isFinite(input.quantityG) || input.quantityG <= 0) {
    return { error: "Inserisci una quantità valida (in grammi)." };
  }
  if (!Number.isFinite(input.kcalPer100) || input.kcalPer100 < 0) {
    return { error: "Inserisci le kcal per 100 g." };
  }
  if (!validMealType(input.mealType)) {
    return { error: "Tipo pasto non valido." };
  }

  const q = input.quantityG;
  const { error } = await supabase.from("meal_logs").insert({
    user_id: user.id,
    eaten_on: validDate(input.eatenOn) ? input.eatenOn : todayInRome(),
    meal_type: input.mealType,
    custom_name: name,
    quantity_g: q,
    kcal: scale(input.kcalPer100, q),
    protein_g: scale(input.proteinPer100, q),
    carbs_g: scale(input.carbsPer100, q),
    fat_g: scale(input.fatPer100, q),
  });

  if (error) {
    return { error: "Salvataggio non riuscito. Riprova." };
  }

  await rememberUserFood(supabase, user.id, name, input);

  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  redirect("/nutrition");
}

/** Aggiorna la libreria personale. Best-effort: un errore qui non blocca il log. */
async function rememberUserFood(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  name: string,
  input: {
    kcalPer100: number;
    proteinPer100: number | null;
    carbsPer100: number | null;
    fatPer100: number | null;
    barcode?: string | null;
  },
) {
  const barcode =
    typeof input.barcode === "string" && /^\d{8,14}$/.test(input.barcode)
      ? input.barcode
      : null;

  const row = {
    user_id: userId,
    barcode,
    name,
    kcal_per_100g: input.kcalPer100,
    protein_g: input.proteinPer100,
    carbs_g: input.carbsPer100,
    fat_g: input.fatPer100,
    updated_at: new Date().toISOString(),
  };

  // Dedup per barcode se presente, altrimenti per nome (case-insensitive)
  let query = supabase.from("user_foods").select("id").eq("user_id", userId);
  query = barcode
    ? query.eq("barcode", barcode)
    : query.ilike("name", name.replace(/[%_]/g, "\\$&"));
  const { data: existing } = await query.limit(1).maybeSingle();

  if (existing) {
    await supabase.from("user_foods").update(row).eq("id", existing.id);
  } else {
    await supabase.from("user_foods").insert(row);
  }
}

export async function deleteMealLog(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase.from("meal_logs").delete().eq("id", id).eq("user_id", user.id);

  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
}

// Solo cifre: "2.200" o "2,5" devono fallire, non diventare 2
function intField(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const v = raw.trim();
  if (!/^\d+$/.test(v)) return null;
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
}

export async function saveTargets(
  _prev: TargetsFormState,
  formData: FormData,
): Promise<TargetsFormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const kcal = intField(formData, "kcal_target");
  if (kcal == null || kcal <= 0 || kcal > 10000) {
    return { error: "Inserisci un target kcal valido." };
  }

  // Un target al giorno: salvare oggi sovrascrive quello di oggi,
  // lo storico dei giorni precedenti resta intatto.
  const { error } = await supabase.from("nutrition_targets").upsert(
    {
      user_id: user.id,
      effective_from: todayInRome(),
      kcal_target: kcal,
      protein_g: intField(formData, "protein_g"),
      carbs_g: intField(formData, "carbs_g"),
      fat_g: intField(formData, "fat_g"),
    },
    { onConflict: "user_id,effective_from" },
  );

  if (error) {
    return { error: "Salvataggio non riuscito. Riprova." };
  }

  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  redirect("/nutrition");
}
