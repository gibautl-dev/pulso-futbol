-- Datos contrastados complementarios del índice Wyscout: ejecutante de fuente complementaria + metadata verificada por partido.
-- Migración estrictamente aditiva (SOLO DDL, cero datos en el repositorio).
-- RLS activado sin políticas públicas/anónimas: todo acceso pasa por API server-side autenticada.

alter table public.sp_wyscout_index
  add column if not exists ejecutante_complementario text,
  add column if not exists ejecutante_complementario_fuente text;

create table if not exists public.sp_wyscout_match_metadata (
  id uuid primary key default gen_random_uuid(),
  partido text not null,
  seleccion text,
  titulo_oficial text,
  marcador_oficial text,
  marcador_proveedor text,
  nota_discrepancia text,
  fuente_url text check (fuente_url is null or fuente_url ~ '^https://'),
  fuente_label text,
  created_at timestamptz not null default now(),
  constraint sp_wyscout_match_metadata_partido_key unique (partido)
);

alter table public.sp_wyscout_match_metadata enable row level security;

revoke all on table public.sp_wyscout_match_metadata from anon, authenticated;
