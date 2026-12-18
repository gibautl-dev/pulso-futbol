-- Índice de referencias observadas en Wyscout (solo metadatos, sin MP4 exportados).
-- Migración estrictamente aditiva (SOLO DDL, cero datos en el repositorio).
-- RLS activado sin políticas públicas/anónimas: todo acceso pasa por API server-side autenticada.

create table if not exists public.sp_wyscout_index (
  id uuid primary key default gen_random_uuid(),
  ref_key text not null unique,
  seleccion_referencia text not null,
  fecha_proveedor text not null,
  partido_marcador text not null,
  rival text not null,
  resultado text not null,
  tiempo_mmss text not null,
  tipo text not null,
  fase text not null check (fase in ('A favor', 'En contra')),
  ejecutante text not null default '',
  fuente text not null default 'wyscout_observado',
  created_at timestamptz not null default now()
);

create index if not exists idx_sp_wyscout_index_seleccion
  on public.sp_wyscout_index (seleccion_referencia, tipo, fase);

create index if not exists idx_sp_wyscout_index_partido
  on public.sp_wyscout_index (partido_marcador);

alter table public.sp_wyscout_index enable row level security;
