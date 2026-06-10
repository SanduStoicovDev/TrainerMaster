import "server-only";
import { createClient } from "@supabase/supabase-js";

// Client service-role: BYPASSA la RLS. Da importare SOLO nei route handler
// che devono scrivere su tabelle condivise (es. api/products/[barcode]).
// Mai esporre al browser.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}
