-- Aplicada en el proyecto pulso-futbol el 14/12/2026 como "metodologia_tocalli".
-- Cambios aditivos y reversibles: no modifica validaciones ni sugerencias originales.

alter table public.training_observations
  add column if not exists es_accion_arquero boolean not null default true,
  add column if not exists motivo_exclusion text;

comment on column public.training_observations.es_accion_arquero is
  'false = no es una acción técnica del arquero (p. ej. el servicio): queda como dato de la tarea, fuera de cola, videoteca y conteos. Reversible poniendo true.';

update public.training_observations
   set es_accion_arquero = false,
       motivo_exclusion = 'Servicio: dato de la tarea, no acción técnica del arquero'
 where accion in ('Servicio hacia la izquierda', 'Servicio hacia la derecha');

create table if not exists public.training_annotations (
  id bigint generated always as identity primary key,
  observation_id text not null references public.training_observations(id),
  bloque text check (bloque in ('calentamiento','ludico','analitico','fisico','situacional','integrado')),
  tecnica text,
  tecnica_variante text,
  restricciones text[] not null default '{}',
  hubo_aprendizaje text check (hubo_aprendizaje in ('si','parcial','no','a_reevaluar')),
  error_detectado text,
  correccion text,
  planificacion text,
  annotated_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists training_annotations_obs_idx on public.training_annotations (observation_id, created_at desc);
alter table public.training_annotations enable row level security;

-- Para revertir la exclusión de los servicios:
--   update public.training_observations set es_accion_arquero = true, motivo_exclusion = null where motivo_exclusion like 'Servicio:%';
