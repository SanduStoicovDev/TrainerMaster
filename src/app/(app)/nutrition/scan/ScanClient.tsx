"use client";

/* eslint-disable @next/next/no-img-element */

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { createClient } from "@/lib/supabase/client";
import type { FoodProduct } from "@/lib/openfoodfacts";
import {
  MEAL_LABELS,
  MEAL_TYPES,
  defaultMealType,
  type MealType,
} from "@/lib/labels";
import { logManualMeal, logProductMeal } from "../actions";

type Mode = "scan" | "product" | "manual";

/** Alimento della libreria personale (user_foods), valori per 100g. */
export type MyFood = {
  barcode: string | null;
  name: string;
  brand: string | null;
  kcal_per_100g: number;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  serving_size_g: number | null;
};

function myFoodToProduct(food: MyFood, barcode: string): FoodProduct {
  return {
    barcode,
    name: food.name,
    brand: food.brand,
    kcal_per_100g: Number(food.kcal_per_100g),
    protein_g: food.protein_g != null ? Number(food.protein_g) : null,
    carbs_g: food.carbs_g != null ? Number(food.carbs_g) : null,
    fat_g: food.fat_g != null ? Number(food.fat_g) : null,
    fiber_g: null,
    sugar_g: null,
    salt_g: null,
    serving_size_g:
      food.serving_size_g != null ? Number(food.serving_size_g) : null,
    image_url: null,
  };
}

function parseNum(v: string): number {
  const n = Number.parseFloat(v.trim().replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

function fmt(n: number | null, decimals = 1): string {
  if (n == null) return "—";
  return n.toLocaleString("it-IT", { maximumFractionDigits: decimals });
}

export function ScanClient({
  initialManual,
  eatenOn,
  isToday,
  myFoods,
}: {
  initialManual: boolean;
  eatenOn: string;
  isToday: boolean;
  myFoods: MyFood[];
}) {
  const [mode, setMode] = useState<Mode>(initialManual ? "manual" : "scan");
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<FoodProduct | null>(null);
  const [fromMyFoods, setFromMyFoods] = useState(false);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ean, setEan] = useState("");
  const lookupRef = useRef(false);
  // Cooldown sui codici falliti: il barcode resta inquadrato, senza questo
  // si entrerebbe in un loop scansione → errore → ri-scansione immediata
  const failedRef = useRef<{ code: string; ts: number } | null>(null);

  async function lookup(code: string) {
    if (lookupRef.current) return; // una lookup alla volta
    lookupRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(code)}`);
      if (res.status === 404) {
        // Non è su OFF: prova la libreria personale prima del form manuale
        const supabase = createClient();
        const { data: mine } = await supabase
          .from("user_foods")
          .select(
            "barcode, name, brand, kcal_per_100g, protein_g, carbs_g, fat_g, serving_size_g",
          )
          .eq("barcode", code)
          .limit(1)
          .maybeSingle();
        if (mine) {
          setProduct(myFoodToProduct(mine as MyFood, code));
          setFromMyFoods(true);
          setMode("product");
        } else {
          setNotFoundCode(code);
          setMode("manual");
        }
        return;
      }
      if (!res.ok) {
        failedRef.current = { code, ts: Date.now() };
        setError(
          res.status === 502
            ? "Open Food Facts non risponde. Riprova tra poco o inserisci a mano."
            : "Errore nella ricerca del prodotto. Riprova.",
        );
        return;
      }
      const data = (await res.json()) as { product: FoodProduct };
      setProduct(data.product);
      setFromMyFoods(false);
      setMode("product");
    } catch {
      failedRef.current = { code, ts: Date.now() };
      setError("Connessione assente. Riprova o inserisci a mano.");
    } finally {
      setLoading(false);
      lookupRef.current = false;
    }
  }

  function handleDetected(code: string) {
    if (lookupRef.current) return;
    const failed = failedRef.current;
    if (failed && failed.code === code && Date.now() - failed.ts < 5000) {
      return; // stesso codice appena fallito: aspetta il cooldown
    }
    lookup(code);
  }

  return (
    <main className="px-4 py-6">
      <header className="animate-rise flex items-center gap-3">
        <Link
          href="/nutrition"
          aria-label="Torna al diario"
          className="glass flex h-11 w-11 items-center justify-center rounded-xl text-fog active:scale-95"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <div>
          <p className="font-mono text-[0.65rem] tracking-[0.2em] text-fog uppercase">
            Aggiungi alimento
          </p>
          <h1 className="font-display text-xl font-bold">
            {mode === "manual" ? "Inserimento manuale" : "Scansiona"}
          </h1>
        </div>
        {!isToday && (
          <span className="ml-auto rounded-full border border-volt/30 bg-volt/10 px-2.5 py-1 font-mono text-[0.65rem] font-bold text-volt">
            {new Date(`${eatenOn}T12:00:00Z`).toLocaleDateString("it-IT", {
              day: "numeric",
              month: "short",
              timeZone: "Europe/Rome",
            })}
          </span>
        )}
      </header>

      {mode === "scan" && (
        <section className="animate-rise mt-5 space-y-4 [animation-delay:60ms]">
          {/* Camera sempre attiva: stop/restart a ogni lookup è lento su iOS */}
          <BarcodeScanner active onDetected={handleDetected} />

          {loading && (
            <p className="animate-pop flex items-center justify-center gap-2 text-sm font-semibold text-volt">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-volt/30 border-t-volt" />
              Cerco il prodotto…
            </p>
          )}

          {error && (
            <p className="animate-pop rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember">
              {error}
            </p>
          )}

          {/* Fallback EAN manuale, sempre visibile */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const code = ean.trim();
              if (/^\d{8,14}$/.test(code)) lookup(code);
              else setError("Il codice deve avere 8-14 cifre.");
            }}
            className="glass flex items-center gap-2 p-3"
          >
            <input
              type="text"
              inputMode="numeric"
              value={ean}
              onChange={(e) => {
                setEan(e.target.value);
                setError(null);
              }}
              placeholder="Oppure digita il codice EAN…"
              enterKeyHint="search"
              aria-label="Codice a barre EAN"
              className="field flex-1 font-mono"
            />
            <button
              type="submit"
              disabled={loading}
              className="btn-ghost shrink-0 text-volt"
            >
              Cerca
            </button>
          </form>

          <button
            type="button"
            onClick={() => setMode("manual")}
            className="btn-ghost w-full"
          >
            Inserisci a mano senza barcode
          </button>
        </section>
      )}

      {mode === "product" && product && (
        <ProductForm
          product={product}
          eatenOn={eatenOn}
          fromMyFoods={fromMyFoods}
          onBack={() => {
            setProduct(null);
            setFromMyFoods(false);
            setMode("scan");
          }}
        />
      )}

      {mode === "manual" && (
        <ManualForm
          notFoundCode={notFoundCode}
          eatenOn={eatenOn}
          myFoods={myFoods}
          onBack={() => {
            setNotFoundCode(null);
            setMode("scan");
          }}
        />
      )}
    </main>
  );
}

function MealTypeSelector({
  value,
  onChange,
}: {
  value: MealType;
  onChange: (v: MealType) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {MEAL_TYPES.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          className={`min-h-11 rounded-xl px-1 text-xs font-semibold transition-all ${
            value === t
              ? "bg-volt text-carbon-950 shadow-[0_6px_24px_-8px_rgb(201_247_58/0.6)]"
              : "glass text-fog active:scale-95"
          }`}
        >
          {MEAL_LABELS[t]}
        </button>
      ))}
    </div>
  );
}

function QuantityPicker({
  value,
  onChange,
  servingSize,
}: {
  value: string;
  onChange: (v: string) => void;
  servingSize: number | null;
}) {
  const chips = [50, 100, 150, 200];
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Quantità in grammi"
          className="field font-display w-28 !text-2xl font-bold"
        />
        <span className="text-base font-semibold text-fog">g</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {servingSize != null && servingSize > 0 && (
          <button
            type="button"
            onClick={() =>
              onChange(
                servingSize.toLocaleString("it-IT", { useGrouping: false }),
              )
            }
            className="glass min-h-11 rounded-xl px-3 text-xs font-bold text-volt active:scale-95"
          >
            Porzione ({fmt(servingSize, 0)}g)
          </button>
        )}
        {chips.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => onChange(String(c))}
            className="glass min-h-11 rounded-xl px-3 text-xs font-semibold text-fog active:scale-95"
          >
            {c}g
          </button>
        ))}
      </div>
    </div>
  );
}

function ProductForm({
  product,
  eatenOn,
  fromMyFoods,
  onBack,
}: {
  product: FoodProduct;
  eatenOn: string;
  fromMyFoods: boolean;
  onBack: () => void;
}) {
  const [quantity, setQuantity] = useState(
    product.serving_size_g != null && product.serving_size_g > 0
      ? product.serving_size_g.toLocaleString("it-IT", { useGrouping: false })
      : "100",
  );
  const [mealType, setMealType] = useState<MealType>(() =>
    defaultMealType(new Date().getHours()),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const q = parseNum(quantity);
  const factor = Number.isFinite(q) && q > 0 ? q / 100 : null;
  const scaled = (per100: number | null) =>
    per100 != null && factor != null
      ? Math.round(per100 * factor * 10) / 10
      : null;

  function save() {
    if (!Number.isFinite(q) || q <= 0) {
      setError("Inserisci una quantità valida.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await logProductMeal({
        barcode: product.barcode,
        quantityG: q,
        mealType,
        eatenOn,
        // se la cache non ha il prodotto (upsert best-effort fallito),
        // l'action lo salva comunque come voce manuale con questi valori
        fallback: {
          name: product.name ?? `Prodotto ${product.barcode}`,
          kcalPer100: product.kcal_per_100g,
          proteinPer100: product.protein_g,
          carbsPer100: product.carbs_g,
          fatPer100: product.fat_g,
        },
      });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <section className="animate-rise mt-5 space-y-4">
      {/* Card prodotto */}
      <div className="glass animate-pop relative overflow-hidden p-4">
        <div
          aria-hidden
          className="absolute -top-12 -right-12 h-32 w-32 rounded-full bg-volt/12 blur-3xl"
        />
        <div className="flex items-center gap-3">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt=""
              className="h-16 w-16 shrink-0 rounded-xl bg-snow/5 object-contain"
            />
          ) : (
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-snow/5 text-2xl">
              🍽️
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-bold text-snow">
              {product.name ?? "Prodotto senza nome"}
            </h2>
            {product.brand && (
              <p className="truncate text-xs text-fog">{product.brand}</p>
            )}
            <p className="mt-1 font-mono text-[0.65rem] text-fog/60">
              {product.barcode}
              {fromMyFoods && (
                <span className="ml-2 rounded-full bg-ice/12 px-2 py-0.5 font-sans font-bold text-ice">
                  dai tuoi alimenti
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          {[
            { label: "kcal", value: fmt(product.kcal_per_100g, 0) },
            { label: "Prot", value: fmt(product.protein_g) },
            { label: "Carb", value: fmt(product.carbs_g) },
            { label: "Grassi", value: fmt(product.fat_g) },
          ].map((s) => (
            <div key={s.label} className="rounded-xl bg-snow/4 px-2 py-2">
              <p className="font-mono text-sm font-bold text-snow">
                {s.value}
              </p>
              <p className="text-[0.6rem] font-semibold tracking-wide text-fog uppercase">
                {s.label}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-right text-[0.6rem] text-fog/60">
          valori per 100 g
        </p>
      </div>

      <div className="animate-rise [animation-delay:80ms]">
        <p className="text-sm font-semibold text-fog">Quanto ne hai mangiato?</p>
        <div className="mt-2">
          <QuantityPicker
            value={quantity}
            onChange={setQuantity}
            servingSize={product.serving_size_g}
          />
        </div>
      </div>

      <div className="animate-rise [animation-delay:120ms]">
        <p className="text-sm font-semibold text-fog">Pasto</p>
        <div className="mt-2">
          <MealTypeSelector value={mealType} onChange={setMealType} />
        </div>
      </div>

      {/* Totali della porzione */}
      <div className="glass animate-rise flex items-center justify-between px-4 py-3 [animation-delay:160ms]">
        <p className="text-xs font-semibold tracking-wide text-fog uppercase">
          Questa porzione
        </p>
        <p className="font-mono text-sm font-bold text-volt">
          {scaled(product.kcal_per_100g) != null
            ? `${fmt(scaled(product.kcal_per_100g), 0)} kcal`
            : "kcal n/d"}
          {scaled(product.protein_g) != null && (
            <span className="ml-2 text-fog">
              P {fmt(scaled(product.protein_g), 0)}g
            </span>
          )}
        </p>
      </div>

      {error && (
        <p className="animate-pop rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={save}
        disabled={pending}
        className="btn-volt w-full"
      >
        {pending ? "Salvataggio…" : "Aggiungi al diario"}
      </button>
      <button type="button" onClick={onBack} className="btn-ghost w-full">
        ↩︎ Scansiona un altro prodotto
      </button>
    </section>
  );
}

function ManualForm({
  notFoundCode,
  eatenOn,
  myFoods,
  onBack,
}: {
  notFoundCode: string | null;
  eatenOn: string;
  myFoods: MyFood[];
  onBack: () => void;
}) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("100");
  const [kcal, setKcal] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");

  function prefill(food: MyFood) {
    const n = (v: number | null) =>
      v != null
        ? Number(v).toLocaleString("it-IT", { useGrouping: false })
        : "";
    setName(food.name);
    setKcal(n(food.kcal_per_100g));
    setProtein(n(food.protein_g));
    setCarbs(n(food.carbs_g));
    setFat(n(food.fat_g));
  }
  const [mealType, setMealType] = useState<MealType>(() =>
    defaultMealType(new Date().getHours()),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const q = parseNum(quantity);
  const k = parseNum(kcal);
  const previewKcal =
    Number.isFinite(q) && q > 0 && Number.isFinite(k) && k >= 0
      ? Math.round((k * q) / 100)
      : null;

  function save() {
    if (!name.trim()) {
      setError("Inserisci il nome dell'alimento.");
      return;
    }
    if (!Number.isFinite(q) || q <= 0) {
      setError("Inserisci una quantità valida (g).");
      return;
    }
    if (!Number.isFinite(k) || k < 0) {
      setError("Inserisci le kcal per 100 g (dall'etichetta).");
      return;
    }
    const opt = (v: string) => {
      if (v.trim() === "") return null;
      const n = parseNum(v);
      return Number.isFinite(n) && n >= 0 ? n : NaN;
    };
    const p = opt(protein);
    const c = opt(carbs);
    const f = opt(fat);
    if (Number.isNaN(p) || Number.isNaN(c) || Number.isNaN(f)) {
      setError("Controlla i valori dei macro: numeri non validi.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await logManualMeal({
        name,
        quantityG: q,
        mealType,
        kcalPer100: k,
        proteinPer100: p,
        carbsPer100: c,
        fatPer100: f,
        eatenOn,
        barcode: notFoundCode,
      });
      if (result?.error) setError(result.error);
    });
  }

  return (
    <section className="animate-rise mt-5 space-y-4">
      {notFoundCode && (
        <p className="animate-pop rounded-xl bg-volt/10 px-4 py-3 text-sm font-medium text-volt">
          Il codice{" "}
          <span className="font-mono font-bold">{notFoundCode}</span> non è su
          Open Food Facts. Inserisci i valori dall&apos;etichetta: verranno
          ricordati per la prossima scansione.
        </p>
      )}

      {/* Libreria personale: riuso rapido */}
      {myFoods.length > 0 && (
        <div>
          <p className="text-xs font-medium text-fog">I tuoi alimenti</p>
          <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1">
            {myFoods.map((food) => (
              <button
                key={`${food.name}-${food.barcode ?? ""}`}
                type="button"
                onClick={() => prefill(food)}
                className="glass inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold whitespace-nowrap text-snow active:scale-95"
              >
                {food.name}
                <span className="font-mono text-fog">
                  {Math.round(Number(food.kcal_per_100g))} kcal
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="m-name" className="text-xs font-medium text-fog">
          Nome alimento <span className="text-volt">*</span>
        </label>
        <input
          id="m-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="es. Pasta al pomodoro"
          className="field mt-1"
        />
      </div>

      <div>
        <p className="text-xs font-medium text-fog">
          Quantità <span className="text-volt">*</span>
        </p>
        <div className="mt-1">
          <QuantityPicker
            value={quantity}
            onChange={setQuantity}
            servingSize={null}
          />
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-fog">
          Valori per 100 g{" "}
          <span className="text-fog/60">(dall&apos;etichetta)</span>
        </p>
        <div className="mt-1 grid grid-cols-4 gap-2">
          {(
            [
              { id: "m-kcal", label: "kcal *", value: kcal, set: setKcal },
              { id: "m-prot", label: "Prot g", value: protein, set: setProtein },
              { id: "m-carb", label: "Carb g", value: carbs, set: setCarbs },
              { id: "m-fat", label: "Grassi g", value: fat, set: setFat },
            ] as const
          ).map((f) => (
            <div key={f.id}>
              <input
                id={f.id}
                type="text"
                inputMode="decimal"
                value={f.value}
                onChange={(e) => f.set(e.target.value)}
                placeholder="—"
                aria-label={f.label}
                className="field text-center font-mono !px-2"
              />
              <p className="mt-1 text-center text-[0.6rem] font-semibold text-fog uppercase">
                {f.label}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold text-fog">Pasto</p>
        <div className="mt-2">
          <MealTypeSelector value={mealType} onChange={setMealType} />
        </div>
      </div>

      {previewKcal != null && (
        <div className="glass flex items-center justify-between px-4 py-3">
          <p className="text-xs font-semibold tracking-wide text-fog uppercase">
            Questa porzione
          </p>
          <p className="font-mono text-sm font-bold text-volt">
            {previewKcal.toLocaleString("it-IT")} kcal
          </p>
        </div>
      )}

      {error && (
        <p className="animate-pop rounded-xl bg-ember/10 px-4 py-3 text-sm font-medium text-ember">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={save}
        disabled={pending}
        className="btn-volt w-full"
      >
        {pending ? "Salvataggio…" : "Aggiungi al diario"}
      </button>
      <button type="button" onClick={onBack} className="btn-ghost w-full">
        ↩︎ Torna allo scanner
      </button>
    </section>
  );
}
