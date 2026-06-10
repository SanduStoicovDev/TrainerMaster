import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    // Tutto tranne asset statici, immagini e superfici PWA: il manifest viene
    // fetchato senza credenziali e sw.js/offline devono restare pubblici,
    // altrimenti il redirect a /login rompe install e service worker
    "/((?!_next/static|_next/image|favicon.ico|manifest\\.webmanifest|sw\\.js|offline|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
