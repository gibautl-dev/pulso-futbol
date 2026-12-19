-- Descubrimiento y vinculación de videos públicos para el índice Wyscout (Pelota Parada > Rivales).
-- Migración estrictamente aditiva (SOLO DDL, cero datos en el repositorio).
-- RLS activado sin políticas públicas/anónimas: todo acceso pasa por API server-side autenticada.

create table if not exists public.sp_wyscout_video_discovery_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  trigger_source text not null default 'manual'
    check (trigger_source in ('manual', 'scheduled', 'initial')),
  status text not null default 'running'
    check (status in ('running', 'completed', 'completed_with_errors', 'failed')),
  total_scope integer not null default 59,
  already_verified_count integer not null default 3,
  verificado_count integer not null default 0,
  candidato_count integer not null default 0,
  resumen_count integer not null default 0,
  sin_coincidencia_count integer not null default 0,
  descartado_count integer not null default 0,
  auto_linked_count integer not null default 0,
  new_candidates_count integer not null default 0,
  errors jsonb not null default '[]'::jsonb
    check (jsonb_typeof(errors) = 'array'),
  summary jsonb not null default '{}'::jsonb
    check (jsonb_typeof(summary) = 'object')
);

create index if not exists idx_sp_wyscout_video_discovery_runs_started_at
  on public.sp_wyscout_video_discovery_runs (started_at desc);

alter table public.sp_wyscout_video_discovery_runs enable row level security;

revoke all on table public.sp_wyscout_video_discovery_runs from anon, authenticated;

create table if not exists public.sp_wyscout_video_candidates (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.sp_wyscout_index(id) on delete cascade,
  url text not null check (url ~ '^https://'),
  canonical_url text not null check (canonical_url ~ '^(https://|youtube:[A-Za-z0-9_-]{11})
  source text not null,
  source_channel text,
  title text,
  classification text not null
    check (classification in ('verificado', 'candidato', 'resumen', 'sin_coincidencia', 'descartado')),
  timestamp_seconds integer check (timestamp_seconds is null or timestamp_seconds >= 0),
  evidence text not null,
  confidence text not null default 'low'
    check (confidence in ('high', 'medium', 'low')),
  confirmed_by_user boolean not null default false,
  rejected_by_user boolean not null default false,
  last_checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sp_wyscout_video_candidates_event_canonical_key unique (event_id, canonical_url)
);

create index if not exists idx_sp_wyscout_video_candidates_event_id
  on public.sp_wyscout_video_candidates (event_id);

create index if not exists idx_sp_wyscout_video_candidates_classification
  on public.sp_wyscout_video_candidates (classification);

alter table public.sp_wyscout_video_candidates enable row level security;

revoke all on table public.sp_wyscout_video_candidates from anon, authenticated;

alter table public.sp_wyscout_index
  add column if not exists discovery_status text,
  add column if not exists discovery_last_checked_at timestamptz,
  add column if not exists discovery_note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'sp_wyscout_index_discovery_status_check'
      and conrelid = 'public.sp_wyscout_index'::regclass
  ) then
    alter table public.sp_wyscout_index
      add constraint sp_wyscout_index_discovery_status_check
      check (
        discovery_status is null
        or discovery_status in ('verificado', 'candidato', 'resumen', 'sin_coincidencia')
      );
  end if;
end
$$;
),
  source text not null,
  source_channel text,
  title text,
  classification text not null
    check (classification in ('verificado', 'candidato', 'resumen', 'sin_coincidencia', 'descartado')),
  timestamp_seconds integer check (timestamp_seconds is null or timestamp_seconds >= 0),
  evidence text not null,
  confidence text not null default 'low'
    check (confidence in ('high', 'medium', 'low')),
  confirmed_by_user boolean not null default false,
  rejected_by_user boolean not null default false,
  last_checked_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sp_wyscout_video_candidates_event_canonical_key unique (event_id, canonical_url)
);

create index if not exists idx_sp_wyscout_video_candidates_event_id
  on public.sp_wyscout_video_candidates (event_id);

create index if not exists idx_sp_wyscout_video_candidates_classification
  on public.sp_wyscout_video_candidates (classification);

alter table public.sp_wyscout_video_candidates enable row level security;

revoke all on table public.sp_wyscout_video_candidates from anon, authenticated;

alter table public.sp_wyscout_index
  add column if not exists discovery_status text,
  add column if not exists discovery_last_checked_at timestamptz,
  add column if not exists discovery_note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'sp_wyscout_index_discovery_status_check'
      and conrelid = 'public.sp_wyscout_index'::regclass
  ) then
    alter table public.sp_wyscout_index
      add constraint sp_wyscout_index_discovery_status_check
      check (
        discovery_status is null
        or discovery_status in ('verificado', 'candidato', 'resumen', 'sin_coincidencia')
      );
  end if;
end
$$;
