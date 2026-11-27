-- Pulso Fútbol — esquema listo para migrar a Supabase Postgres 17
-- Demo Fase 1: arqueros + pelota parada. No ejecutar contra pulso-demo.
-- Convención: RLS por rol (cuerpo técnico, analistas, PF, médica) se suma
-- cuando exista un proyecto Supabase propio. Hoy la app corre con fixture.

create extension if not exists "pgcrypto";

create table public.players (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  shirt_number smallint not null,
  display_name text not null,
  role text not null check (role in ('arquero', 'defensor', 'volante', 'delantero')),
  position_label text not null,
  sample_club text not null default 'Club de muestra',
  squad text not null default 'Plantel mayor',
  availability text not null default 'disponible'
    check (availability in ('disponible', 'duda', 'no_disponible')),
  minutes_last_6 integer not null default 0,
  load_index numeric(4,2) not null default 0,
  load_label text not null default 'moderada',
  distance_km numeric(5,2),
  sprints_per_match numeric(5,1),
  starts_last_6 smallint,
  is_generic boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null,
  sequence smallint not null,
  video_path text not null,
  duration_seconds numeric(8,2) not null,
  notes text,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  match_id uuid not null references public.matches (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete restrict,
  category text not null check (category in ('arqueros', 'pelota_parada')),
  action text not null,
  title text not null,
  detail text,
  period text not null check (period in ('1T', '2T')),
  match_clock text not null,
  match_clock_seconds integer not null,
  video_seek_seconds numeric(8,2) not null,
  clip_duration_seconds numeric(6,2) not null default 5,
  tags text[] not null default '{}',
  pressure boolean not null default false,
  created_at timestamptz not null default now()
);

create index events_category_action_idx on public.events (category, action);
create index events_player_idx on public.events (player_id);
create index events_match_idx on public.events (match_id);
create index events_clock_idx on public.events (match_id, match_clock_seconds);

create table public.player_metrics (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  metric_key text not null,
  label text not null,
  value_label text not null,
  numeric_value numeric,
  unit text,
  window text not null default 'últimos 6 partidos',
  action_filter text,
  sort_order smallint not null default 0,
  unique (player_id, metric_key)
);

create table public.environment_signals (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  title text not null,
  subtitle text not null,
  kind text not null check (kind in ('calendario', 'agenda', 'medios', 'medico', 'club')),
  window text not null default 'últimos 14 días',
  sort_order smallint not null default 0
);

create table public.workload_points (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  match_id uuid not null references public.matches (id) on delete cascade,
  minutes integer not null,
  load_value numeric(5,2) not null,
  unique (player_id, match_id)
);

comment on table public.events is
  'Jugadas etiquetadas (fixture en Fase 1; en producción se alinean a video + feed de eventos).';
comment on column public.events.video_seek_seconds is
  'Segundo exacto dentro del archivo de video para el salto del reproductor.';
comment on column public.events.action is
  'Taxonomía Fase 1: atajada_primer_palo, atajada_mano_cambiada, atajada_mano_a_mano, salida_aerea, distribucion_presion, penal, corner_favor_cerrado, corner_favor_abierto, corner_favor_corto, corner_favor_primer_palo, corner_favor_segundo_palo, corner_contra_cerrado, corner_contra_abierto, corner_contra_corto, corner_contra_primer_palo, corner_contra_segundo_palo, tiro_libre_lateral, tiro_libre_frontal, marca_zona.';
