import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { buildCoachData } from "@/lib/ai/context";
import { computePerformanceIndex } from "@/lib/ai/performance-index";
import { COACH_SYSTEM_PROMPT, GEMINI_MODEL, getGenAI } from "@/lib/ai/gemini";
import { todayInRome } from "@/lib/calc";

// Finestra mobile di 24h (vedi nota analoga in api/ai/chat).
const DAILY_INSIGHT_LIMIT = 20;

type InsightKind = "performance_index" | "diet_suggestion";

type DietSuggestion = {
  analisi: string;
  consigli: string[];
  focus_settimana: string;
};

const DIET_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    analisi: { type: Type.STRING },
    consigli: { type: Type.ARRAY, items: { type: Type.STRING } },
    focus_settimana: { type: Type.STRING },
  },
  required: ["analisi", "consigli", "focus_settimana"],
};

const DIET_USER_PROMPT =
  "Analizza la mia ultima settimana usando i numeri del contesto JSON e dammi " +
  "da 3 a 5 consigli alimentari concreti basati su quei dati. Indica anche un " +
  "focus principale per la prossima settimana.";

/** "YYYY-MM-DD" di `days` giorni prima della data odierna a Roma. */
function daysAgoInRome(days: number): string {
  const d = new Date(`${todayInRome()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

// Parse difensivo: Gemini con responseSchema dovrebbe rispettare la forma,
// ma il JSON resta output di un LLM.
function parseDietSuggestion(raw: string | undefined): DietSuggestion | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const o = parsed as Record<string, unknown>;
  if (typeof o.analisi !== "string" || typeof o.focus_settimana !== "string") {
    return null;
  }
  if (
    !Array.isArray(o.consigli) ||
    o.consigli.length === 0 ||
    !o.consigli.every((c) => typeof c === "string")
  ) {
    return null;
  }
  return {
    analisi: o.analisi,
    consigli: o.consigli as string[],
    focus_settimana: o.focus_settimana,
  };
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let kind: InsightKind;
  try {
    const body = await request.json();
    kind = body?.kind;
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  if (kind !== "performance_index" && kind !== "diet_suggestion") {
    return NextResponse.json({ error: "invalid_kind" }, { status: 400 });
  }

  // --- Rate limit: insight creati nelle ultime 24h -----------------------
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: createdToday } = await supabase
    .from("ai_insights")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .gte("created_at", since24h);
  if ((createdToday ?? 0) >= DAILY_INSIGHT_LIMIT) {
    return NextResponse.json({ error: "limit" }, { status: 429 });
  }

  const today = todayInRome();

  if (kind === "performance_index") {
    // Matematica deterministica: Gemini non c'entra.
    const { perfInputs } = await buildCoachData(supabase, user.id);
    const perf = computePerformanceIndex(perfInputs);
    if (perf === null) {
      return NextResponse.json({ insight: null });
    }

    const { data: inserted, error } = await supabase
      .from("ai_insights")
      .insert({
        user_id: user.id,
        kind,
        score: perf.score,
        content: { components: perf.components },
        period_start: daysAgoInRome(28),
        period_end: today,
      })
      .select("created_at")
      .single();
    if (error || !inserted) {
      return NextResponse.json({ error: "db" }, { status: 500 });
    }

    return NextResponse.json({
      insight: {
        score: perf.score,
        components: perf.components,
        created_at: inserted.created_at,
      },
    });
  }

  // --- diet_suggestion ----------------------------------------------------
  const { context, perfInputs } = await buildCoachData(supabase, user.id);
  const perf = computePerformanceIndex(perfInputs);
  const systemInstruction =
    COACH_SYSTEM_PROMPT +
    "\n\nCONTESTO UTENTE (JSON):\n" +
    JSON.stringify({ ...context, performance_index: perf });

  // Retry con backoff: il free tier Gemini dà 503 "overloaded" transitori
  let suggestion: DietSuggestion | null = null;
  for (let attempt = 1; attempt <= 3 && !suggestion; attempt++) {
    try {
      const response = await getGenAI().models.generateContent({
        model: GEMINI_MODEL,
        contents: [{ role: "user", parts: [{ text: DIET_USER_PROMPT }] }],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: DIET_RESPONSE_SCHEMA,
        },
      });
      suggestion = parseDietSuggestion(response.text);
    } catch (err) {
      console.error(`[ai/insights] tentativo ${attempt} fallito:`, err);
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
  }
  if (!suggestion) {
    return NextResponse.json({ error: "ai_unavailable" }, { status: 502 });
  }

  const { data: inserted, error } = await supabase
    .from("ai_insights")
    .insert({
      user_id: user.id,
      kind,
      score: null,
      content: suggestion,
      period_start: daysAgoInRome(7),
      period_end: today,
    })
    .select("created_at")
    .single();
  if (error || !inserted) {
    return NextResponse.json({ error: "db" }, { status: 500 });
  }

  return NextResponse.json({
    insight: { content: suggestion, created_at: inserted.created_at },
  });
}
