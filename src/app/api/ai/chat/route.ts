import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildCoachData } from "@/lib/ai/context";
import { computePerformanceIndex } from "@/lib/ai/performance-index";
import { COACH_SYSTEM_PROMPT, GEMINI_MODEL, getGenAI } from "@/lib/ai/gemini";

// Cap giornaliero messaggi utente. Finestra mobile di 24h invece della
// mezzanotte Europe/Rome: costruire l'istante di mezzanotte locale lato
// server è fragile coi cambi ora (CET/CEST), le ultime 24h sono equivalenti
// in pratica per un rate limit.
const DAILY_MESSAGE_LIMIT = 50;
const HISTORY_SIZE = 10;

type ChatBody = {
  conversationId?: string;
  message: string;
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: ChatBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (message.length < 1 || message.length > 2000) {
    return NextResponse.json({ error: "invalid_message" }, { status: 400 });
  }

  // --- Rate limit: messaggi user nelle ultime 24h -----------------------
  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: sentToday } = await supabase
    .from("ai_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("role", "user")
    .gte("created_at", since24h);
  if ((sentToday ?? 0) >= DAILY_MESSAGE_LIMIT) {
    return NextResponse.json({ error: "limit" }, { status: 429 });
  }

  // --- Conversazione: esistente (verificata) o nuova ---------------------
  let conversationId: string;
  let conversationCreated = false;
  if (body.conversationId) {
    const { data: conversation } = await supabase
      .from("ai_conversations")
      .select("id")
      .eq("id", body.conversationId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!conversation) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
    conversationId = conversation.id;
  } else {
    const { data: created, error } = await supabase
      .from("ai_conversations")
      .insert({ user_id: user.id, title: message.slice(0, 60) })
      .select("id")
      .single();
    if (error || !created) {
      return NextResponse.json({ error: "db" }, { status: 500 });
    }
    conversationId = created.id;
    conversationCreated = true;
  }

  const { data: userMessage, error: insertError } = await supabase
    .from("ai_messages")
    .insert({
      conversation_id: conversationId,
      user_id: user.id,
      role: "user",
      content: message,
    })
    .select("id")
    .single();
  if (insertError || !userMessage) {
    return NextResponse.json({ error: "db" }, { status: 500 });
  }

  // --- Storia: ultimi 10 messaggi, escluso quello appena inserito --------
  const { data: historyRows } = await supabase
    .from("ai_messages")
    .select("id, role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(HISTORY_SIZE + 1);
  // Sanifica la storia: Gemini vuole turni alternati user/model. Messaggi
  // user consecutivi (richieste fallite in passato) vengono compattati
  // tenendo il più recente; la storia deve iniziare con 'user'.
  const ordered = (historyRows ?? [])
    .filter((m) => m.id !== userMessage.id)
    .slice(0, HISTORY_SIZE)
    .reverse();
  const alternating: typeof ordered = [];
  for (const m of ordered) {
    if (alternating.length === 0 && m.role !== "user") continue;
    if (alternating[alternating.length - 1]?.role === m.role) {
      alternating[alternating.length - 1] = m;
    } else {
      alternating.push(m);
    }
  }
  // l'ultimo turno della storia deve essere 'model' (dopo arriva il nuovo user)
  if (alternating[alternating.length - 1]?.role === "user") alternating.pop();
  const history = alternating.map((m) => ({
    role: m.role as "user" | "model",
    parts: [{ text: m.content }],
  }));

  // --- Contesto utente + performance index (deterministico) --------------
  const { context, perfInputs } = await buildCoachData(supabase, user.id);
  const perf = computePerformanceIndex(perfInputs);
  const systemInstruction =
    COACH_SYSTEM_PROMPT +
    "\n\nCONTESTO UTENTE (JSON):\n" +
    JSON.stringify({ ...context, performance_index: perf });

  // Gemini free tier dà spesso 503 "model overloaded" transitori: si ritenta
  // con backoff prima di arrendersi.
  let geminiStream: AsyncGenerator<{ text?: string }> | null = null;
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      geminiStream = await getGenAI().models.generateContentStream({
        model: GEMINI_MODEL,
        contents: [...history, { role: "user", parts: [{ text: message }] }],
        config: { systemInstruction },
      });
      break;
    } catch (err) {
      lastError = err;
      console.error(`[ai/chat] tentativo ${attempt} fallito:`, err);
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
  }

  if (!geminiStream) {
    console.error("[ai/chat] Gemini non disponibile dopo 3 tentativi:", lastError);
    // Niente orfani: il messaggio senza risposta (e l'eventuale conversazione
    // appena creata) vengono rimossi, così l'utente può semplicemente riprovare.
    await supabase.from("ai_messages").delete().eq("id", userMessage.id);
    if (conversationCreated) {
      await supabase.from("ai_conversations").delete().eq("id", conversationId);
    }
    return NextResponse.json({ error: "ai_unavailable" }, { status: 502 });
  }

  const encoder = new TextEncoder();
  let accumulated = "";

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of geminiStream) {
          const text = chunk.text;
          if (text) {
            accumulated += text;
            controller.enqueue(encoder.encode(text));
          }
        }
        controller.close();
      } catch {
        // Stream già partito: si può solo chiudere.
        try {
          controller.close();
        } catch {
          // già chiuso/errored
        }
      } finally {
        // Persiste la risposta anche se il client si è disconnesso.
        if (accumulated.length > 0) {
          await supabase.from("ai_messages").insert({
            conversation_id: conversationId,
            user_id: user.id,
            role: "model",
            content: accumulated,
          });
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Conversation-Id": conversationId,
    },
  });
}
