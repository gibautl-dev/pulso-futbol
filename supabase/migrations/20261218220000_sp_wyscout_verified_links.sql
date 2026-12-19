-- Referencias verificadas del índice Wyscout: columnas aditivas de contraste + recursos externos por partido.
-- Migración estrictamente aditiva (SOLO DDL, cero datos en el repositorio).
-- RLS activado sin políticas públicas/anónimas: todo acceso pasa por API server-side autenticada.

alter table public.sp_wyscout_index
  add column if not exists periodo_contrastado text,
  add column if not exists desenlace_contrastado text,
  add column if not exists clave_revision text,
  add column if not exists fecha_local text,
  add column if not exists enlaces_externos jsonb not null default '[]'::jsonb,
  add column if not exists fuentes_verificacion jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'sp_wyscout_index_periodo_contrastado_check'
      and conrelid = 'public.sp_wyscout_index'::regclass
  ) then
    alter table public.sp_wyscout_index
      add constraint sp_wyscout_index_periodo_contrastado_check
      check (periodo_contrastado is null or periodo_contrastado in ('1T', '2T'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'sp_wyscout_index_enlaces_externos_array_check'
      and conrelid = 'public.sp_wyscout_index'::regclass
  ) then
    alter table public.sp_wyscout_index
      add constraint sp_wyscout_index_enlaces_externos_array_check
      check (jsonb_typeof(enlaces_externos) = 'array');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'sp_wyscout_index_fuentes_verificacion_array_check'
      and conrelid = 'public.sp_wyscout_index'::regclass
  ) then
    alter table public.sp_wyscout_index
      add constraint sp_wyscout_index_fuentes_verificacion_array_check
      check (jsonb_typeof(fuentes_verificacion) = 'array');
  end if;
end
$$;

create table if not exists public.sp_wyscout_match_resources (
  id uuid primary key default gen_random_uuid(),
  partido text not null,
  seleccion text,
  tipo text not null default 'resumen',
  label text not null,
  url text not null check (url ~ '^https://'),
  fuente text,
  nota text,
  created_at timestamptz not null default now(),
  constraint sp_wyscout_match_resources_partido_url_key unique (partido, url)
);

create index if not exists idx_sp_wyscout_match_resources_partido
  on public.sp_wyscout_match_resources (partido);

alter table public.sp_wyscout_match_resources enable row level security;

revoke all on table public.sp_wyscout_match_resources from anon, authenticated;
