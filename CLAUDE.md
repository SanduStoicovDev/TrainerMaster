@AGENTS.md

# TrainerMaster

App fitness + nutrizione personale, mobile-first (PWA). Piano completo in `PLAN.md` — leggere prima di iniziare una nuova fase.

## Stack

- Next.js 16 App Router, TypeScript, Tailwind CSS 4 (`src/` dir, alias `@/*`)
- Supabase: Postgres + Auth + RLS — client in `src/lib/supabase/` (`server.ts`, `client.ts`, `proxy.ts`, `admin.ts`)
- **Next 16: il file è `src/proxy.ts` con `export function proxy`, NON `middleware.ts`** (deprecato). Docs in `node_modules/next/dist/docs/`.
- Open Food Facts per i prodotti alimentari, Gemini (`@google/genai`) per il coach AI

## Convenzioni

- Mutazioni CRUD = server actions in `actions.ts` colocati per feature; route handlers solo per streaming AI, lookup prodotti e auth callback.
- `src/lib/supabase/admin.ts` (service-role, bypassa RLS) importabile SOLO da `api/products/[barcode]` — ha `import "server-only"`.
- Auth check con `supabase.auth.getUser()`, mai `getSession()`.
- Migration: append-only in `supabase/migrations/`, vedi agente `db-migrator` per le regole RLS.
- UI mobile-first: input numerici con `inputMode`, touch target ≥44px, `text-base` sugli input (no zoom iOS), contenuto in `max-w-lg`, `pb-20` sotto la BottomNav. Review con l'agente `mobile-ui-reviewer`.
- Lingua UI: italiano. Codice e nomi: inglese.
- Disclaimer "non è un consiglio medico" obbligatorio in ogni superficie AI/dieta.

## Agenti di progetto

- `db-migrator` — migration SQL e RLS
- `mobile-ui-reviewer` — review usabilità mobile
- `api-integrator` — Open Food Facts e Gemini

## Comandi

- `npm run dev` / `npm run build` / `npm run lint`
- Test scanner da telefono: serve HTTPS → Vercel preview, non LAN IP.

## Setup ambiente

Copiare `.env.example` in `.env.local` e compilare le chiavi (Supabase + Gemini). Le migration si applicano dal SQL editor di Supabase o con `supabase db push`.
