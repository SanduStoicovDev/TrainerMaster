export type Goal = "lose_fat" | "gain_muscle" | "maintain" | "endurance";

/** Data odierna "YYYY-MM-DD" nel fuso Europe/Rome (il server può girare in UTC). */
export function todayInRome(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Rome",
  }).format(new Date());
}

/** 1RM stimato con formula di Epley. Per 1 rep è il peso stesso. */
export function epley1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

/** Pace "5'32"" da secondi (per km o per 100m). */
export function formatPace(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "—";
  const total = Math.round(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}'${String(s).padStart(2, "0")}"`;
}

/** Durata compatta: "1h 02m" oppure "42m 15s". */
export function formatDuration(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return "—";
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = Math.round(totalSec % 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return s > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${m}m`;
}

/**
 * Se una variazione di peso è "buona" rispetto all'obiettivo.
 * null = neutra (variazione trascurabile o obiettivo senza direzione).
 */
export function weightDeltaGood(
  delta: number,
  goal: Goal | null | undefined,
): boolean | null {
  if (Math.abs(delta) < 0.05) return null;
  if (goal === "gain_muscle") return delta > 0;
  if (goal === "lose_fat") return delta < 0;
  return null;
}
