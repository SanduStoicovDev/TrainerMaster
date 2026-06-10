-- ============================================================
-- USER FOODS (alimenti personali)
-- ============================================================
-- Fallback quando un barcode non è su Open Food Facts e libreria
-- di alimenti ricorrenti dell'utente.
create table public.user_foods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  barcode text, -- null = alimento senza codice
  name text not null,
  brand text,
  kcal_per_100g numeric not null check (kcal_per_100g >= 0),
  protein_g numeric check (protein_g >= 0),
  carbs_g numeric check (carbs_g >= 0),
  fat_g numeric check (fat_g >= 0),
  serving_size_g numeric check (serving_size_g > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Un alimento per barcode per utente (i senza-codice possono ripetersi)
create unique index user_foods_user_barcode_idx
  on public.user_foods (user_id, barcode) where barcode is not null;

-- Lista "alimenti recenti"
create index user_foods_user_updated_idx
  on public.user_foods (user_id, updated_at desc);

alter table public.user_foods enable row level security;

create policy "own rows" on public.user_foods
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
