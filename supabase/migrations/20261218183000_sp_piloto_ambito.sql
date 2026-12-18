-- Piloto de Pelota Parada: ámbito (selección vs club), marcas de fases (prep_s/resol_s) y tabla de series tácticas.
-- Migración estrictamente aditiva. NO borra ni modifica revisiones ni notas existentes.

alter table public.sp_pilot_matches
  add column if not exists ambito text not null default 'club'
  check (ambito in ('seleccion', 'club'));

alter table public.sp_pilot_events
  add column if not exists prep_s integer check (prep_s is null or prep_s >= 0),
  add column if not exists resol_s integer check (resol_s is null or resol_s >= 0);

update public.sp_pilot_matches
set ambito = 'seleccion', updated_at = now()
where match_key like '%argentina%'
   or match_key like '%paraguay%'
   or match_key like '%brasil%'
   or match_key like '%uruguay%'
   or match_key like '%colombia%'
   or match_key like '%benin%';

create table if not exists public.sp_pilot_series (
  id uuid primary key default gen_random_uuid(),
  series_key text not null unique,
  orden integer not null default 0,
  titulo text not null,
  pregunta text not null default '',
  event_codes text[] not null default '{}',
  ambito text not null default 'mixto' check (ambito in ('seleccion', 'club', 'mixto')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_sp_pilot_series_orden
  on public.sp_pilot_series (orden);

alter table public.sp_pilot_series enable row level security;
