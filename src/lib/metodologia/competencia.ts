// Informe "Comportamiento técnico en competencia" (formato del Departamento de Arqueros/as).
// Solo arqueros genéricos de MUESTRA: la calificación de cada acción es ilustrativa, no real.
import { feetVariant } from "@/lib/catalog";
import { events, isRealEvent } from "@/lib/fixture";
import type { ActionKey, EventClip } from "@/lib/types";

export type Eficiencia = "eficiente" | "eficaz" | "deficiente";

export const EFICIENCIA: { id: Eficiencia; label: string; def: string; color: string }[] = [
  { id: "eficiente", label: "Eficiente", def: "Uso adecuado del recurso, logrando el efecto que se desea.", color: "#C8FF3E" },
  { id: "eficaz", label: "Eficaz", def: "Logra el efecto que se desea sin el uso adecuado del recurso.", color: "#9E8CFF" },
  { id: "deficiente", label: "Deficiente", def: "No logra el efecto que se espera.", color: "#FF7A7A" },
];

export const NO_HUBO = "No hubo acciones";

interface TipoDef {
  id: string;
  label: string;
  match: (e: EventClip) => boolean;
}

const is = (...keys: ActionKey[]) => (e: EventClip) => keys.includes(e.action);

/** Tipos de acción del informe. Los que no tienen jugadas en la muestra quedan como "No hubo acciones". */
export const TIPOS: TipoDef[] = [
  { id: "remates", label: "Remates", match: is("atajada_primer_palo", "atajada_mano_cambiada") },
  { id: "duelos", label: "Duelos 1 vs 1", match: is("atajada_mano_a_mano") },
  { id: "balon_dividido", label: "Duelo · balón dividido (salida del arco)", match: is("salida_pies") },
  { id: "centros", label: "Centros aéreos", match: is("salida_aerea") },
  { id: "corners", label: "Córners (ABP defensivo)", match: (e) => e.action.startsWith("corner_contra") },
  { id: "abp", label: "ABP · faltas y defensa del espacio", match: is("tiro_libre_lateral", "tiro_libre_frontal", "marca_zona") },
  { id: "pases_largos", label: "Pases largos", match: (e) => e.action === "distribucion_presion" && feetVariant(e).distancia === "largo" },
  { id: "pases_cortos", label: "Pases cortos / medios con presión", match: (e) => e.action === "distribucion_presion" && feetVariant(e).distancia !== "largo" },
  { id: "penales", label: "Penales", match: is("penal") },
  { id: "despejes", label: "Despejes", match: () => false },
  { id: "recepcion", label: "Recepción orientada", match: () => false },
  { id: "saque_volea", label: "Saque de volea", match: () => false },
  { id: "saque_meta", label: "Saque de meta", match: () => false },
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Calificación ILUSTRATIVA de muestra (determinística por id de jugada). La real la carga el E.A. */
export function sampleEficiencia(e: EventClip): Eficiencia | null {
  if (isRealEvent(e)) return null;
  const r = hash("efic:" + e.id) % 10;
  return r < 6 ? "eficiente" : r < 8 ? "eficaz" : "deficiente";
}

export const COMPETENCIA_KEEPERS = ["gk-1", "gk-12"];

export interface FilaTipo {
  id: string;
  label: string;
  acciones: { ev: EventClip; ef: Eficiencia }[];
  conteo: Record<Eficiencia, number>;
}

export function informeCompetencia(playerId: string, matchId?: string | null): FilaTipo[] {
  const pool = events.filter((e) => e.playerId === playerId && !isRealEvent(e) && (!matchId || e.matchId === matchId));
  return TIPOS.map((t) => {
    const acciones = pool
      .filter(t.match)
      .map((ev) => ({ ev, ef: sampleEficiencia(ev)! }))
      .sort((a, b) => a.ev.matchId.localeCompare(b.ev.matchId) || a.ev.matchClockSeconds - b.ev.matchClockSeconds);
    const conteo = { eficiente: 0, eficaz: 0, deficiente: 0 } as Record<Eficiencia, number>;
    for (const a of acciones) conteo[a.ef]++;
    return { id: t.id, label: t.label, acciones, conteo };
  });
}
