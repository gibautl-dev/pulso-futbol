-- Piloto de Pelota Parada (Pulso Fútbol)
-- Migración aditiva lista para aplicar en Supabase cuando se apruebe el entorno privado.
-- NO aplicar automáticamente a producción.
-- RLS activado sin políticas públicas/anónimas: todo acceso pasa por API server-side autenticada.

create table if not exists public.sp_pilot_matches (
  id uuid primary key default gen_random_uuid(),
  match_key text not null unique,
  nombre text not null,
  equipo_foco text not null,
  rival text not null,
  fuente text not null default 'importacion_local',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sp_pilot_events (
  id uuid primary key default gen_random_uuid(),
  event_code text not null unique,
  match_id uuid not null references public.sp_pilot_matches(id) on delete cascade,
  archivo_origen text not null,
  periodo text not null check (periodo in ('1', '2')),
  equipo_ejecutante text not null,
  fase text not null check (fase in ('ataque', 'defensa')),
  tipo text not null check (tipo in ('Córner', 'Tiro libre', 'Penal', 'Lateral')),
  inicio_s integer not null check (inicio_s >= 0),
  referencia_s integer not null,
  fin_s integer not null,
  titulo text not null,
  clave text not null default '',
  clip_path text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'validada', 'corregir', 'descartar')),
  notas text not null default '',
  revisado_at timestamptz,
  imported_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sp_pilot_events_time_order check (referencia_s > inicio_s and fin_s > referencia_s)
);

create index if not exists idx_sp_pilot_events_match_id
  on public.sp_pilot_events (match_id);

create index if not exists idx_sp_pilot_events_match_periodo_tipo
  on public.sp_pilot_events (match_id, periodo, tipo);

create index if not exists idx_sp_pilot_events_equipo_tipo
  on public.sp_pilot_events (equipo_ejecutante, tipo);

create index if not exists idx_sp_pilot_events_estado
  on public.sp_pilot_events (estado);

alter table public.sp_pilot_matches enable row level security;
alter table public.sp_pilot_events enable row level security;

-- Bucket privado para clips del piloto (acceso solo mediante URLs firmadas desde el servidor).
insert into storage.buckets (id, name, public)
values ('sp-pilot-clips', 'sp-pilot-clips', false)
on conflict (id) do nothing;
