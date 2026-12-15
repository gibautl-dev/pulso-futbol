// Metodología del Departamento de Arqueros/as aplicada a los clips de entrenamiento.
// La app SOLO SUGIERE: bloque, técnica y restricciones se muestran como "sugerido, a confirmar con Martín"
// hasta que el cuerpo técnico carga su valor (tabla training_annotations).
import type { Annotation, Observation } from "./types";

export const A_CONFIRMAR = "sugerido, a confirmar con Martín";

export const BLOQUES = [
  { id: "calentamiento", label: "Calentamiento" },
  { id: "ludico", label: "Lúdico" },
  { id: "analitico", label: "Analítico" },
  { id: "fisico", label: "Físico" },
  { id: "situacional", label: "Situacional" },
  { id: "integrado", label: "Integrado" },
] as const;
export type BloqueId = (typeof BLOQUES)[number]["id"];
export function bloqueLabel(id: string | null | undefined): string {
  return BLOQUES.find((b) => b.id === id)?.label ?? "—";
}

/** Árbol técnico (aspectos técnicos: defensivo, transición, ofensivo). */
/**
 * Técnicas y trabajos asignables. `bloques`: si está, la opción se ofrece solo con esos bloques elegidos;
 * si no está, es una técnica del árbol técnico y se ofrece con cualquier bloque (comportamiento de siempre).
 */
export const TECNICAS: { id: string; label: string; variantes: string[]; bloques?: BloqueId[] }[] = [
  { id: "posicion_corporal", label: "Posición corporal", variantes: ["inicial", "perfil", "achique", "cruz", "cruz pierna estirada", "cuerpo estirado"] },
  { id: "recepcion_toma", label: "Recepción (toma)", variantes: ["baja", "media baja", "media alta", "alta", "con arrojo", "con caída"] },
  { id: "recepcion_control", label: "Recepción (control)", variantes: ["cara interna", "cara externa", "planta", "amortiguación"] },
  { id: "despeje", label: "Despeje", variantes: ["pie", "palmas", "ambos puños", "1 puño", "cabeza", "antebrazos"] },
  { id: "prolongacion", label: "Prolongación", variantes: ["palma", "puño"] },
  { id: "desvio", label: "Desvío", variantes: ["mano opuesta", "mano de lado", "dos manos", "pie", "cabeza"] },
  { id: "arrojo_estirada", label: "Arrojo / estirada", variantes: ["lateral", "frontal", "dorsal", "diagonal frontal", "con impulso"] },
  { id: "rechace", label: "Rechace / intervención", variantes: ["baja", "alta", "con todas las partes del cuerpo"] },
  { id: "caida", label: "Caída", variantes: ["frontal", "lateral", "dorsal", "vertical"] },
  { id: "incorporacion", label: "Incorporación", variantes: ["tras caída lateral", "tras caída frontal", "tras caída dorsal"] },
  { id: "desplazamiento", label: "Desplazamiento / paso de ajuste", variantes: ["frontal", "lateral", "cruzado", "dorsal", "paso de ajuste"] },
  { id: "juego_pies", label: "Juego con los pies (pase)", variantes: ["corto", "medio", "largo", "de primera", "con presión"] },
  { id: "saque", label: "Saque", variantes: ["volea", "de mano bajo", "de mano medio", "de mano alto", "de meta"] },
  // Trabajos del bloque Físico (se suman; no reemplazan ninguna técnica).
  { id: "velocidad_gestual", label: "Velocidad gestual", variantes: [], bloques: ["fisico"] },
  { id: "coordinacion", label: "Coordinación", variantes: [], bloques: ["fisico"] },
];

/** Técnicas del árbol técnico (las de siempre, sin bloque propio). */
export const TECNICAS_GENERALES = TECNICAS.filter((t) => !t.bloques);
/** Trabajos propios de un bloque (hoy: bloque Físico). */
export function trabajosDeBloque(bloque: string | null | undefined) {
  return TECNICAS.filter((t) => !!t.bloques && !!bloque && (t.bloques as string[]).includes(bloque));
}
/** ¿La opción se puede elegir con este bloque? */
export function tecnicaPermitida(id: string | null | undefined, bloque: string | null | undefined): boolean {
  const t = TECNICAS.find((x) => x.id === id);
  return !t || !t.bloques || (!!bloque && (t.bloques as string[]).includes(bloque));
}
export function tecnicaLabel(id: string | null | undefined): string {
  return TECNICAS.find((t) => t.id === id)?.label ?? "Sin técnica";
}

export const RESTRICCIONES = ["Muñecos", "Pantalla", "Estacas", "En parejas", "Remate", "Servicio corto", "Segundo envío", "Desde sentado", "De rodillas"];

export const APRENDIZAJE = [
  { id: "si", label: "Sí" },
  { id: "parcial", label: "Parcial" },
  { id: "no", label: "No" },
  { id: "a_reevaluar", label: "A reevaluar" },
] as const;
export type AprendizajeId = (typeof APRENDIZAJE)[number]["id"];

export interface Sugerencia {
  bloque: BloqueId;
  tecnica: string | null;
  variante: string | null;
  restricciones: string[];
}

function fold(s: string | null | undefined): string {
  return (s ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

/** Sugerencia de la app a partir de la descripción y el ejercicio. Nunca es dato: lo confirma el cuerpo técnico. */
export function sugerir(o: Pick<Observation, "accion" | "tipo_tarea" | "is_simultaneous" | "side">): Sugerencia {
  const a = fold(o.accion);
  const t = fold(o.tipo_tarea);
  let tecnica: string | null = null;
  let variante: string | null = null;
  if (/estirada/.test(a)) [tecnica, variante] = ["arrojo_estirada", "lateral"];
  else if (/recepcion alta/.test(a)) [tecnica, variante] = ["recepcion_toma", "alta"];
  else if (/recepcion con caida/.test(a)) [tecnica, variante] = ["recepcion_toma", "con caída"];
  else if (/recepcion baja|recogida baja/.test(a)) [tecnica, variante] = ["recepcion_toma", "baja"];
  else if (/desde sentado/.test(a)) [tecnica, variante] = ["recepcion_toma", null];
  else if (/hacia atras/.test(a)) [tecnica, variante] = ["caida", "dorsal"];
  else if (/ajuste frontal/.test(a)) [tecnica, variante] = ["caida", "frontal"];
  else if (/apertura de piernas/.test(a)) [tecnica, variante] = ["posicion_corporal", "cruz"];
  else if (/con el pie|pase/.test(a)) [tecnica, variante] = ["juego_pies", "corto"];
  else if (/^caida/.test(a)) [tecnica, variante] = ["caida", "lateral"];
  else if (/intervencion/.test(a)) [tecnica, variante] = ["rechace", /baja/.test(a) ? "baja" : null];
  const r = new Set<string>();
  const hay = a + " " + t;
  if (/muneco/.test(hay)) r.add("Muñecos");
  if (/pantalla/.test(hay)) r.add("Pantalla");
  if (/estaca/.test(hay)) r.add("Estacas");
  if (/pareja/.test(hay) || o.is_simultaneous) r.add("En parejas");
  if (/remate/.test(hay)) r.add("Remate");
  if (/envio corto|reaccion corta/.test(hay)) r.add("Servicio corto");
  if (/segundo envio|encadenad/.test(hay)) r.add("Segundo envío");
  if (/sentado/.test(hay)) r.add("Desde sentado");
  if (/rodillas/.test(hay)) r.add("De rodillas");
  // Los 7 ejercicios relevados son trabajo de gesto técnico aislado: se sugiere el bloque Analítico.
  return { bloque: "analitico", tecnica, variante, restricciones: [...r] };
}

/** Última anotación del cuerpo técnico por observación. */
export function currentAnnotations(rows: Annotation[]): Map<string, Annotation> {
  const map = new Map<string, Annotation>();
  for (const r of rows) {
    const prev = map.get(r.observation_id);
    if (!prev || r.created_at > prev.created_at || (r.created_at === prev.created_at && r.id > prev.id)) map.set(r.observation_id, r);
  }
  return map;
}

export interface Metodologia {
  bloque: string | null;
  tecnica: string | null;
  variante: string | null;
  restricciones: string[];
  /** true = lo cargó el cuerpo técnico; false = sugerencia de la app */
  confirmado: boolean;
  anotacion: Annotation | null;
}

/** Valor vigente: el del cuerpo técnico si existe (campo a campo); si no, la sugerencia. */
export function metodologiaDe(o: Observation, ann: Annotation | undefined | null): Metodologia {
  const s = sugerir(o);
  if (!ann) return { bloque: s.bloque, tecnica: s.tecnica, variante: s.variante, restricciones: s.restricciones, confirmado: false, anotacion: null };
  return {
    bloque: ann.bloque ?? s.bloque,
    tecnica: ann.tecnica ?? s.tecnica,
    variante: ann.tecnica ? ann.tecnica_variante : s.variante,
    restricciones: ann.restricciones?.length ? ann.restricciones : s.restricciones,
    confirmado: !!(ann.bloque || ann.tecnica),
    anotacion: ann,
  };
}

export function esAccionArquero(o: Pick<Observation, "es_accion_arquero">): boolean {
  return o.es_accion_arquero !== false;
}
