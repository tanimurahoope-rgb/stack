-- STACK Ver.2.7 learning layer
create table if not exists public.engine_predictions (
  id uuid primary key default gen_random_uuid(),
  engine text not null check (engine in ('allocation','invest','trade','edge','crypto')),
  prediction_date date not null default current_date,
  subject_key text,
  input_snapshot jsonb not null default '{}'::jsonb,
  prediction jsonb not null default '{}'::jsonb,
  model_version text not null default '2.7',
  status text not null default 'predicted',
  created_at timestamptz not null default now()
);
create table if not exists public.engine_outcomes (
  id uuid primary key default gen_random_uuid(),
  prediction_id uuid not null references public.engine_predictions(id) on delete cascade,
  observed_at timestamptz not null default now(),
  outcome jsonb not null default '{}'::jsonb,
  score jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists engine_predictions_engine_date_idx on public.engine_predictions(engine,prediction_date desc);
create index if not exists engine_outcomes_prediction_idx on public.engine_outcomes(prediction_id);
