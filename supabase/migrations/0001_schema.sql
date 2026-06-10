-- TrainerMaster — schema completo
-- Ogni tabella utente: RLS abilitata nello stesso blocco di creazione.

-- ============================================================
-- PROFILES
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  sex text check (sex in ('male', 'female')),
  birth_date date,
  height_cm numeric,
  activity_level text check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  goal text check (goal in ('lose_fat', 'gain_muscle', 'maintain', 'endurance')),
  units text not null default 'metric' check (units in ('metric', 'imperial')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- Profilo creato automaticamente alla registrazione
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- BODY MEASUREMENTS (bilancia impedenziometrica)
-- ============================================================
create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  measured_at timestamptz not null default now(),
  weight_kg numeric not null check (weight_kg > 0),
  body_fat_pct numeric check (body_fat_pct between 0 and 100),
  muscle_mass_kg numeric check (muscle_mass_kg >= 0),
  water_pct numeric check (water_pct between 0 and 100),
  visceral_fat numeric,
  bone_mass_kg numeric,
  bmr_kcal int,
  bmi numeric,
  notes text,
  created_at timestamptz not null default now()
);

create index body_measurements_user_time_idx
  on public.body_measurements (user_id, measured_at desc);

alter table public.body_measurements enable row level security;

create policy "own rows" on public.body_measurements
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- GYM: exercises / workouts / workout_sets
-- ============================================================
-- user_id NULL = catalogo globale (seed); righe proprie per esercizi custom
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  name text not null,
  muscle_group text,
  equipment text,
  created_at timestamptz not null default now()
);

alter table public.exercises enable row level security;

create policy "global or own select" on public.exercises
  for select using (user_id is null or auth.uid() = user_id);
create policy "own insert" on public.exercises
  for insert with check (auth.uid() = user_id);
create policy "own update" on public.exercises
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own delete" on public.exercises
  for delete using (auth.uid() = user_id);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  performed_at timestamptz not null default now(),
  name text,
  duration_min int,
  notes text,
  created_at timestamptz not null default now()
);

create index workouts_user_time_idx on public.workouts (user_id, performed_at desc);

alter table public.workouts enable row level security;

create policy "own rows" on public.workouts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- user_id denormalizzato di proposito: policy RLS flat, niente join
create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workout_id uuid not null references public.workouts (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id),
  set_number int not null,
  reps int not null check (reps > 0),
  weight_kg numeric not null default 0 check (weight_kg >= 0),
  rpe numeric check (rpe between 1 and 10),
  created_at timestamptz not null default now()
);

create index workout_sets_user_exercise_idx on public.workout_sets (user_id, exercise_id);
create index workout_sets_workout_idx on public.workout_sets (workout_id);

alter table public.workout_sets enable row level security;

create policy "own rows" on public.workout_sets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- RUNS
-- ============================================================
create table public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  performed_at timestamptz not null default now(),
  distance_km numeric not null check (distance_km > 0),
  duration_sec int not null check (duration_sec > 0),
  avg_pace_sec_per_km numeric generated always as (duration_sec / distance_km) stored,
  avg_hr int,
  max_hr int,
  elevation_gain_m int,
  notes text,
  created_at timestamptz not null default now()
);

create index runs_user_time_idx on public.runs (user_id, performed_at desc);

alter table public.runs enable row level security;

create policy "own rows" on public.runs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- SWIMS
-- ============================================================
create table public.swims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  performed_at timestamptz not null default now(),
  distance_m int not null check (distance_m > 0),
  duration_sec int not null check (duration_sec > 0),
  style text check (style in ('freestyle', 'breaststroke', 'backstroke', 'butterfly', 'mixed')),
  pool_length_m int,
  laps int,
  notes text,
  created_at timestamptz not null default now()
);

create index swims_user_time_idx on public.swims (user_id, performed_at desc);

alter table public.swims enable row level security;

create policy "own rows" on public.swims
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- NUTRITION: food_products / meal_logs / nutrition_targets
-- ============================================================
-- Cache condivisa Open Food Facts: niente user_id.
-- Lettura per tutti gli autenticati; scritture SOLO via service-role
-- (nessuna policy insert/update → l'anon key non può scrivere).
create table public.food_products (
  barcode text primary key,
  name text,
  brand text,
  kcal_per_100g numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  fiber_g numeric,
  sugar_g numeric,
  salt_g numeric,
  serving_size_g numeric,
  image_url text,
  source text not null default 'openfoodfacts',
  fetched_at timestamptz not null default now()
);

alter table public.food_products enable row level security;

create policy "authenticated read" on public.food_products
  for select to authenticated using (true);

create table public.meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  eaten_on date not null default current_date,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  barcode text references public.food_products (barcode),
  custom_name text,
  quantity_g numeric not null check (quantity_g > 0),
  -- snapshot al momento del log: gli aggiornamenti della cache non riscrivono lo storico
  kcal numeric,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  created_at timestamptz not null default now(),
  check (barcode is not null or custom_name is not null)
);

create index meal_logs_user_day_idx on public.meal_logs (user_id, eaten_on);

alter table public.meal_logs enable row level security;

create policy "own rows" on public.meal_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.nutrition_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  effective_from date not null default current_date,
  kcal_target int not null check (kcal_target > 0),
  protein_g int,
  carbs_g int,
  fat_g int,
  created_at timestamptz not null default now(),
  unique (user_id, effective_from)
);

alter table public.nutrition_targets enable row level security;

create policy "own rows" on public.nutrition_targets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- AI: conversations / messages / insights
-- ============================================================
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text,
  created_at timestamptz not null default now()
);

alter table public.ai_conversations enable row level security;

create policy "own rows" on public.ai_conversations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- user_id denormalizzato: stessa ragione di workout_sets
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'model')),
  content text not null,
  created_at timestamptz not null default now()
);

create index ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at);
create index ai_messages_user_day_idx on public.ai_messages (user_id, created_at);

alter table public.ai_messages enable row level security;

create policy "own rows" on public.ai_messages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table public.ai_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('performance_index', 'diet_suggestion', 'weekly_summary')),
  score numeric,
  content jsonb not null default '{}',
  period_start date,
  period_end date,
  created_at timestamptz not null default now()
);

create index ai_insights_user_kind_idx on public.ai_insights (user_id, kind, created_at desc);

alter table public.ai_insights enable row level security;

create policy "own rows" on public.ai_insights
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
