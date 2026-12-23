// Familias de acción para el filtro rápido de la ficha del arquero (/perfil).
// Solo agrupan clips existentes; no agregan métricas ni calificaciones.
import { ARG_SET_PIECE_ID } from "@/data/real-arg-benin";
import type { ActionKey, EventClip } from "./types";

export type FamiliaId = "atajadas" | "aereas" | "pies" | "abp_def" | "abp_of";

export const FAMILIAS: { id: FamiliaId; label: string }[] = [
  { id: "atajadas", label: "Atajadas y duelos" },
  { id: "aereas", label: "Salidas aéreas / centros" },
  { id: "pies", label: "Juego con los pies" },
  { id: "abp_def", label: "Pelota parada defensiva" },
  { id: "abp_of", label: "Pelota parada ofensiva" },
];

export function familiaDe(e: EventClip): FamiliaId {
  const a: ActionKey = e.action;
  if (a.startsWith("corner_favor")) return "abp_of";
  if (a.startsWith("corner_contra") || a === "marca_zona") return "abp_def";
  if (a === "tiro_libre_lateral" || a === "tiro_libre_frontal" || a === "penal") {
    // La entidad de equipo ABP Argentina ejecuta pelota parada ofensiva; en arqueros es defensiva.
    return e.playerId === ARG_SET_PIECE_ID ? "abp_of" : "abp_def";
  }
  if (a === "salida_aerea") return "aereas";
  if (a === "distribucion_presion" || a === "salida_pies") return "pies";
  return "atajadas"; // remates, duelos 1 vs 1 y goles recibidos
}
