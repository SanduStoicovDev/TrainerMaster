"use client";

import { useEffect, useRef, useState } from "react";
import type {
  PerfComponent,
  PerformanceIndex,
} from "@/lib/ai/performance-index";

export type ChatMessage = {
  id?: string;
  role: "user" | "model";
  content: string;
};

export type DietContent = {
  analisi?: string;
  consigli?: string[];
  focus_settimana?: string;
};

function scoreColor(score: number): string {
  if (score < 40) return "#fb7185";
  if (score < 70) return "#c9f73a";
  return "#4fd8c4";
}

/* ---------------- Gauge indice ---------------- */

function PerfGauge({ perf }: { perf: PerformanceIndex | null }) {
  const size = 120;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = perf ? perf.score / 100 : 0;
  const color = perf ? scoreColor(perf.score) : "#8b94a6";

  return (
    <section className="glass animate-rise relative overflow-hidden p-5 [animation-delay:60ms]">
      <div
        aria-hidden
        className="absolute -top-16 -right-16 h-40 w-40 rounded-full bg-volt/12 blur-3xl"
      />
      <h2 className="text-sm font-semibold text-fog">Performance index</h2>

      {!perf ? (
        <p className="mt-3 text-sm text-fog">
          Ancora pochi dati: registra misurazioni, allenamenti e pasti per
          qualche settimana e l&apos;indice si attiva da solo.
        </p>
      ) : (
        <div className="mt-3 flex items-center gap-5">
          <div
            className="relative shrink-0"
            style={{ width: size, height: size }}
            role="img"
            aria-label={`Performance index ${perf.score} su 100`}
          >
            <svg width={size} height={size} className="-rotate-90">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="rgb(238 241 246 / 0.08)"
                strokeWidth={stroke}
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={color}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - pct)}
                style={{
                  ["--fill-from" as string]: `${c}`,
                  animation:
                    "ring-fill 1.1s cubic-bezier(0.22, 1, 0.36, 1) both",
                  filter: `drop-shadow(0 0 8px ${color}55)`,
                }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <p
                className="font-display text-3xl font-bold"
                style={{ color }}
              >
                {perf.score}
              </p>
            </div>
          </div>

          <ul className="min-w-0 flex-1 space-y-2">
            {perf.components.map((comp: PerfComponent) => (
              <li key={comp.key}>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-snow">
                    {comp.label}
                  </p>
                  <p className="font-mono text-xs text-fog">
                    {Math.round(comp.score)}
                  </p>
                </div>
                <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-snow/8">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${comp.score}%`,
                      background: scoreColor(comp.score),
                      animation:
                        "bar-fill 1s cubic-bezier(0.22, 1, 0.36, 1) both",
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* ---------------- Suggerimento dieta ---------------- */

function DietCard({
  diet,
  dietDate,
}: {
  diet: DietContent | null;
  dietDate: string | null;
}) {
  const [current, setCurrent] = useState(diet);
  const [date, setDate] = useState(dietDate);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "diet_suggestion" }),
      });
      if (!res.ok) {
        setError(
          res.status === 429
            ? "Limite giornaliero AI raggiunto: riprova domani."
            : "Coach AI non disponibile al momento. Riprova tra poco.",
        );
        return;
      }
      const data = (await res.json()) as {
        insight: { content: DietContent; created_at: string } | null;
      };
      if (data.insight) {
        setCurrent(data.insight.content);
        setDate(data.insight.created_at);
      }
    } catch {
      setError("Connessione assente. Riprova.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="glass animate-rise p-5 [animation-delay:120ms]">
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-fog">
          <span aria-hidden>🥗</span> Suggerimento dieta
        </h2>
        {date && (
          <p className="font-mono text-xs text-fog">
            {new Date(date).toLocaleDateString("it-IT", {
              day: "numeric",
              month: "short",
              timeZone: "Europe/Rome",
            })}
          </p>
        )}
      </header>

      {current ? (
        <div className="mt-3 space-y-3 text-sm leading-relaxed text-snow">
          {current.analisi && <p className="text-fog">{current.analisi}</p>}
          {current.consigli && current.consigli.length > 0 && (
            <ul className="space-y-2">
              {current.consigli.map((c, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-volt" aria-hidden>
                    →
                  </span>
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          )}
          {current.focus_settimana && (
            <p className="rounded-xl bg-volt/8 px-3 py-2.5 text-xs font-semibold text-volt">
              Focus della settimana: {current.focus_settimana}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-fog">
          Chiedi al coach un&apos;analisi della tua settimana alimentare con
          consigli basati sui tuoi numeri reali.
        </p>
      )}

      {error && (
        <p className="animate-pop mt-3 rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={generate}
        disabled={loading}
        className={`mt-4 w-full ${current ? "btn-ghost" : "btn-volt"}`}
      >
        {loading
          ? "Il coach sta analizzando…"
          : current
            ? "Genera un nuovo suggerimento"
            : "Genera suggerimento"}
      </button>
    </section>
  );
}

/* ---------------- Chat ---------------- */

function Chat({
  initialConversationId,
  initialMessages,
}: {
  initialConversationId: string | null;
  initialMessages: ChatMessage[];
}) {
  const [conversationId, setConversationId] = useState(initialConversationId);
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // true finché l'utente è "incollato" al fondo: se scrolla su per
  // rileggere, lo streaming non lo ritrascina giù a ogni chunk
  const stickToBottomRef = useRef(true);

  useEffect(() => {
    const el = listRef.current;
    if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send(forcedText?: string) {
    const text = (forcedText ?? input).trim();
    if (!text || streaming) return;
    setInput("");
    setError(null);
    setStreaming(true);
    setMessages((prev) => [
      ...prev,
      { role: "user", content: text },
      { role: "model", content: "" },
    ]);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: text }),
      });

      if (!res.ok || !res.body) {
        // niente perso: via le bolle ottimistiche, testo di nuovo nell'input
        setMessages((prev) => prev.slice(0, -2));
        setInput(text);
        setError(
          res.status === 429
            ? "Limite giornaliero di messaggi raggiunto: riprova domani."
            : "Coach AI non disponibile al momento. Riprova tra poco.",
        );
        return;
      }

      const newId = res.headers.get("X-Conversation-Id");
      if (newId) setConversationId(newId);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((prev) => {
          const next = [...prev];
          const last = next[next.length - 1];
          next[next.length - 1] = {
            ...last,
            content: last.content + chunk,
          };
          return next;
        });
      }
    } catch {
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.content === "") {
          // mai partita: ripristina l'input dell'utente
          setInput(text);
          return prev.slice(0, -2);
        }
        // troncata a metà: marcala come interrotta
        return [
          ...prev.slice(0, -1),
          { ...last, content: `${last.content}\n\n[risposta interrotta]` },
        ];
      });
      setError("Connessione interrotta. Riprova.");
    } finally {
      setStreaming(false);
    }
  }

  function newChat() {
    setConversationId(null);
    setMessages([]);
    setError(null);
  }

  return (
    <section className="glass animate-rise flex flex-col p-4 [animation-delay:180ms]">
      <header className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-fog">
          <span aria-hidden>💬</span> Chiedi al coach
        </h2>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={newChat}
            className="flex min-h-11 items-center rounded-xl px-3 text-xs font-bold text-volt active:scale-95"
          >
            + Nuova chat
          </button>
        )}
      </header>

      {/* live region separata: annunciare ogni chunk renderebbe la
          risposta incomprensibile con VoiceOver */}
      <p className="sr-only" role="status">
        {streaming ? "Il coach sta scrivendo" : ""}
      </p>

      <div
        ref={listRef}
        onScroll={() => {
          const el = listRef.current;
          if (el) {
            stickToBottomRef.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          }
        }}
        className="mt-2 max-h-[50dvh] space-y-3 overflow-y-auto overscroll-contain pr-1 lg:max-h-[62dvh]"
      >
        {messages.length === 0 && (
          <div className="space-y-2 py-2">
            <p className="text-sm text-fog">
              Il coach conosce i tuoi dati: peso, allenamenti, pasti. Prova:
            </p>
            {[
              "Com'è andata la mia settimana?",
              "Sto migliorando in palestra?",
              "Cosa posso sistemare nella dieta?",
            ].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="glass block w-full min-h-11 rounded-xl px-3 py-2.5 text-left text-sm text-snow active:scale-[0.98]"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={m.id ?? i}
            className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
              m.role === "user"
                ? "ml-auto bg-volt/15 text-snow"
                : "bg-snow/5 text-snow"
            }`}
          >
            {m.content ||
              (streaming && i === messages.length - 1 ? (
                <span className="inline-flex gap-1" aria-label="Il coach sta scrivendo">
                  <span className="animate-pulse-glow">●</span>
                  <span className="animate-pulse-glow [animation-delay:200ms]">●</span>
                  <span className="animate-pulse-glow [animation-delay:400ms]">●</span>
                </span>
              ) : (
                m.content
              ))}
          </div>
        ))}
      </div>

      {error && (
        <p className="animate-pop mt-3 rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember">
          {error}
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="mt-3 flex items-end gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Scrivi al coach…"
          enterKeyHint="send"
          aria-label="Messaggio per il coach"
          className="field flex-1"
        />
        <button
          type="submit"
          disabled={streaming || input.trim() === ""}
          aria-label="Invia messaggio"
          className="btn-volt h-12 w-12 shrink-0 !min-h-0 !p-0"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </form>
    </section>
  );
}

/* ---------------- Pagina ---------------- */

export function CoachClient({
  perf,
  diet,
  dietDate,
  initialConversationId,
  initialMessages,
}: {
  perf: PerformanceIndex | null;
  diet: DietContent | null;
  dietDate: string | null;
  initialConversationId: string | null;
  initialMessages: ChatMessage[];
}) {
  return (
    <main className="px-4 py-6">
      <header className="animate-rise">
        <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
          Coach AI
        </p>
        <h1 className="font-display mt-1 text-2xl font-bold">
          Il tuo <span className="text-volt">coach</span>
        </h1>
      </header>

      <div className="mt-5 space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
        <div className="space-y-4">
          <PerfGauge perf={perf} />
          <DietCard diet={diet} dietDate={dietDate} />
        </div>
        <Chat
          initialConversationId={initialConversationId}
          initialMessages={initialMessages}
        />
      </div>

      <p className="animate-rise mt-8 text-center text-xs text-fog [animation-delay:300ms]">
        Il coach AI non è un medico né un dietologo: le sue risposte non sono
        consigli medici. Per diete e programmi personalizzati rivolgiti a un
        professionista qualificato.
      </p>
    </main>
  );
}
