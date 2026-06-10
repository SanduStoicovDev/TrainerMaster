import { createClient } from "@/lib/supabase/server";
import { todayInRome } from "@/lib/calc";
import { ScanClient, type MyFood } from "./ScanClient";

export default async function ScanPage({
  searchParams,
}: {
  searchParams: Promise<{ manual?: string; date?: string }>;
}) {
  const { manual, date } = await searchParams;
  const today = todayInRome();
  const eatenOn =
    date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today ? date : today;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Libreria personale: alimenti recenti per il riuso rapido nel form manuale
  const { data: myFoods } = await supabase
    .from("user_foods")
    .select(
      "barcode, name, brand, kcal_per_100g, protein_g, carbs_g, fat_g, serving_size_g",
    )
    .eq("user_id", user!.id)
    .order("updated_at", { ascending: false })
    .limit(8);

  return (
    <ScanClient
      initialManual={manual === "1"}
      eatenOn={eatenOn}
      isToday={eatenOn === today}
      myFoods={(myFoods ?? []) as MyFood[]}
    />
  );
}
