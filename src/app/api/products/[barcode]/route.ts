import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  barcodeCandidates,
  fetchProductFromOFF,
  type FoodProduct,
} from "@/lib/openfoodfacts";

const BARCODE_REGEX = /^\d{8,14}$/;
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 giorni

type FoodProductRow = {
  barcode: string;
  name: string | null;
  brand: string | null;
  kcal_per_100g: unknown;
  protein_g: unknown;
  carbs_g: unknown;
  fat_g: unknown;
  fiber_g: unknown;
  sugar_g: unknown;
  salt_g: unknown;
  serving_size_g: unknown;
  image_url: string | null;
  source: string;
  fetched_at: string;
};

// numeric Postgres → number JS (null preservato).
function toNumber(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function rowToProduct(row: FoodProductRow): FoodProduct {
  return {
    barcode: row.barcode,
    name: row.name,
    brand: row.brand,
    kcal_per_100g: toNumber(row.kcal_per_100g),
    protein_g: toNumber(row.protein_g),
    carbs_g: toNumber(row.carbs_g),
    fat_g: toNumber(row.fat_g),
    fiber_g: toNumber(row.fiber_g),
    sugar_g: toNumber(row.sugar_g),
    salt_g: toNumber(row.salt_g),
    serving_size_g: toNumber(row.serving_size_g),
    image_url: row.image_url,
  };
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ barcode: string }> }
) {
  const { barcode } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!BARCODE_REGEX.test(barcode)) {
    return NextResponse.json({ error: "invalid barcode" }, { status: 400 });
  }

  // Varianti normalizzate (GTIN-14 → EAN-13, UPC-A → EAN-13, zeri spuri).
  const candidates = barcodeCandidates(barcode);

  // Lettura cache col client utente (RLS: select per gli authenticated),
  // una sola query su tutte le candidate; vince la prima in ordine di priorità.
  const { data: cachedRows } = await supabase
    .from("food_products")
    .select("*")
    .in("barcode", candidates)
    .returns<FoodProductRow[]>();

  const cached =
    candidates
      .map((c) => cachedRows?.find((row) => row.barcode === c))
      .find((row) => row !== undefined) ?? null;

  if (
    cached &&
    Date.now() - new Date(cached.fetched_at).getTime() < CACHE_TTL_MS
  ) {
    return NextResponse.json({ found: true, product: rowToProduct(cached) });
  }

  // Cache miss o stale → Open Food Facts: candidate in sequenza (max 4),
  // ci si ferma alla prima trovata; il barcode restituito è quello che ha matchato.
  let product: FoodProduct | null = null;
  try {
    for (const candidate of candidates) {
      product = await fetchProductFromOFF(candidate);
      if (product) break;
    }
  } catch {
    // OFF irraggiungibile: meglio la cache stale che niente.
    if (cached) {
      return NextResponse.json({
        found: true,
        product: rowToProduct(cached),
        stale: true,
      });
    }
    return NextResponse.json({ error: "upstream" }, { status: 502 });
  }

  if (!product) {
    return NextResponse.json({ found: false }, { status: 404 });
  }

  // Scrittura cache SOLO col client service-role (nessuna policy insert/update).
  const admin = createAdminClient();
  const { error: upsertError } = await admin.from("food_products").upsert({
    ...product,
    source: "openfoodfacts",
    fetched_at: new Date().toISOString(),
  });
  if (upsertError) {
    // Cache best-effort: il prodotto viene comunque restituito.
    console.error("food_products upsert failed:", upsertError.message);
  }

  return NextResponse.json({ found: true, product });
}
