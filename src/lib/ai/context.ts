import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { epley1RM, formatPace, todayInRome, type Goal } from "@/lib/calc";
import type { PerfInputs } from "./performance-index";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Contesto compatto (~1-2k token) per Gemini: riassunti, MAI righe raw.
 * Chiavi in italiano: il coach risponde in italiano citando questi numeri.
 */
export type CoachContext = Record<string, unknown>;

export type CoachData = {
  context: CoachContext;
  perfInputs: PerfInputs;
};

const daysAgoIso = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

const round = (n: number, d = 1) => {
  const f = 10 ** d;
  return Math.round(n * f) / f;
};

/** Pendenza per settimana via least squares su punti (settimana, valore). */
function weeklySlope(points: { week: number; value: number }[]): number | null {
  if (points.length < 2) return null;
  const n = points.length;
  const mx = points.reduce((s, p) => s + p.week, 0) / n;
  const my = points.reduce((s, p) => s + p.value, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of points) {
    num += (p.week - mx) * (p.value - my);
    den += (p.week - mx) ** 2;
  }
  return den === 0 ? null : round(num / den, 3);
}

export async function buildCoachData(
  supabase: Supabase,
  userId: string,
): Promise<CoachData> {
  const today = todayInRome();
  const sevenDaysAgo = new Date(`${today}T00:00:00Z`);
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);
  const sevenDaysAgoStr = sevenDaysAgo.toISOString().slice(0, 10);

  const [
    { data: profile },
    { data: target },
    { data: measurements },
    { data: sets },
    { data: runs },
    { data: swims },
    { count: workouts28 },
    { count: workouts90 },
    { data: meals },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("display_name, sex, birth_date, height_cm, activity_level, goal")
      .eq("id", userId)
      .single(),
    supabase
      .from("nutrition_targets")
      .select("kcal_target, protein_g, carbs_g, fat_g")
      .eq("user_id", userId)
      .lte("effective_from", today)
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("body_measurements")
      .select("measured_at, weight_kg, body_fat_pct")
      .eq("user_id", userId)
      .gte("measured_at", daysAgoIso(56))
      .order("measured_at", { ascending: true }),
    supabase
      .from("workout_sets")
      .select(
        "exercise_id, reps, weight_kg, exercises(name), workouts!inner(performed_at)",
      )
      .eq("user_id", userId)
      .gt("weight_kg", 0)
      .gte("workouts.performed_at", daysAgoIso(60)),
    supabase
      .from("runs")
      .select("performed_at, distance_km, duration_sec")
      .eq("user_id", userId)
      .gte("performed_at", daysAgoIso(60))
      .order("performed_at", { ascending: false }),
    supabase
      .from("swims")
      .select("performed_at, distance_m")
      .eq("user_id", userId)
      .gte("performed_at", daysAgoIso(60)),
    supabase
      .from("workouts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("performed_at", daysAgoIso(28)),
    supabase
      .from("workouts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("performed_at", daysAgoIso(90)),
    supabase
      .from("meal_logs")
      .select("eaten_on, kcal")
      .eq("user_id", userId)
      .gte("eaten_on", sevenDaysAgoStr),
  ]);

  // --- Peso: medie settimanali (settimana 0 = più vecchia) -------------
  const weekBuckets = new Map<
    number,
    { w: number[]; bf: number[] }
  >();
  const now = Date.now();
  for (const m of measurements ?? []) {
    const age = now - new Date(m.measured_at).getTime();
    const week = 7 - Math.min(7, Math.floor(age / (7 * 86_400_000)));
    const b = weekBuckets.get(week) ?? { w: [], bf: [] };
    b.w.push(Number(m.weight_kg));
    if (m.body_fat_pct != null) b.bf.push(Number(m.body_fat_pct));
    weekBuckets.set(week, b);
  }
  const weeklyWeights = [...weekBuckets.entries()]
    .sort(([a], [b]) => a - b)
    .map(([week, b]) => ({
      week,
      weight: round(b.w.reduce((s, x) => s + x, 0) / b.w.length),
      bf:
        b.bf.length > 0
          ? round(b.bf.reduce((s, x) => s + x, 0) / b.bf.length)
          : null,
    }));

  const weightTrend = weeklySlope(
    weeklyWeights.map((p) => ({ week: p.week, value: p.weight })),
  );
  const bfTrend = weeklySlope(
    weeklyWeights
      .filter((p) => p.bf != null)
      .map((p) => ({ week: p.week, value: p.bf! })),
  );

  // --- Forza: top 5 esercizi, best e1RM 0-30g vs 31-60g ----------------
  type SetRow = {
    exercise_id: string;
    reps: number;
    weight_kg: number;
    exercises: { name: string } | null;
    workouts: { performed_at: string } | null;
  };
  const cutoff30 = now - 30 * 86_400_000;
  const byExercise = new Map<
    string,
    { name: string; count: number; recent: number; previous: number }
  >();
  for (const s of (sets ?? []) as unknown as SetRow[]) {
    if (!s.workouts) continue;
    const e = byExercise.get(s.exercise_id) ?? {
      name: s.exercises?.name ?? "Esercizio",
      count: 0,
      recent: 0,
      previous: 0,
    };
    e.count++;
    const e1rm = epley1RM(Number(s.weight_kg), s.reps);
    if (new Date(s.workouts.performed_at).getTime() >= cutoff30) {
      e.recent = Math.max(e.recent, e1rm);
    } else {
      e.previous = Math.max(e.previous, e1rm);
    }
    byExercise.set(s.exercise_id, e);
  }
  const topExercises = [...byExercise.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // --- Cardio: 0-30g vs 31-60g -----------------------------------------
  const splitRuns = { recentKm: 0, previousKm: 0, recentSec: 0, previousSec: 0 };
  for (const r of runs ?? []) {
    const recent = new Date(r.performed_at).getTime() >= cutoff30;
    const km = Number(r.distance_km);
    if (recent) {
      splitRuns.recentKm += km;
      splitRuns.recentSec += r.duration_sec;
    } else {
      splitRuns.previousKm += km;
      splitRuns.previousSec += r.duration_sec;
    }
  }
  let recentSwimM = 0;
  let previousSwimM = 0;
  for (const s of swims ?? []) {
    if (new Date(s.performed_at).getTime() >= cutoff30) {
      recentSwimM += s.distance_m;
    } else {
      previousSwimM += s.distance_m;
    }
  }
  const cardioSessions = (runs ?? []).length + (swims ?? []).length;
  const cardioSessions28 = [...(runs ?? []), ...(swims ?? [])].filter(
    (x) => new Date(x.performed_at).getTime() >= now - 28 * 86_400_000,
  ).length;

  // --- Nutrizione: aderenza 7 giorni (target corrente, approssimazione) -
  const kcalByDay = new Map<string, number>();
  for (const m of meals ?? []) {
    if (m.kcal == null) continue;
    kcalByDay.set(m.eaten_on, (kcalByDay.get(m.eaten_on) ?? 0) + Number(m.kcal));
  }
  const kcalTarget = target?.kcal_target ?? null;
  const daysLogged = kcalByDay.size;
  const daysWithinTarget = kcalTarget
    ? [...kcalByDay.values()].filter(
        (k) => Math.abs(k - kcalTarget) <= kcalTarget * 0.1,
      ).length
    : 0;

  // --- Consistenza ------------------------------------------------------
  const sessions28 = (workouts28 ?? 0) + cardioSessions28;
  const anyActivity90 = (workouts90 ?? 0) + cardioSessions > 0;
  const sessionsPerWeek = anyActivity90 ? round(sessions28 / 4, 1) : null;

  const age = profile?.birth_date
    ? Math.floor(
        (now - new Date(profile.birth_date).getTime()) /
          (365.25 * 86_400_000),
      )
    : null;

  const perfInputs: PerfInputs = {
    goal: (profile?.goal ?? null) as Goal | null,
    strengthPairs: topExercises.map((e) => ({
      name: e.name,
      recent: e.recent,
      previous: e.previous,
    })),
    cardio: {
      recentKm: splitRuns.recentKm,
      previousKm: splitRuns.previousKm,
      recentPaceSec:
        splitRuns.recentKm > 0 ? splitRuns.recentSec / splitRuns.recentKm : null,
      previousPaceSec:
        splitRuns.previousKm > 0
          ? splitRuns.previousSec / splitRuns.previousKm
          : null,
      recentSwimM,
      previousSwimM,
    },
    body: { weightTrendKgPerWeek: weightTrend, bfTrendPctPerWeek: bfTrend },
    sessionsPerWeek,
    nutrition: kcalTarget ? { daysLogged, daysWithinTarget } : null,
  };

  const context: CoachContext = {
    profilo: {
      nome: profile?.display_name ?? null,
      sesso: profile?.sex ?? null,
      eta: age,
      altezza_cm: profile?.height_cm ?? null,
      obiettivo: profile?.goal ?? null,
      livello_attivita: profile?.activity_level ?? null,
    },
    target_nutrizionale: target ?? null,
    peso_8_settimane: {
      medie_settimanali: weeklyWeights.map((p) => ({
        settimane_fa: 7 - p.week,
        peso_kg: p.weight,
        massa_grassa_pct: p.bf,
      })),
      trend_kg_per_settimana: weightTrend,
      trend_bf_pct_per_settimana: bfTrend,
    },
    forza_top_esercizi: topExercises.map((e) => ({
      esercizio: e.name,
      e1rm_kg_ultimi_30g: e.recent > 0 ? round(e.recent) : null,
      e1rm_kg_30g_precedenti: e.previous > 0 ? round(e.previous) : null,
    })),
    corse_ultime_5: (runs ?? []).slice(0, 5).map((r) => ({
      data: r.performed_at.slice(0, 10),
      km: round(Number(r.distance_km), 2),
      pace_min_km: formatPace(r.duration_sec / Number(r.distance_km)),
    })),
    nuoto_metri_30g: recentSwimM,
    sessioni_per_settimana_28g: sessionsPerWeek,
    nutrizione_7_giorni: {
      giorni_con_log: daysLogged,
      giorni_entro_10pct_target: kcalTarget ? daysWithinTarget : null,
      kcal_medie_giorni_loggati:
        daysLogged > 0
          ? Math.round(
              [...kcalByDay.values()].reduce((s, k) => s + k, 0) / daysLogged,
            )
          : null,
      kcal_target: kcalTarget,
    },
  };

  return { context, perfInputs };
}
