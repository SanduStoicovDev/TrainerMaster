import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { E1RMChart, type E1RMPoint } from "@/components/charts/E1RMChart";
import { epley1RM } from "@/lib/calc";

type SetRow = {
  exercise_id: string;
  reps: number;
  weight_kg: number;
  exercises: { name: string } | null;
  workouts: { performed_at: string } | null;
};

export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ exercise?: string }>;
}) {
  const { exercise: exerciseParam } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);

  const { data: setsRaw } = await supabase
    .from("workout_sets")
    .select(
      "exercise_id, reps, weight_kg, exercises(name), workouts!inner(performed_at)",
    )
    .eq("user_id", user!.id)
    .gt("weight_kg", 0)
    .gte("workouts.performed_at", oneYearAgo.toISOString());

  const sets = (setsRaw ?? []) as unknown as SetRow[];

  // Esercizi ordinati per numero di serie registrate
  const byExercise = new Map<
    string,
    { name: string; count: number; points: Map<string, number> }
  >();
  for (const s of sets) {
    if (!s.workouts) continue;
    const entry = byExercise.get(s.exercise_id) ?? {
      name: s.exercises?.name ?? "Esercizio",
      count: 0,
      points: new Map<string, number>(),
    };
    entry.count++;
    const day = s.workouts.performed_at.slice(0, 10);
    const e1rm = epley1RM(Number(s.weight_kg), s.reps);
    entry.points.set(day, Math.max(entry.points.get(day) ?? 0, e1rm));
    byExercise.set(s.exercise_id, entry);
  }

  const exercises = [...byExercise.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 12);

  const selectedId =
    exercises.find(([id]) => id === exerciseParam)?.[0] ?? exercises[0]?.[0];
  const selected = selectedId ? byExercise.get(selectedId) : undefined;

  const chartData: E1RMPoint[] = selected
    ? [...selected.points.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, e1rm]) => ({ date, e1rm }))
    : [];

  const best = chartData.reduce((max, p) => Math.max(max, p.e1rm), 0);
  const first = chartData[0]?.e1rm ?? 0;
  const last = chartData[chartData.length - 1]?.e1rm ?? 0;
  const progress = first > 0 ? ((last - first) / first) * 100 : null;

  return (
    <main className="px-4 py-6">
      <header className="animate-rise flex items-center gap-3">
        <Link
          href="/workouts"
          aria-label="Torna a Sport"
          className="glass flex h-11 w-11 items-center justify-center rounded-xl text-fog active:scale-95"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <div>
          <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
            1RM stimato (Epley)
          </p>
          <h1 className="font-display text-xl font-bold">
            Progressione forza
          </h1>
        </div>
      </header>

      {exercises.length === 0 ? (
        <section className="glass animate-rise mt-10 px-6 py-12 text-center [animation-delay:100ms]">
          <span className="animate-pulse-glow text-5xl">📈</span>
          <h2 className="font-display mt-5 text-lg font-bold">
            Ancora nessun dato
          </h2>
          <p className="mt-2 text-sm text-fog">
            Registra qualche allenamento con i pesi e qui vedrai crescere il
            tuo 1RM stimato.
          </p>
          <Link href="/workouts/new" className="btn-volt mt-7 w-full">
            Nuovo allenamento
          </Link>
        </section>
      ) : (
        <>
          {/* Selettore esercizio */}
          <nav className="animate-rise mt-5 flex gap-2 overflow-x-auto pb-1 [animation-delay:80ms]">
            {exercises.map(([id, e]) => (
              <Link
                key={id}
                href={`/workouts/progress?exercise=${id}`}
                replace
                scroll={false}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-all ${
                  id === selectedId
                    ? "bg-volt text-carbon-950 shadow-[0_6px_24px_-8px_rgb(201_247_58/0.6)]"
                    : "glass text-fog active:scale-95"
                }`}
              >
                {e.name}
              </Link>
            ))}
          </nav>

          {selected && (
            <>
              <section className="animate-rise mt-4 grid grid-cols-2 gap-2 [animation-delay:140ms]">
                <div className="glass px-4 py-3">
                  <p className="text-[0.65rem] font-semibold tracking-wide text-fog uppercase">
                    Best e1RM
                  </p>
                  <p className="font-display mt-1 text-2xl font-bold text-volt">
                    {best.toLocaleString("it-IT", { maximumFractionDigits: 1 })}
                    <span className="ml-1 text-sm font-semibold text-fog">
                      kg
                    </span>
                  </p>
                </div>
                <div className="glass px-4 py-3">
                  <p className="text-[0.65rem] font-semibold tracking-wide text-fog uppercase">
                    Progresso
                  </p>
                  <p
                    className={`font-display mt-1 text-2xl font-bold ${
                      progress == null
                        ? "text-fog"
                        : progress >= 0
                          ? "text-ice"
                          : "text-ember"
                    }`}
                  >
                    {progress == null
                      ? "—"
                      : `${progress >= 0 ? "+" : ""}${progress.toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`}
                  </p>
                </div>
              </section>

              <section className="glass animate-rise mt-3 p-4 [animation-delay:200ms]">
                {chartData.length >= 2 ? (
                  <E1RMChart data={chartData} />
                ) : (
                  <p className="px-2 py-8 text-center text-sm text-fog">
                    Serve più di una sessione con questo esercizio per
                    tracciare il trend.
                  </p>
                )}
              </section>
            </>
          )}
        </>
      )}
    </main>
  );
}
