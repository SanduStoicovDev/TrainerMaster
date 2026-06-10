import type { Goal } from "@/lib/calc";

/**
 * Performance index 0-100: matematica deterministica, NIENTE AI.
 * Gemini lo spiega soltanto. Componenti senza dati → escluse, pesi
 * rinormalizzati sulle rimanenti.
 */

export type PerfComponentKey =
  | "strength"
  | "cardio"
  | "body"
  | "consistency"
  | "nutrition";

export type PerfComponent = {
  key: PerfComponentKey;
  label: string;
  /** peso nominale (prima della rinormalizzazione) */
  weight: number;
  /** 0-100 */
  score: number;
  detail: string;
};

export type PerformanceIndex = {
  score: number;
  components: PerfComponent[];
};

export type PerfInputs = {
  goal: Goal | null;
  /** per esercizio: best e1RM ultimi 30g vs 30g precedenti (solo dove esistono entrambi) */
  strengthPairs: { name: string; recent: number; previous: number }[];
  cardio: {
    recentKm: number; // corse ultimi 30g
    previousKm: number; // corse 30g precedenti
    recentPaceSec: number | null; // pace medio ponderato sui km
    previousPaceSec: number | null;
    recentSwimM: number;
    previousSwimM: number;
  };
  body: {
    /** pendenza kg/settimana stimata sulle ultime 8 settimane (least squares) */
    weightTrendKgPerWeek: number | null;
    bfTrendPctPerWeek: number | null;
  };
  /** sessioni/settimana medie ultime 4 settimane; null = nessuna attività negli ultimi 90g */
  sessionsPerWeek: number | null;
  /** ultimi 7 giorni: null se nessun target impostato */
  nutrition: { daysLogged: number; daysWithinTarget: number } | null;
};

const clamp = (n: number, min = 0, max = 100) =>
  Math.min(max, Math.max(min, n));

const fmtPct = (n: number) =>
  `${n >= 0 ? "+" : ""}${n.toLocaleString("it-IT", { maximumFractionDigits: 1 })}%`;

/** Nuoto convertito in "km corsa equivalenti" per il volume cardio (1km nuoto ≈ 4km corsa). */
const swimToRunKm = (meters: number) => (meters / 1000) * 4;

function strengthComponent(
  pairs: PerfInputs["strengthPairs"],
): PerfComponent | null {
  const valid = pairs.filter((p) => p.previous > 0 && p.recent > 0);
  if (valid.length === 0) return null;
  // delta % medio: -5% → 0, 0% → 50, +5% → 100
  const avgDeltaPct =
    valid.reduce((s, p) => s + ((p.recent - p.previous) / p.previous) * 100, 0) /
    valid.length;
  return {
    key: "strength",
    label: "Forza",
    weight: 0.25,
    score: clamp(50 + avgDeltaPct * 10),
    detail: `e1RM medio ${fmtPct(avgDeltaPct)} su 30gg (${valid.length} esercizi)`,
  };
}

function cardioComponent(c: PerfInputs["cardio"]): PerfComponent | null {
  const recentVol = c.recentKm + swimToRunKm(c.recentSwimM);
  const previousVol = c.previousKm + swimToRunKm(c.previousSwimM);
  if (recentVol === 0 && previousVol === 0) return null;

  const subscores: number[] = [];
  const details: string[] = [];

  if (previousVol > 0) {
    // rapporto volume: 0.5x → 0, 1x → 50, 1.5x → 100
    const ratio = recentVol / previousVol;
    subscores.push(clamp(50 + (ratio - 1) * 100));
    details.push(`volume ${fmtPct((ratio - 1) * 100)}`);
  } else {
    // prima attività cardio: incoraggiante ma neutro
    subscores.push(70);
    details.push("primo mese di volume");
  }

  if (c.recentPaceSec != null && c.previousPaceSec != null) {
    // pace più basso = meglio: +2.5% miglioramento → 100
    const improvementPct =
      ((c.previousPaceSec - c.recentPaceSec) / c.previousPaceSec) * 100;
    subscores.push(clamp(50 + improvementPct * 20));
    details.push(`pace ${fmtPct(-improvementPct)}`);
  }

  return {
    key: "cardio",
    label: "Cardio",
    weight: 0.25,
    score: clamp(subscores.reduce((a, b) => a + b, 0) / subscores.length),
    detail: details.join(", "),
  };
}

function bodyComponent(
  body: PerfInputs["body"],
  goal: Goal | null,
): PerfComponent | null {
  const w = body.weightTrendKgPerWeek;
  if (w == null) return null;

  let score: number;
  let detail = `peso ${w >= 0 ? "+" : ""}${w.toLocaleString("it-IT", { maximumFractionDigits: 2 })} kg/sett`;

  if (goal === "lose_fat") {
    // -0.5 kg/sett → 100, 0 → 50, +0.5 → 0
    score = clamp(50 - w * 100);
  } else if (goal === "gain_muscle") {
    score = clamp(50 + w * 100);
  } else {
    // maintain/endurance: la stabilità premia (|0| → 100, ±0.5 → 0)
    score = clamp(100 - Math.abs(w) * 200);
  }

  // se c'è il trend di massa grassa, pesa 50/50 (giù = meglio per tutti i goal)
  const bf = body.bfTrendPctPerWeek;
  if (bf != null) {
    const bfScore = clamp(50 - bf * 200); // -0.25 %/sett → 100
    score = (score + bfScore) / 2;
    detail += `, BF ${bf >= 0 ? "+" : ""}${bf.toLocaleString("it-IT", { maximumFractionDigits: 2 })}%/sett`;
  }

  return {
    key: "body",
    label: "Composizione",
    weight: 0.2,
    score: clamp(score),
    detail,
  };
}

function consistencyComponent(
  sessionsPerWeek: number | null,
): PerfComponent | null {
  if (sessionsPerWeek == null) return null;
  // baseline 3 sessioni/settimana → 100
  return {
    key: "consistency",
    label: "Consistenza",
    weight: 0.2,
    score: clamp((sessionsPerWeek / 3) * 100),
    detail: `${sessionsPerWeek.toLocaleString("it-IT", { maximumFractionDigits: 1 })} sessioni/sett (baseline 3)`,
  };
}

function nutritionComponent(
  n: PerfInputs["nutrition"],
): PerfComponent | null {
  if (!n || n.daysLogged === 0) return null;
  return {
    key: "nutrition",
    label: "Nutrizione",
    weight: 0.1,
    score: clamp((n.daysWithinTarget / n.daysLogged) * 100),
    detail: `${n.daysWithinTarget}/${n.daysLogged} giorni entro ±10% kcal`,
  };
}

export function computePerformanceIndex(
  inputs: PerfInputs,
): PerformanceIndex | null {
  const components = [
    strengthComponent(inputs.strengthPairs),
    cardioComponent(inputs.cardio),
    bodyComponent(inputs.body, inputs.goal),
    consistencyComponent(inputs.sessionsPerWeek),
    nutritionComponent(inputs.nutrition),
  ].filter((c): c is PerfComponent => c != null);

  if (components.length === 0) return null;

  const totalWeight = components.reduce((s, c) => s + c.weight, 0);
  const score = Math.round(
    components.reduce((s, c) => s + c.score * (c.weight / totalWeight), 0),
  );

  return { score, components };
}
