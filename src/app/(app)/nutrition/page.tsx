import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ConfirmDeleteButton } from "@/components/ui/ConfirmDeleteButton";
import { MacroBar, MacroRing } from "@/components/MacroRing";
import { todayInRome } from "@/lib/calc";
import { MEAL_LABELS, MEAL_TYPES, type MealType } from "@/lib/labels";
import { deleteMealLog } from "./actions";

type MealLog = {
  id: string;
  meal_type: MealType;
  custom_name: string | null;
  quantity_g: number;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  food_products: { name: string | null; brand: string | null } | null;
};

const MEAL_ICONS: Record<MealType, string> = {
  breakfast: "☕",
  lunch: "🍝",
  dinner: "🍽️",
  snack: "🥜",
};

// Aritmetica in UTC puro: indipendente dal timezone del server
function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function fmtDay(date: string, today: string): string {
  if (date === today) return "Oggi";
  if (date === shiftDate(today, -1)) return "Ieri";
  // mezzogiorno UTC = stesso giorno civile a Roma
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("it-IT", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Europe/Rome",
  });
}

export default async function NutritionPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date: dateParam } = await searchParams;
  const today = todayInRome();
  const date =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : today;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: logsRaw }, { data: target }] = await Promise.all([
    supabase
      .from("meal_logs")
      .select(
        "id, meal_type, custom_name, quantity_g, kcal, protein_g, carbs_g, fat_g, food_products(name, brand)",
      )
      .eq("user_id", user!.id)
      .eq("eaten_on", date)
      .order("created_at", { ascending: true }),
    supabase
      .from("nutrition_targets")
      .select("kcal_target, protein_g, carbs_g, fat_g")
      .eq("user_id", user!.id)
      .lte("effective_from", date)
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const logs = (logsRaw ?? []) as unknown as MealLog[];

  const totals = logs.reduce(
    (acc, l) => ({
      kcal: acc.kcal + (l.kcal != null ? Number(l.kcal) : 0),
      protein: acc.protein + (l.protein_g != null ? Number(l.protein_g) : 0),
      carbs: acc.carbs + (l.carbs_g != null ? Number(l.carbs_g) : 0),
      fat: acc.fat + (l.fat_g != null ? Number(l.fat_g) : 0),
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  );

  const byMeal = MEAL_TYPES.map((type) => ({
    type,
    items: logs.filter((l) => l.meal_type === type),
  })).filter((g) => g.items.length > 0);

  return (
    <main className="px-4 py-6">
      <header className="animate-rise flex items-end justify-between">
        <div>
          <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
            Nutrizione
          </p>
          <h1 className="font-display mt-1 text-2xl font-bold">Diario</h1>
        </div>
        <Link
          href="/nutrition/targets"
          className="glass flex h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold text-fog active:scale-95"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4.5 w-4.5">
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="12" r="5" />
            <circle cx="12" cy="12" r="1.2" fill="currentColor" />
          </svg>
          Target
        </Link>
      </header>

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
      <div>
      {/* Navigazione giorno */}
      <nav className="animate-rise mt-5 flex items-center justify-between [animation-delay:60ms]">
        <Link
          href={`/nutrition?date=${shiftDate(date, -1)}`}
          aria-label="Giorno precedente"
          className="glass flex h-11 w-11 items-center justify-center rounded-xl text-fog active:scale-95"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <p className="font-display text-base font-bold capitalize">
          {fmtDay(date, today)}
        </p>
        {date < today ? (
          <Link
            href={`/nutrition?date=${shiftDate(date, 1)}`}
            aria-label="Giorno successivo"
            className="glass flex h-11 w-11 items-center justify-center rounded-xl text-fog active:scale-95"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        ) : (
          <span className="h-11 w-11" />
        )}
      </nav>

      {/* Anello kcal + barre macro */}
      <section className="glass animate-rise relative mt-4 overflow-hidden p-5 [animation-delay:100ms]">
        <div
          aria-hidden
          className="absolute -top-16 -right-16 h-40 w-40 rounded-full bg-volt/12 blur-3xl"
        />
        <div className="flex items-center gap-5">
          <MacroRing value={totals.kcal} target={target?.kcal_target ?? null} />
          <div className="min-w-0 flex-1 space-y-3">
            <MacroBar
              label="Proteine"
              value={totals.protein}
              target={target?.protein_g ?? null}
              color="#4fd8c4"
            />
            <MacroBar
              label="Carboidrati"
              value={totals.carbs}
              target={target?.carbs_g ?? null}
              color="#c9f73a"
            />
            <MacroBar
              label="Grassi"
              value={totals.fat}
              target={target?.fat_g ?? null}
              color="#fb7185"
            />
          </div>
        </div>
        {!target && (
          <p className="mt-4 text-xs text-fog">
            Nessun target impostato.{" "}
            <Link href="/nutrition/targets" className="font-bold text-volt">
              Imposta i tuoi obiettivi →
            </Link>
          </p>
        )}
      </section>

      {/* CTA */}
      <div className="animate-rise mt-4 grid grid-cols-[1fr_auto] gap-3 [animation-delay:140ms]">
        <Link href={`/nutrition/scan?date=${date}`} className="btn-volt">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5">
            <path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2" />
            <path d="M7 9v6m3.5-6v6M14 9v6m3-6v6" />
          </svg>
          Scansiona
        </Link>
        <Link
          href={`/nutrition/scan?manual=1&date=${date}`}
          className="btn-ghost px-5"
        >
          A mano
        </Link>
      </div>
      </div>

      <div className="lg:mt-5">
      {/* Pasti del giorno */}
      {byMeal.length === 0 ? (
        <section className="glass animate-rise mt-6 px-6 py-10 text-center [animation-delay:180ms]">
          <span className="animate-pulse-glow text-4xl">🍽️</span>
          <p className="mt-4 text-sm text-fog">
            Nessun pasto registrato{" "}
            {date === today ? "oggi" : "in questo giorno"}. Scansiona un
            barcode o aggiungi a mano.
          </p>
        </section>
      ) : (
        <div className="mt-6 space-y-4">
          {byMeal.map((group, gi) => {
            const mealKcal = group.items.reduce(
              (sum, l) => sum + (l.kcal != null ? Number(l.kcal) : 0),
              0,
            );
            return (
              <section
                key={group.type}
                className="animate-rise"
                style={{ animationDelay: `${180 + gi * 60}ms` }}
              >
                <header className="flex items-baseline justify-between px-1">
                  <h2 className="text-sm font-bold text-snow">
                    {MEAL_ICONS[group.type]}{" "}
                    <span className="ml-1">{MEAL_LABELS[group.type]}</span>
                  </h2>
                  <p className="font-mono text-xs text-fog">
                    {Math.round(mealKcal)} kcal
                  </p>
                </header>
                <ul className="mt-2 space-y-2">
                  {group.items.map((item) => {
                    const name =
                      item.custom_name ??
                      item.food_products?.name ??
                      "Alimento";
                    return (
                      <li
                        key={item.id}
                        className="glass flex items-center gap-3 px-4 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-snow">
                            {name}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-fog">
                            {Number(item.quantity_g).toLocaleString("it-IT", {
                              maximumFractionDigits: 0,
                            })}
                            g
                            {item.kcal != null &&
                              ` · ${Math.round(Number(item.kcal))} kcal`}
                            {item.protein_g != null &&
                              ` · P ${Math.round(Number(item.protein_g))}g`}
                          </p>
                        </div>
                        <ConfirmDeleteButton
                          action={deleteMealLog.bind(null, item.id)}
                          ariaLabel={`Elimina ${name}`}
                        />
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      </div>
      </div>

      <p className="animate-rise mt-10 text-center text-xs text-fog/60 [animation-delay:300ms]">
        I dati nutrizionali provengono da Open Food Facts e possono essere
        imprecisi. TrainerMaster non fornisce consigli medici o dietetici
        personalizzati: per una dieta su misura rivolgiti a un professionista.
      </p>
    </main>
  );
}
