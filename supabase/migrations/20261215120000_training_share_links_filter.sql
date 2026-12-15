-- Aplicada en el proyecto pulso-futbol el 15/12/2026 como "training_share_links_filter". Aditiva.
-- Filtro opcional por link: Todos / bloque / técnica / acción. Los links existentes quedan en 'todos'.
alter table public.training_share_links
  add column if not exists filter_type text not null default 'todos' check (filter_type in ('todos','bloque','tecnica','accion')),
  add column if not exists filter_value text;
alter table public.training_share_links
  add constraint training_share_links_filter_chk check ((filter_type = 'todos' and filter_value is null) or (filter_type <> 'todos' and filter_value is not null and length(filter_value) between 1 and 200));
comment on column public.training_share_links.filter_value is 'Valor efectivo que muestra la vista pública (bloque/técnica: confirmado por el CT o, si no hay, el sugerido; acción: la corregida o, si no, la original).';
