-- Aplicada en el proyecto pulso-futbol el 14/12/2026 como "training_share_links". Aditiva.
-- Links públicos por arquero (solo hash del token; acceso solo server-side).
create table if not exists public.training_share_links (
  id bigint generated always as identity primary key,
  keeper text not null check (keeper in ('A','B','C','D')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_prefix text,
  created_at timestamptz not null default now(),
  created_by text not null,
  expires_at timestamptz not null default (now() + interval '30 days'),
  revoked_at timestamptz,
  last_viewed_at timestamptz,
  view_count integer not null default 0
);
create index if not exists training_share_links_keeper_idx on public.training_share_links (keeper, created_at desc);
alter table public.training_share_links enable row level security;
comment on table public.training_share_links is 'Links públicos por arquero. Se guarda solo el sha256 del token. RLS sin policies: acceso solo con service key desde el servidor.';
