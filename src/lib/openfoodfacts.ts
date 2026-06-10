// Client Open Food Facts: fetch + normalizzazione difensiva dei dati
// crowdsourced (campi a volte assenti, a volte stringhe).

export type FoodProduct = {
  barcode: string;
  name: string | null;
  brand: string | null;
  kcal_per_100g: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sugar_g: number | null;
  salt_g: number | null;
  serving_size_g: number | null;
  image_url: string | null;
};

// Varianti normalizzate di un barcode scansionato, in ordine di priorità e
// senza duplicati: lo scanner può restituire GTIN-14 (confezioni multiple),
// UPC-A o zeri iniziali spuri, mentre OFF indicizza spesso solo l'EAN-13.
export function barcodeCandidates(code: string): string[] {
  const variants = [code, code.replace(/^0+/, "")];
  if (code.length === 14) {
    // GTIN-14 → EAN-13: la prima cifra è l'indicatore logistico.
    const ean13 = code.slice(1);
    variants.push(ean13, ean13.replace(/^0+/, ""));
  }
  if (code.length === 12) {
    // UPC-A → EAN-13.
    variants.push(`0${code}`);
  }

  const seen = new Set<string>();
  const candidates: string[] = [];
  for (const v of variants) {
    if (v.length < 8 || v.length > 14 || seen.has(v)) continue;
    seen.add(v);
    candidates.push(v);
  }
  return candidates;
}

const OFF_BASE_URL = "https://world.openfoodfacts.org/api/v2/product";

const OFF_FIELDS = [
  "product_name",
  "product_name_it",
  "brands",
  "nutriments",
  "serving_quantity",
  "serving_size",
  "image_front_small_url",
  "image_url",
].join(",");

// Valore mancante o non numerico → null, MAI 0 (0 è informazione, null è assenza).
function toNum(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function toStr(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  return trimmed === "" ? null : trimmed;
}

function parseName(product: Record<string, unknown>): string | null {
  return toStr(product["product_name_it"]) ?? toStr(product["product_name"]);
}

// `brands` è una lista separata da virgole: si tiene la prima voce.
function parseBrand(v: unknown): string | null {
  const brands = toStr(v);
  if (!brands) return null;
  return toStr(brands.split(",")[0]);
}

function parseKcal(nutriments: Record<string, unknown>): number | null {
  const kcal = toNum(nutriments["energy-kcal_100g"]);
  if (kcal !== null) return kcal;
  // Solo kJ disponibili → conversione, arrotondata a 1 decimale.
  const kj = toNum(nutriments["energy_100g"]);
  if (kj !== null) return Math.round((kj / 4.184) * 10) / 10;
  return null;
}

function parseSalt(nutriments: Record<string, unknown>): number | null {
  const salt = toNum(nutriments["salt_100g"]);
  if (salt !== null) return salt;
  const sodium = toNum(nutriments["sodium_100g"]);
  if (sodium !== null) return sodium * 2.5;
  return null;
}

// Grammi della porzione: prima `serving_quantity` numerico,
// poi parsing della stringa `serving_size` (es. "30 g", "30g").
function parseServingSize(product: Record<string, unknown>): number | null {
  const quantity = toNum(product["serving_quantity"]);
  if (quantity !== null && quantity > 0) return quantity;

  const sizeStr = toStr(product["serving_size"]);
  if (!sizeStr) return null;
  const match = sizeStr.match(/(\d+(?:[.,]\d+)?)\s*g\b/i);
  if (!match) return null;
  const grams = Number(match[1].replace(",", "."));
  return Number.isFinite(grams) && grams > 0 ? grams : null;
}

/**
 * Cerca un prodotto su Open Food Facts.
 * - `null` → prodotto non presente nel database OFF.
 * - throw → OFF irraggiungibile / errore server (il chiamante può usare cache stale).
 */
export async function fetchProductFromOFF(
  barcode: string
): Promise<FoodProduct | null> {
  const url = `${OFF_BASE_URL}/${encodeURIComponent(barcode)}.json?fields=${OFF_FIELDS}`;

  const res = await fetch(url, {
    headers: {
      // Richiesto dalla policy Open Food Facts.
      "User-Agent": "TrainerMaster/1.0 (sandu.stoicov@akamas.io)",
    },
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });

  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts responded with ${res.status}`);

  const body: unknown = await res.json();
  if (typeof body !== "object" || body === null) {
    throw new Error("Open Food Facts returned an unexpected payload");
  }

  const { status, product } = body as { status?: unknown; product?: unknown };
  if (status === 0 || typeof product !== "object" || product === null) {
    return null;
  }

  const p = product as Record<string, unknown>;
  const nutriments =
    typeof p["nutriments"] === "object" && p["nutriments"] !== null
      ? (p["nutriments"] as Record<string, unknown>)
      : {};

  return {
    barcode,
    name: parseName(p),
    brand: parseBrand(p["brands"]),
    kcal_per_100g: parseKcal(nutriments),
    protein_g: toNum(nutriments["proteins_100g"]),
    carbs_g: toNum(nutriments["carbohydrates_100g"]),
    fat_g: toNum(nutriments["fat_100g"]),
    fiber_g: toNum(nutriments["fiber_100g"]),
    sugar_g: toNum(nutriments["sugars_100g"]),
    salt_g: parseSalt(nutriments),
    serving_size_g: parseServingSize(p),
    image_url: toStr(p["image_front_small_url"]) ?? toStr(p["image_url"]),
  };
}
