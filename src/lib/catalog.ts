import type { ActionKey, FilterGroup } from "./types";

export const FILTER_GROUPS: FilterGroup[] = [
  {
    id: "arqueros",
    label: "Arqueros",
    subgroups: [
      {
        id: "atajadas",
        label: "Atajadas",
        actions: ["atajada_primer_palo", "atajada_mano_cambiada", "atajada_mano_a_mano"],
      },
      { id: "salidas", label: "Salidas (aéreas / a los pies)", actions: ["salida_aerea", "salida_pies"] },
      { id: "pies", label: "Juego con los pies / bajo presión", actions: ["distribucion_presion"] },
      { id: "penales", label: "Penales", actions: ["penal"] },
      { id: "goles_recibidos", label: "Goles recibidos", actions: ["gol_recibido"] },
    ],
  },
  {
    id: "pelota_parada",
    label: "Pelota parada",
    subgroups: [
      {
        id: "corners_favor",
        label: "Córners a favor",
        actions: [
          "corner_favor_cerrado",
          "corner_favor_abierto",
          "corner_favor_corto",
          "corner_favor_primer_palo",
          "corner_favor_segundo_palo",
          "corner_favor_centro",
        ],
      },
      {
        id: "corners_contra",
        label: "Córners en contra",
        actions: [
          "corner_contra_cerrado",
          "corner_contra_abierto",
          "corner_contra_corto",
          "corner_contra_primer_palo",
          "corner_contra_segundo_palo",
        ],
      },
      {
        id: "tiros_libres",
        label: "Tiros libres",
        actions: ["tiro_libre_lateral", "tiro_libre_frontal"],
      },
      { id: "penales_favor", label: "Penales", actions: ["penal"] },
      { id: "marcas", label: "Marcas / zonas", actions: ["marca_zona"] },
    ],
  },
];

export const ACTION_LABEL: Record<ActionKey, string> = {
  atajada_primer_palo: "Atajadas · primer palo",
  atajada_mano_cambiada: "Atajadas · mano cambiada",
  atajada_mano_a_mano: "Atajadas · mano a mano",
  salida_aerea: "Salidas aéreas",
  salida_pies: "Salida a los pies",
  distribucion_presion: "Distribución / pies",
  penal: "Penales",
  corner_favor_cerrado: "Córner a favor · cerrado",
  corner_favor_abierto: "Córner a favor · abierto",
  corner_favor_corto: "Córner a favor · corto",
  corner_favor_primer_palo: "Córner a favor · primer palo",
  corner_favor_segundo_palo: "Córner a favor · segundo palo",
  corner_favor_centro: "Córner a favor · centro al área",
  corner_contra_cerrado: "Córner en contra · cerrado",
  corner_contra_abierto: "Córner en contra · abierto",
  corner_contra_corto: "Córner en contra · corto",
  corner_contra_primer_palo: "Córner en contra · primer palo",
  corner_contra_segundo_palo: "Córner en contra · segundo palo",
  tiro_libre_lateral: "Tiro libre lateral",
  tiro_libre_frontal: "Tiro libre frontal",
  marca_zona: "Marcas / zonas",
  gol_recibido: "Gol recibido",
};

export const ACTION_SHORT: Record<ActionKey, string> = {
  atajada_primer_palo: "Atajadas",
  atajada_mano_cambiada: "Atajadas",
  atajada_mano_a_mano: "Atajadas",
  salida_aerea: "Salidas",
  salida_pies: "Salidas",
  distribucion_presion: "Distribuciones",
  penal: "Penales",
  corner_favor_cerrado: "Córner a favor",
  corner_favor_abierto: "Córner a favor",
  corner_favor_corto: "Córner a favor",
  corner_favor_primer_palo: "Córner a favor",
  corner_favor_segundo_palo: "Córner a favor",
  corner_favor_centro: "Córner a favor",
  corner_contra_cerrado: "Córner en contra",
  corner_contra_abierto: "Córner en contra",
  corner_contra_corto: "Córner en contra",
  corner_contra_primer_palo: "Córner en contra",
  corner_contra_segundo_palo: "Córner en contra",
  tiro_libre_lateral: "Tiro libre",
  tiro_libre_frontal: "Tiro libre",
  marca_zona: "Zona",
  gol_recibido: "Gol recibido",
};

export function actionsForGroup(groupId: "arqueros" | "pelota_parada"): ActionKey[] {
  const group = FILTER_GROUPS.find((g) => g.id === groupId);
  return group ? group.subgroups.flatMap((s) => s.actions) : [];
}
