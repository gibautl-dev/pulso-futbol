-- Módulo Pelota parada (16/12/2026). Aditiva: solo tablas nuevas con prefijo sp_. No toca training_*.
-- RLS activado sin policies: acceso solo server-side con service key (detrás del basic auth de la demo).

-- Entidades seguidas: jugadores propios, jugadores de otras selecciones, rivales únicos y constantes.
create table if not exists public.sp_tracked_entities (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('jugador_propio','jugador_rival','rival_unico','rival_constante')),
  name text not null check (length(name) between 2 and 80),
  team text,            -- club del jugador (opcional) o nombre corto del equipo
  nation text,          -- selección a la que pertenece (jugadores) o país (rivales)
  competition text,     -- ej. 'Eliminatorias CONMEBOL'
  window_months integer not null default 6 check (window_months between 1 and 36),
  active boolean not null default true,
  notes text,
  created_by text not null default 'CT',
  created_at timestamptz not null default now(),
  unique (kind, name)
);
create index if not exists sp_tracked_entities_kind_idx on public.sp_tracked_entities (kind, active);

-- Ligas y equipos elegidos para el repositorio de ideas (manual o sugerencia de la IA, a validar por el CT).
create table if not exists public.sp_watch_teams (
  id bigint generated always as identity primary key,
  league text not null,
  team text not null,
  origin text not null default 'manual' check (origin in ('manual','sugerencia_ia')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (league, team)
);

-- Ideas guardadas: video público de YouTube (solo id + embed oficial; nunca se descarga) clasificado por el CT.
create table if not exists public.sp_ideas (
  id bigint generated always as identity primary key,
  youtube_id text not null check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null,
  channel text,
  published_at timestamptz,
  tipo text not null check (tipo in ('lateral','penal','tiro_libre','abp')),
  subtipo text,          -- ABP: córner cerrado/abierto/corto, saque de arco, etc.
  fase text not null check (fase in ('ataque','defensa')),
  equipo text,
  liga text,
  jugador text,
  notas text,
  start_s integer not null default 0 check (start_s between 0 and 36000),
  entity_id bigint references public.sp_tracked_entities (id) on delete set null,
  created_by text not null default 'CT',
  created_at timestamptz not null default now()
);
create index if not exists sp_ideas_created_idx on public.sp_ideas (created_at desc);
create index if not exists sp_ideas_entity_idx on public.sp_ideas (entity_id);

-- Caché de búsquedas de YouTube (cuida la cuota diaria de la API). Solo metadatos públicos.
create table if not exists public.sp_video_cache (
  query_key text primary key,
  results jsonb not null,
  fetched_at timestamptz not null default now()
);

alter table public.sp_tracked_entities enable row level security;
alter table public.sp_watch_teams enable row level security;
alter table public.sp_ideas enable row level security;
alter table public.sp_video_cache enable row level security;

comment on table public.sp_tracked_entities is 'Pelota parada: jugadores y rivales seguidos. Solo nombres, sin métricas. RLS sin policies.';
comment on table public.sp_ideas is 'Pelota parada: ideas guardadas (video público de YouTube por id, embed oficial). RLS sin policies.';

-- Precarga: hechos públicos, solo nombres.
insert into public.sp_tracked_entities (kind, name, nation, competition, window_months, created_by) values
  ('rival_constante','Bolivia','Bolivia','Eliminatorias CONMEBOL',24,'precarga'),
  ('rival_constante','Brasil','Brasil','Eliminatorias CONMEBOL',24,'precarga'),
  ('rival_constante','Chile','Chile','Eliminatorias CONMEBOL',24,'precarga'),
  ('rival_constante','Colombia','Colombia','Eliminatorias CONMEBOL',24,'precarga'),
  ('rival_constante','Ecuador','Ecuador','Eliminatorias CONMEBOL',24,'precarga'),
  ('rival_constante','Paraguay','Paraguay','Eliminatorias CONMEBOL',24,'precarga'),
  ('rival_constante','Perú','Perú','Eliminatorias CONMEBOL',24,'precarga'),
  ('rival_constante','Uruguay','Uruguay','Eliminatorias CONMEBOL',24,'precarga'),
  ('rival_constante','Venezuela','Venezuela','Eliminatorias CONMEBOL',24,'precarga'),
  ('jugador_propio','Nico Paz','Argentina',null,6,'precarga'),
  ('jugador_propio','Lionel Messi','Argentina',null,6,'precarga'),
  ('jugador_propio','Julián Álvarez','Argentina',null,6,'precarga'),
  ('jugador_propio','Lautaro Martínez','Argentina',null,6,'precarga'),
  ('jugador_propio','Enzo Fernández','Argentina',null,6,'precarga'),
  ('jugador_propio','Alexis Mac Allister','Argentina',null,6,'precarga'),
  ('jugador_propio','Cristian Romero','Argentina',null,6,'precarga'),
  ('jugador_propio','Lisandro Martínez','Argentina',null,6,'precarga'),
  ('jugador_rival','Raphinha','Brasil',null,6,'precarga'),
  ('jugador_rival','Federico Valverde','Uruguay',null,6,'precarga'),
  ('jugador_rival','James Rodríguez','Colombia',null,6,'precarga')
on conflict (kind, name) do nothing;
