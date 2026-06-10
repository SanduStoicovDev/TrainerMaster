import { createClient } from "@/lib/supabase/server";
import { buildCoachData } from "@/lib/ai/context";
import {
  computePerformanceIndex,
  type PerformanceIndex,
} from "@/lib/ai/performance-index";
import { todayInRome } from "@/lib/calc";
import { CoachClient, type ChatMessage, type DietContent } from "./CoachClient";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Snapshot giornaliero dell'indice: la dashboard legge l'ultimo salvato. */
async function storeDailySnapshot(
  supabase: Supabase,
  userId: string,
  perf: PerformanceIndex,
) {
  const periodStart = new Date(Date.now() - 28 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await supabase.from("ai_insights").insert({
    user_id: userId,
    kind: "performance_index",
    score: perf.score,
    content: { components: perf.components },
    period_start: periodStart,
    period_end: todayInRome(),
  });
}

export default async function CoachPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Indice calcolato live (matematica deterministica, niente AI)
  const { perfInputs } = await buildCoachData(supabase, user!.id);
  const perf: PerformanceIndex | null = computePerformanceIndex(perfInputs);

  const [{ data: lastDiet }, { data: conversation }, { data: storedToday }] =
    await Promise.all([
      supabase
        .from("ai_insights")
        .select("content, created_at")
        .eq("user_id", user!.id)
        .eq("kind", "diet_suggestion")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("ai_conversations")
        .select("id")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("ai_insights")
        .select("id")
        .eq("user_id", user!.id)
        .eq("kind", "performance_index")
        // period_end è già la data civile di Roma: niente ambiguità di fuso
        .eq("period_end", todayInRome())
        .limit(1)
        .maybeSingle(),
    ]);

  if (perf && !storedToday) {
    await storeDailySnapshot(supabase, user!.id, perf);
  }

  let messages: ChatMessage[] = [];
  if (conversation) {
    const { data: msgs } = await supabase
      .from("ai_messages")
      .select("id, role, content")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true })
      .limit(40);
    messages = (msgs ?? []) as ChatMessage[];
  }

  return (
    <CoachClient
      perf={perf}
      diet={(lastDiet?.content as DietContent | undefined) ?? null}
      dietDate={lastDiet?.created_at ?? null}
      initialConversationId={conversation?.id ?? null}
      initialMessages={messages}
    />
  );
}
