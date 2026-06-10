import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CountUp } from "@/components/ui/CountUp";
import { BodyCharts, type BodyPoint } from "@/components/charts/BodyCharts";
import { weightDeltaGood } from "@/lib/calc";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { deleteMeasurement } from "./actions";

const RANGES = [
  { days: 30, label: "30g" },
  { days: 90, label: "90g" },
  { days: 365, label: "1 anno" },
] as const;

type Measurement = {
  id: string;
  measured_at: string;
  weight_kg: number;
  body_fat_pct: number | null;
  muscle_mass_kg: number | null;
  water_pct: number | null;
  bmr_kcal: number | null;
  notes: string | null;
};

function fmt(n: number | null, decimals = 1) {
  if (n == null) return "—";
  return n.toLocaleString("it-IT", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export default async function BodyPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const { range: rangeParam } = await searchParams;
  const range =
    RANGES.find((r) => r.days === Number(rangeParam))?.days ?? 90;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - range);

  const [{ data: profile }, { data: inRange }, { data: latestTwo }] = await Promise.all([
    supabase.from("profiles").select("goal").eq("id", user!.id).single(),
    supabase
      .from("body_measurements")
      .select(
        "id, measured_at, weight_kg, body_fat_pct, muscle_mass_kg, water_pct, bmr_kcal, notes",
      )
      .eq("user_id", user!.id)
      .gte("measured_at", cutoff.toISOString())
      .order("measured_at", { ascending: true }),
    supabase
      .from("body_measurements")
      .select(
        "id, measured_at, weight_kg, body_fat_pct, muscle_mass_kg, water_pct, bmr_kcal, notes",
      )
      .eq("user_id", user!.id)
      .order("measured_at", { ascending: false })
      .limit(2),
  ]);

  const measurements = (inRange ?? []) as Measurement[];
  const latest = (latestTwo?.[0] ?? null) as Measurement | null;
  const previous = (latestTwo?.[1] ?? null) as Measurement | null;
  const delta =
    latest && previous ? latest.weight_kg - previous.weight_kg : null;
  const deltaGood = delta == null ? null : weightDeltaGood(delta, profile?.goal);

  const chartData: BodyPoint[] = measurements.map((m) => ({
    date: m.measured_at,
    weight: m.weight_kg,
    fat: m.body_fat_pct,
    muscle: m.muscle_mass_kg,
  }));

  const history = [...measurements].reverse().slice(0, 14);

  return (
    <main className="px-4 py-6">
      <header className="animate-rise flex items-end justify-between">
        <div>
          <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
            Composizione corporea
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold">Corpo</h1>
        </div>
        <Link href="/body/new" className="btn-volt px-4 text-sm">
          + Misura
        </Link>
      </header>

      {!latest ? (
        <section className="glass animate-rise mt-10 flex flex-col items-center px-6 py-12 text-center [animation-delay:100ms]">
          <span className="animate-pulse-glow text-5xl">⚖️</span>
          <h2 className="font-display mt-5 text-lg font-bold">
            Nessuna misurazione
          </h2>
          <p className="mt-2 text-sm text-fog">
            Sali sulla bilancia e registra la prima misurazione: da lì
            partono grafici e trend.
          </p>
          <Link href="/body/new" className="btn-volt mt-7 w-full">
            Registra la prima misura
          </Link>
        </section>
      ) : (
        <>
          {/* Hero: ultimo peso + delta */}
          <section className="glass animate-rise relative mt-5 overflow-hidden p-5 [animation-delay:60ms]">
            <div
              aria-hidden
              className="absolute -top-16 -right-16 h-40 w-40 rounded-full bg-volt/15 blur-3xl"
            />
            <p className="text-sm text-fog">Ultimo peso</p>
            <div className="mt-1 flex items-baseline gap-2">
              <p className="font-display text-5xl font-bold tracking-tight text-snow">
                <CountUp value={latest.weight_kg} />
              </p>
              <span className="text-lg font-semibold text-fog">kg</span>
              {delta != null && Math.abs(delta) >= 0.05 && (
                <span
                  className={`animate-pop ml-auto rounded-full px-2.5 py-1 font-mono text-xs font-bold [animation-delay:700ms] ${
                    deltaGood == null
                      ? "bg-snow/8 text-fog"
                      : deltaGood
                        ? "bg-volt/15 text-volt"
                        : "bg-ember/15 text-ember"
                  }`}
                >
                  {delta > 0 ? "▲" : "▼"} {fmt(Math.abs(delta))} kg
                </span>
              )}
            </div>
            <p className="mt-1 font-mono text-xs text-fog/70">
              {new Date(latest.measured_at).toLocaleDateString("it-IT", {
                weekday: "long",
                day: "numeric",
                month: "long",
                timeZone: "Europe/Rome",
              })}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: "Grasso", value: fmt(latest.body_fat_pct), unit: "%" },
                {
                  label: "Muscolo",
                  value: fmt(latest.muscle_mass_kg),
                  unit: "kg",
                },
                { label: "Acqua", value: fmt(latest.water_pct), unit: "%" },
              ].map((s, i) => (
                <div
                  key={s.label}
                  className="animate-rise rounded-xl bg-snow/4 px-3 py-2.5"
                  style={{ animationDelay: `${250 + i * 80}ms` }}
                >
                  <p className="text-[0.65rem] font-semibold tracking-wide text-fog uppercase">
                    {s.label}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold text-snow">
                    {s.value}
                    <span className="ml-0.5 text-[0.65rem] font-medium text-fog">
                      {s.unit}
                    </span>
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Selettore range */}
          <nav className="animate-rise mt-6 flex gap-2 [animation-delay:120ms]">
            {RANGES.map((r) => (
              <Link
                key={r.days}
                href={`/body?range=${r.days}`}
                replace
                scroll={false}
                className={`min-h-11 flex-1 rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition-all duration-200 ${
                  range === r.days
                    ? "bg-volt text-carbon-950 shadow-[0_6px_24px_-8px_rgb(201_247_58/0.6)]"
                    : "glass text-fog active:scale-95"
                }`}
              >
                {r.label}
              </Link>
            ))}
          </nav>

          {/* Grafici */}
          <div className="mt-4">
            {chartData.length >= 2 ? (
              <BodyCharts data={chartData} />
            ) : (
              <p className="glass animate-rise px-5 py-6 text-center text-sm text-fog [animation-delay:150ms]">
                Registra almeno due misurazioni in questo periodo per vedere
                i grafici di trend.
              </p>
            )}
          </div>

          {/* Storico */}
          {history.length > 0 && (
            <section className="animate-rise mt-8 [animation-delay:200ms]">
              <h2 className="text-sm font-semibold text-fog">Storico</h2>
              <ul className="mt-3 space-y-2 lg:grid lg:grid-cols-2 lg:gap-2 lg:space-y-0">
                {history.map((m, i) => (
                  <li
                    key={m.id}
                    className="glass animate-rise flex items-center gap-3 px-4 py-3"
                    style={{ animationDelay: `${250 + i * 50}ms` }}
                  >
                    <div className="flex-1">
                      <p className="font-mono text-base font-bold text-snow">
                        {fmt(m.weight_kg)}{" "}
                        <span className="text-xs font-medium text-fog">
                          kg
                        </span>
                        {m.body_fat_pct != null && (
                          <span className="ml-3 text-xs font-semibold text-ember/90">
                            {fmt(m.body_fat_pct)}% BF
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-fog">
                        {new Date(m.measured_at).toLocaleDateString("it-IT", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          timeZone: "Europe/Rome",
                        })}
                        {m.notes ? ` · ${m.notes}` : ""}
                      </p>
                    </div>
                    <ConfirmDeleteButton
                      action={deleteMeasurement.bind(null, m.id)}
                      ariaLabel="Elimina misurazione"
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
