import { createClient } from "@/lib/supabase/server";
import { TargetsForm } from "./TargetsForm";

export default async function TargetsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: current } = await supabase
    .from("nutrition_targets")
    .select("kcal_target, protein_g, carbs_g, fat_g")
    .eq("user_id", user!.id)
    .order("effective_from", { ascending: false })
    .limit(1)
    .maybeSingle();

  return <TargetsForm current={current ?? null} />;
}
