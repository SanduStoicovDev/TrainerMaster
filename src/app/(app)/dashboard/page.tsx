import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CountUp } from "@/components/ui/CountUp";
import { Sparkline } from "@/components/charts/Sparkline";
import { todayInRome, weightDeltaGood } from "@/lib/calc";
import { signOut } from "./actions";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const weekIso = sevenDaysAgo.toISOString();

  const [
    { data: profile },
    { data: recent },
    { data: latestTwo },
    { count: workoutCount },
    { count: runCount },
    { count: swimCount },
    { data: todayMeals },
    { data: target },
    { data: perfInsight },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, goal")
      .eq("id", user!.id)
      .single(),
    supabase
      .from("body_measurements")
      .select("weight_kg")
      .eq("user_id", user!.id)
      .gte("measured_at", thirtyDaysAgo.toISOString())
      .order("measured_at", { ascending: true }),
    supabase
      .from("body_measurements")
      .select("weight_kg, measured_at")
      .eq("user_id", user!.id)
      .order("measured_at", { ascending: false })
      .limit(2),
    supabase
      .from("workouts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user!.id)
      .gte("performed_at", weekIso),
    supabase
      .from("runs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user!.id)
      .gte("performed_at", weekIso),
    supabase
      .from("swims")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user!.id)
      .gte("performed_at", weekIso),
    supabase
      .from("meal_logs")
      .select("kcal")
      .eq("user_id", user!.id)
      .eq("eaten_on", todayInRome()),
    supabase
      .from("nutrition_targets")
      .select("kcal_target")
      .eq("user_id", user!.id)
      .lte("effective_from", todayInRome())
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("ai_insights")
      .select("score")
      .eq("user_id", user!.id)
      .eq("kind", "performance_index")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const perfScore = perfInsight?.score != null ? Number(perfInsight.score) : null;

  const sessionsWeek =
    (workoutCount ?? 0) + (runCount ?? 0) + (swimCount ?? 0);
  const kcalToday = (todayMeals ?? []).reduce(
    (sum, m) => sum + (m.kcal != null ? Number(m.kcal) : 0),
    0,
  );
  const kcalTarget = target?.kcal_target ?? null;

  const latest = latestTwo?.[0] ?? null;
  const previous = latestTwo?.[1] ?? null;
  const delta =
    latest && previous ? latest.weight_kg - previous.weight_kg : null;
  const deltaGood = delta == null ? null : weightDeltaGood(delta, profile?.goal);
  const sparkData = (recent ?? []).map((m) => ({ value: m.weight_kg }));

  const kcalPct =
    kcalTarget && kcalTarget > 0
      ? Math.min((kcalToday / kcalTarget) * 100, 100)
      : null;

  return (
    <main className="px-4 py-6">
      <header className="animate-rise flex items-start justify-between">
        <div>
          <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
            {new Date().toLocaleDateString("it-IT", {
              weekday: "long",
              day: "numeric",
              month: "long",
              timeZone: "Europe/Rome",
            })}
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold leading-tight">
            Ciao,{" "}
            <span className="text-volt">
              {profile?.display_name ?? "atleta"}
            </span>
          </h1>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            aria-label="Esci"
            className="glass flex h-11 w-11 items-center justify-center rounded-xl text-fog transition-colors active:scale-95 active:text-snow"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <path d="m16 17 5-5-5-5M21 12H9" />
            </svg>
          </button>
        </form>
      </header>

      {/* Tile peso — Fase 2 attiva */}
      <div className="mt-6 lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-3">
      <Link
        href="/body"
        className="glass animate-rise relative block overflow-hidden p-5 transition-transform active:scale-[0.98] [animation-delay:80ms]"
      >
        <div
          aria-hidden
          className="absolute -top-16 -right-16 h-44 w-44 rounded-full bg-volt/15 blur-3xl"
        />
        <div className="flex items-start justify-between">
          <p className="text-sm text-fog">Peso attuale</p>
          {delta != null && Math.abs(delta) >= 0.05 && (
            <span
              className={`animate-pop rounded-full px-2.5 py-1 font-mono text-xs font-bold [animation-delay:800ms] ${
                deltaGood == null
                  ? "bg-snow/8 text-fog"
                  : deltaGood
                    ? "bg-volt/15 text-volt"
                    : "bg-ember/15 text-ember"
              }`}
            >
              {delta > 0 ? "▲" : "▼"}{" "}
              {Math.abs(delta).toLocaleString("it-IT", {
                minimumFractionDigits: 1,
                maximumFractionDigits: 1,
              })}{" "}
              kg
            </span>
          )}
        </div>

        {latest ? (
          <>
            <p className="font-display mt-1 text-4xl font-bold tracking-tight">
              <CountUp value={latest.weight_kg} />
              <span className="ml-1.5 text-base font-semibold text-fog">
                kg
              </span>
            </p>
            <div className="mt-3 -mb-1">
              <Sparkline data={sparkData} />
            </div>
          </>
        ) : (
          <p className="mt-2 text-sm text-fog">
            Nessuna misurazione —{" "}
            <span className="font-semibold text-volt">
              registra la prima →
            </span>
          </p>
        )}
      </Link>

      {/* Tile allenamenti + nutrizione + performance */}
      <section className="mt-3 grid grid-cols-3 gap-3 lg:mt-0 lg:grid-cols-1">
        <Link
          href="/workouts"
          className="glass animate-rise relative overflow-hidden p-3.5 transition-transform active:scale-95 [animation-delay:160ms]"
        >
          <div
            aria-hidden
            className="absolute -top-8 -right-8 h-20 w-20 rounded-full bg-ice/15 blur-2xl"
          />
          <span className="text-lg">🏅</span>
          <p className="font-display mt-1 text-2xl font-bold text-ice">
            <CountUp value={sessionsWeek} decimals={0} />
          </p>
          <p className="mt-0.5 text-xs leading-tight font-medium text-fog">
            sessioni · 7gg
          </p>
        </Link>
        <Link
          href="/nutrition"
          className="glass animate-rise relative overflow-hidden p-3.5 transition-transform active:scale-95 [animation-delay:230ms]"
        >
          <div
            aria-hidden
            className="absolute -top-8 -right-8 h-20 w-20 rounded-full bg-volt/12 blur-2xl"
          />
          <span className="text-lg">🔥</span>
          <p className="font-display mt-1 text-2xl font-bold text-volt">
            <CountUp value={kcalToday} decimals={0} />
          </p>
          <p className="mt-0.5 text-xs leading-tight font-medium text-fog">
            {kcalTarget
              ? `su ${kcalTarget.toLocaleString("it-IT")} kcal`
              : "kcal oggi"}
          </p>
          {kcalPct != null && (
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-snow/8">
              <div
                className="h-full rounded-full bg-volt"
                style={{ width: `${kcalPct}%` }}
              />
            </div>
          )}
        </Link>
        <Link
          href="/coach"
          className="glass animate-rise relative overflow-hidden p-3.5 transition-transform active:scale-95 [animation-delay:300ms]"
        >
          <div
            aria-hidden
            className="absolute -top-8 -right-8 h-20 w-20 rounded-full bg-ember/10 blur-2xl"
          />
          <span className="text-lg">⚡</span>
          {perfScore != null ? (
            <p
              className={`font-display mt-1 text-2xl font-bold ${
                perfScore < 40
                  ? "text-ember"
                  : perfScore < 70
                    ? "text-volt"
                    : "text-ice"
              }`}
            >
              <CountUp value={perfScore} decimals={0} />
            </p>
          ) : (
            <p className="font-display mt-1 text-2xl font-bold text-fog/40">—</p>
          )}
          <p className="mt-0.5 text-xs leading-tight font-medium text-fog">
            Performance
          </p>
        </Link>
      </section>
      </div>

      <p className="animate-rise mt-10 text-center text-xs text-fog/60 [animation-delay:400ms]">
        TrainerMaster non fornisce consigli medici. Per diete e programmi di
        allenamento personalizzati consulta un professionista.
      </p>
    </main>
  );
}
