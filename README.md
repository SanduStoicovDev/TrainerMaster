# TrainerMaster 🏋️🍎

App personale mobile-first che fa da **preparatore atletico + nutrizionista**: composizione corporea, allenamenti (palestra/corsa/nuoto), tracking pasti con scanner barcode e coach AI. Piano di sviluppo completo in [PLAN.md](./PLAN.md).

> ⚠️ TrainerMaster non fornisce consigli medici. Per diete e programmi personalizzati rivolgersi a un professionista.

## Stack

Next.js 16 (App Router, TypeScript, Tailwind) · Supabase (Postgres + Auth + RLS) · Open Food Facts · Gemini API · Vercel

## Setup

### 1. Supabase

1. Crea un progetto su [supabase.com](https://supabase.com) (free tier).
2. SQL Editor → esegui in ordine `supabase/migrations/0001_schema.sql` e `0002_seed_exercises.sql`.
3. Project Settings → API: copia URL e chiavi.

### 2. Variabili d'ambiente

```bash
cp .env.example .env.local
# compila NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
# SUPABASE_SERVICE_ROLE_KEY e (dalla Fase 6) GEMINI_API_KEY
```

### 3. Avvio locale

```bash
npm install
npm run dev   # http://localhost:3000
```

### 4. Deploy su Vercel

1. [vercel.com](https://vercel.com) → Add New Project → importa questo repo GitHub.
2. Environment Variables: le stesse di `.env.local`.
3. Ogni push su `main` deploya automaticamente.

> 📱 Lo scanner barcode richiede HTTPS: dal telefono usa l'URL Vercel, non l'IP di rete locale.

## Verifica RLS (multi-utente)

Registra due account, inserisci dati col primo e verifica dal SQL Editor (`select * from body_measurements`) che ogni utente veda solo le proprie righe dall'app.

## Fasi di sviluppo

1. ✅ Skeleton + Auth + Deploy
2. ⬜ Composizione corporea (bilancia impedenziometrica)
3. ⬜ Performance sportive (palestra, corsa, nuoto)
4. ⬜ Nutrizione + scanner barcode
5. ⬜ PWA + polish mobile
6. ⬜ Coach AI (Gemini)
7. ⬜ Hardening
