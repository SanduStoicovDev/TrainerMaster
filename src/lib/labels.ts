export const MUSCLE_LABELS: Record<string, string> = {
  chest: "Petto",
  back: "Schiena",
  legs: "Gambe",
  shoulders: "Spalle",
  arms: "Braccia",
  core: "Core",
  cardio: "Cardio",
  other: "Altro",
};

export function muscleLabel(group: string | null): string {
  if (!group) return MUSCLE_LABELS.other;
  return MUSCLE_LABELS[group] ?? group;
}

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Colazione",
  lunch: "Pranzo",
  dinner: "Cena",
  snack: "Snack",
};

/** Tipo pasto suggerito in base all'ora locale. */
export function defaultMealType(hour: number): MealType {
  if (hour >= 6 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 18 && hour < 23) return "dinner";
  return "snack";
}

export const SWIM_STYLE_LABELS: Record<string, string> = {
  freestyle: "Stile libero",
  breaststroke: "Rana",
  backstroke: "Dorso",
  butterfly: "Farfalla",
  mixed: "Misti",
};
