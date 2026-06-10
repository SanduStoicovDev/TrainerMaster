# TrainerMaster — Piano di sviluppo

## Contesto

Progetto greenfield in `/Users/sandu.stoicov/PersonalProjects/TrainerMaster` (directory vuota). Obiettivo: una web app mobile-friendly (PWA installabile sul telefono) che funga da **preparatore atletico + nutrizionista personale**:

- Dashboard dati fisici da bilancia impedenziometrica (peso, massa grassa, massa muscolare, acqua, …) con grafici di trend
- Dashboard performance sportive: palestra, corsa, nuoto, con form comodi da mobile
- Nutrizione: scansione barcode prodotti con la fotocamera → kcal/macro via Open Food Facts → log pasti vs target giornalieri
- AI coach via **Gemini API** (key personale da Google AI Studio): suggerimenti dieta, "performance index", chat coach sui propri dati — con disclaimer "non è un consiglio medico"
- Multi-utente fin da subito, repo su GitHub personale

## Stack (deciso con l'utente)

| Componente | Scelta |
|---|---|
| Framework | Next.js 15 App Router, TypeScript, Tailwind CSS |
| DB + Auth | Supabase (Postgres + Auth + Row Level Security), `@supabase/ssr` |
| Hosting | Vercel (deploy automatico da GitHub) |
| Grafici | Recharts (componenti `'use client'`) |
| Barcode | `@zxing/browser` (camera, formati EAN-13/EAN-8/UPC-A) |
| Dati alimentari | Open Food Facts API (gratuita, senza key) con cache in Postgres |
| AI | `@google/genai` server-side, `GEMINI_API_KEY` solo in env server |
| PWA | manifest + `@serwist/next` (NON next-pwa: rotto con Next 15) |

## Schema Postgres (migration `supabase/migrations/0001_schema.sql`)

Tutte le tabelle utente hanno `user_id uuid references auth.users on delete cascade` + RLS uniforme:
```sql
create policy "own rows" on <t> for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

- **`profiles`** — `id` (= auth.users.id), display_name, sex, birth_date, height_cm, activity_level, goal ('lose_fat'|'gain_muscle'|'maintain'|'endurance'), units. Creato da trigger `handle_new_user()` **security definer** su `auth.users`.
- **`body_measurements`** — measured_at, weight_kg, body_fat_pct, muscle_mass_kg, water_pct, visceral_fat, bone_mass_kg, bmr_kcal, bmi, notes. Index `(user_id, measured_at desc)`.
- **`exercises`** — `user_id` NULL = catalogo globale seed (~40 esercizi in `0002_seed_exercises.sql`); select: `user_id is null or user_id = auth.uid()`.
- **`workouts`** — performed_at, name, duration_min, notes.
- **`workout_sets`** — `user_id` **denormalizzato di proposito** (RLS flat, no policy con join), workout_id, exercise_id, set_number, reps, weight_kg, rpe. Index `(user_id, exercise_id)` per i grafici di progressione.
- **`runs`** — performed_at, distance_km, duration_sec, `avg_pace_sec_per_km` generated column, avg_hr, max_hr, elevation_gain_m.
- **`swims`** — performed_at, distance_m, duration_sec, style, pool_length_m, laps.
- **`food_products`** — cache condivisa, **senza user_id**: `barcode text pk`, name, brand, kcal/protein/carbs/fat/fiber/sugar/salt per 100g, serving_size_g, image_url, fetched_at. Select per `authenticated`; scritture SOLO via service-role dal route handler.
- **`meal_logs`** — eaten_on date, meal_type, barcode FK nullable, custom_name (inserimenti manuali), quantity_g, + **colonne snapshot** kcal/protein_g/carbs_g/fat_g calcolate al momento del log (aggiornamenti cache non riscrivono lo storico). Index `(user_id, eaten_on)`.
- **`nutrition_targets`** — effective_from date, kcal_target, protein_g, carbs_g, fat_g. Vince l'ultima riga con `effective_from <= today` (storico target gratis).
- **`ai_conversations`**, **`ai_messages`** (user_id denormalizzato), **`ai_insights`** — kind ('performance_index'|'diet_suggestion'|'weekly_summary'), score, content jsonb, period_start/end.

## Struttura progetto

```
supabase/migrations/0001_schema.sql, 0002_seed_exercises.sql
public/manifest.json, icons/
src/
  app/
    (auth)/login, (auth)/signup
    auth/callback/route.ts            # PKCE code exchange
    (app)/layout.tsx                  # auth guard + bottom tab nav mobile
      dashboard/  body/  body/new/
      workouts/  workouts/new/  workouts/[id]/
      runs/ runs/new/  swims/ swims/new/
      nutrition/  nutrition/scan/  nutrition/targets/
      coach/  settings/
    api/products/[barcode]/route.ts   # cache → OFF → upsert (service role)
    api/ai/chat/route.ts              # streaming Gemini
    api/ai/insights/route.ts          # perf index / dieta
  middleware.ts                       # @supabase/ssr session refresh
  components/ui/, charts/, BarcodeScanner.tsx, MacroRing.tsx, BottomNav.tsx
  lib/
    supabase/{server,client,middleware,admin}.ts
    openfoodfacts.ts                  # fetch + normalizzazione difensiva
    ai/{gemini,context,performance-index}.ts
    calc.ts                           # pace, e1RM Epley, BMI
  types/db.ts                         # supabase gen types
```

**Mutazioni CRUD = server actions** (`actions.ts` per feature). **Route handlers** solo per: streaming AI, lookup prodotto (chiamato dal componente scanner), auth callback.

## Fasi di sviluppo (ognuna testabile da sola)

1. **Skeleton + Auth + Deploy** — scaffold Next+TS+Tailwind, progetto Supabase, schema completo subito, pagine auth, middleware, trigger profilo. Repo GitHub + Vercel auto-deploy. *Test: signup dal telefono, 2° account non vede i dati del 1° (verifica RLS).*
2. **Dati fisici** — form inserimento (input numerici da mobile), storico, grafici trend 30/90/365gg, tile dashboard.
3. **Performance sportive** — workout builder ("ripeti ultimo allenamento"), form corsa/nuoto con pace auto, grafico 1RM stimato per esercizio. *Test: loggare una sessione in <2 min da telefono.*
4. **Nutrizione + barcode** — route prodotti, scanner, portion picker, log pasti con totali vs target, fallback manuale. *Test: scansione di un prodotto reale end-to-end + barcode sconosciuto con recovery manuale.*
5. **PWA + polish mobile** — manifest, service worker Serwist (solo app-shell, dati network-first), banner istruzioni iOS, stati empty/loading.
6. **AI Coach** — `buildUserContext()`, performance index + gauge in dashboard, suggerimento dieta, chat streaming persistita, disclaimer medico in UI e system prompt. *Test: "com'è andata la settimana?" → risposta che cita numeri reali loggati.*
7. **Hardening (opzionale)** — rate limit AI per-utente, export CSV, error boundaries.

## Dettagli integrazione chiave

**Flusso barcode**: scanner ZXing su camera posteriore → EAN → `GET /api/products/{ean}` → cache hit (<30gg) oppure fetch OFF `api/v2/product/{ean}.json` con `User-Agent: TrainerMaster/1.0 (email)` → normalizza `nutriments` (occhio: a volte solo kJ → ÷4.184; macro mancanti = `null`, non 0) → upsert service-role → card prodotto + grammi + tipo pasto → server action `logMeal()` salva snapshot macro. Non trovato → form manuale prefillato. Input EAN testuale sempre visibile come fallback.

**Contesto Gemini** (`lib/ai/context.ts`): riassunto JSON compatto ~1-2k token, mai righe raw — profilo+target, medie settimanali peso/BF% (8 settimane), top 5 esercizi con e1RM e delta 30gg, ultime 5 corse + volume nuoto, aderenza nutrizionale 7gg. Chat: ultimi ~10 messaggi + contesto, modello flash, streaming via ReadableStream.

**Performance index (0-100)**: matematica deterministica in TS, NON Gemini (Gemini lo *spiega* soltanto). Forza 25% (Δ e1RM 30gg vs 30gg precedenti), Cardio 25% (pace + volume), Composizione corporea 20% (trend *relativo al goal*), Consistenza 20% (sessioni/settimana vs baseline 3), Aderenza nutrizionale 10% (giorni entro ±10% kcal). Componenti senza dati → esclusi e pesi rinormalizzati. Salvato in `ai_insights` con breakdown.

## Pitfall da rispettare

1. RLS abilitata nello stesso blocco che crea ogni tabella; `lib/supabase/admin.ts` importato SOLO in `api/products/[barcode]`; usare `getUser()` non `getSession()`.
2. Middleware ssr deve ritornare la response coi cookie aggiornati, altrimenti logout casuali.
3. `getUserMedia` richiede HTTPS → test scanner da telefono via Vercel preview (LAN IP non funziona).
4. iOS: niente `beforeinstallprompt` → banner "Condividi → Aggiungi a Home"; camera in PWA standalone richiede iOS ≥14.3.
5. `GEMINI_API_KEY` mai `NEXT_PUBLIC_*`; cap giornaliero richieste AI per utente.
6. Recharts è client-only: wrapper `'use client'`, dati serializzati dai server components.

## Agenti Claude di progetto (`.claude/agents/`)

Da creare in Fase 1 per supportare lo sviluppo:
- **`db-migrator`** — scrive/rivede migration SQL Supabase verificando che ogni tabella abbia RLS + policy + indici.
- **`mobile-ui-reviewer`** — rivede le pagine per usabilità mobile (touch target, input numerici, bottom nav); userà anche la skill `frontend-design` per UI di qualità.
- **`api-integrator`** — esperto OFF/Gemini: normalizzazione dati, gestione errori/rate limit.

(Nota: "SuperPowers" non è installato come plugin in questa sessione; le skill disponibili `frontend-design` e `verify` coprono UI e verifica end-to-end.)

## GitHub e deploy

- `git init` + repo privato su GitHub personale via `gh repo create` — **commit e push solo su esplicita autorizzazione dell'utente** ("fai commit e pusha"), come da regole globali.
- Vercel collegato al repo per auto-deploy; env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) configurate su Vercel.
- Setup manuali a carico dell'utente: creazione progetto Supabase (o via CLI con login), API key Gemini su aistudio.google.com, collegamento Vercel↔GitHub.

## Verifica

- Per fase: i test indicati sopra (signup multi-account per RLS, log sessione da mobile, scan prodotto reale, install PWA su iOS/Android, chat coach con dati reali).
- `npm run build` + `npm run lint` verdi a ogni fase.
- Verifica RLS: query col secondo utente dal SQL editor Supabase non deve restituire righe altrui.
- Skill `verify` per la validazione end-to-end locale prima di ogni push.
