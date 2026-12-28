import type { ActionKey, EventClip, FilterGroup } from "./types";

// Glosario del Departamento de Arqueros/as (metodología Martín Tocalli).
// Solo cambian los textos y el agrupamiento visible: las claves internas (ActionKey) quedan igual.

export const FILTER_GROUPS: FilterGroup[] = [
  {
    id: "arqueros",
    label: "Arqueros",
    subgroups: [
      { id: "remates", label: "Remates", actions: ["atajada_primer_palo", "atajada_mano_cambiada"] },
      { id: "duelos", label: "Duelos y salidas del arco", actions: ["atajada_mano_a_mano", "salida_pies"] },
      { id: "centros", label: "Centros", actions: ["salida_aerea"] },
      { id: "pies", label: "Juego con los pies", actions: ["distribucion_presion"] },
      { id: "penales", label: "Penal", actions: ["penal"] },
      { id: "goles_recibidos", label: "Goles recibidos", actions: ["gol_recibido"] },
    ],
  },
  {
    id: "pelota_parada",
    label: "Pelota parada",
    subgroups: [
      {
        id: "corners_favor",
        label: "Córners ofensivos",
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
        label: "Córners defensivos",
        actions: [
          "corner_contra_cerrado",
          "corner_contra_abierto",
          "corner_contra_corto",
          "corner_contra_primer_palo",
          "corner_contra_segundo_palo",
        ],
      },
      { id: "tiros_libres", label: "Tiros libres", actions: ["tiro_libre_lateral", "tiro_libre_frontal"] },
      { id: "penales_favor", label: "Penal", actions: ["penal"] },
      { id: "marcas", label: "Defensa del espacio / marca", actions: ["marca_zona"] },
    ],
  },
];

export const ACTION_LABEL: Record<ActionKey, string> = {
  atajada_primer_palo: "Remate · primer palo",
  atajada_mano_cambiada: "Desvío · mano opuesta",
  atajada_mano_a_mano: "Duelo (1 vs 1)",
  salida_aerea: "Centros · aéreos",
  salida_pies: "Salida del arco · a los pies",
  distribucion_presion: "Juego con los pies",
  penal: "Penal",
  corner_favor_cerrado: "Córner ofensivo · cerrado",
  corner_favor_abierto: "Córner ofensivo · abierto",
  corner_favor_corto: "Córner ofensivo · corto",
  corner_favor_primer_palo: "Córner ofensivo · primer palo",
  corner_favor_segundo_palo: "Córner ofensivo · segundo palo",
  corner_favor_centro: "Córner ofensivo · centro al área",
  corner_contra_cerrado: "Córner defensivo · cerrado",
  corner_contra_abierto: "Córner defensivo · abierto",
  corner_contra_corto: "Córner defensivo · corto",
  corner_contra_primer_palo: "Córner defensivo · primer palo",
  corner_contra_segundo_palo: "Córner defensivo · segundo palo",
  tiro_libre_lateral: "Tiro libre lateral",
  tiro_libre_frontal: "Tiro libre frontal",
  marca_zona: "Defensa del espacio / marca",
  gol_recibido: "Gol recibido",
};

export const ACTION_SHORT: Record<ActionKey, string> = {
  atajada_primer_palo: "Remates",
  atajada_mano_cambiada: "Desvíos",
  atajada_mano_a_mano: "Duelos",
  salida_aerea: "Centros",
  salida_pies: "Salidas del arco",
  distribucion_presion: "Juego con los pies",
  penal: "Penal",
  corner_favor_cerrado: "Córner ofensivo",
  corner_favor_abierto: "Córner ofensivo",
  corner_favor_corto: "Córner ofensivo",
  corner_favor_primer_palo: "Córner ofensivo",
  corner_favor_segundo_palo: "Córner ofensivo",
  corner_favor_centro: "Córner ofensivo",
  corner_contra_cerrado: "Córner defensivo",
  corner_contra_abierto: "Córner defensivo",
  corner_contra_corto: "Córner defensivo",
  corner_contra_primer_palo: "Córner defensivo",
  corner_contra_segundo_palo: "Córner defensivo",
  tiro_libre_lateral: "Tiro libre lateral",
  tiro_libre_frontal: "Tiro libre frontal",
  marca_zona: "Defensa del espacio",
  gol_recibido: "Gol recibido",
};

export function actionsForGroup(groupId: "arqueros" | "pelota_parada"): ActionKey[] {
  const group = FILTER_GROUPS.find((g) => g.id === groupId);
  return group ? group.subgroups.flatMap((s) => s.actions) : [];
}

function foldTag(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

/** Juego con los pies: distancia del pase (corto / medio / largo) y presión (con / sin), leídos de las etiquetas. */
export function feetVariant(ev: Pick<EventClip, "tags" | "pressure" | "title">): { distancia: "corto" | "medio" | "largo" | null; presion: boolean } {
  const hay = foldTag([...ev.tags, ev.title].join(" "));
  const distancia = /pase largo|larga|largo/.test(hay) ? "largo" : /pase medio|media|medio/.test(hay) ? "medio" : /pase corto|corta|corto/.test(hay) ? "corto" : null;
  const presion = ev.pressure || /bajo presion|presion/.test(hay);
  return { distancia, presion };
}

/** Etiqueta completa de una jugada con el glosario (agrega la variante del juego con los pies). */
export function actionLabelFor(ev: Pick<EventClip, "action" | "tags" | "pressure" | "title">): string {
  if (ev.action !== "distribucion_presion") return ACTION_LABEL[ev.action];
  const v = feetVariant(ev);
  return ["Juego con los pies", v.distancia ? "pase " + v.distancia : null, v.presion ? "con presión" : "sin presión"].filter(Boolean).join(" · ");
}

/**
 * Texto visible de un título o nombre guardado con el rótulo viejo "ABP" como paraguas.
 * Metodología del E.A.: se distingue Córner, Tiro libre, Penal y ABP (solo lo que no es ninguna de esas).
 * No modifica los datos: solo la presentación.
 */
export function displaySetPieceText(text: string): string {
  return text
    .replace(/^ABP defensivo · córner /i, "Córner defensivo · ")
    .replace(/^ABP ofensivo · córner /i, "Córner ofensivo · ")
    .replace(/^ABP · falta lateral$/i, "Tiro libre lateral")
    .replace(/^ABP · falta centrada \(frontal\)$/i, "Tiro libre frontal")
    .replace(/^ABP · penal/i, "Penal")
    .replace(/ · ABP ofensivo$/i, " · pelota parada ofensiva")
    .replace(/ · ABP defensivo$/i, " · pelota parada defensiva")
    .replace(/ABP ofensivo/gi, "pelota parada ofensiva")
    .replace(/ABP defensivo/gi, "pelota parada defensiva");
}
