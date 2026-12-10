// Datos de muestra · Prototipo ilustrativo. Nombres genéricos. No son estadísticas reales.
import type { ActionKey, EventClip } from "@/lib/types";

export const SAMPLE_LABEL = "Datos de muestra · Prototipo ilustrativo";

export type DropZone = "primer_palo" | "area_chica" | "punto_penal" | "segundo_palo" | "borde_area" | "corto";

export const DROP_ZONES: { id: DropZone; label: string; x: number; y: number }[] = [
  { id: "primer_palo", label: "Primer palo", x: 132, y: 46 },
  { id: "area_chica", label: "Área chica", x: 170, y: 40 },
  { id: "segundo_palo", label: "Segundo palo", x: 208, y: 46 },
  { id: "punto_penal", label: "Punto penal", x: 170, y: 86 },
  { id: "borde_area", label: "Borde del área", x: 170, y: 128 },
  { id: "corto", label: "Jugada corta", x: 292, y: 22 },
];

const SET_PIECE_ACTIONS: ActionKey[] = [
  "corner_favor_cerrado",
  "corner_favor_abierto",
  "corner_favor_corto",
  "corner_favor_primer_palo",
  "corner_favor_segundo_palo",
  "corner_contra_cerrado",
  "corner_contra_abierto",
  "corner_contra_corto",
  "corner_contra_primer_palo",
  "corner_contra_segundo_palo",
  "tiro_libre_lateral",
  "tiro_libre_frontal",
  "marca_zona",
];

export function dropZoneForAction(action: ActionKey): DropZone | null {
  if (!SET_PIECE_ACTIONS.includes(action)) return null;
  if (action.endsWith("primer_palo")) return "primer_palo";
  if (action.endsWith("segundo_palo")) return "segundo_palo";
  if (action.endsWith("cerrado")) return "area_chica";
  if (action.endsWith("abierto")) return "punto_penal";
  if (action.endsWith("corto")) return "corto";
  if (action === "tiro_libre_lateral") return "segundo_palo";
  if (action === "tiro_libre_frontal") return "borde_area";
  if (action === "marca_zona") return "area_chica";
  return null;
}

export function actionsForDropZone(zone: DropZone): ActionKey[] {
  return SET_PIECE_ACTIONS.filter((action) => dropZoneForAction(action) === zone);
}

export function dropZoneCounts(list: EventClip[]): Partial<Record<DropZone, number>> {
  const counts: Partial<Record<DropZone, number>> = {};
  for (const ev of list) {
    const zone = dropZoneForAction(ev.action);
    if (!zone) continue;
    counts[zone] = (counts[zone] ?? 0) + 1;
  }
  return counts;
}

// Arco dividido 3x2 (columnas izq/centro/der desde la vista del arquero, filas alta/baja)
export type GoalCell = "alta_izq" | "alta_centro" | "alta_der" | "baja_izq" | "baja_centro" | "baja_der";
export const GOAL_CELLS: { id: GoalCell; label: string; col: 0 | 1 | 2; row: 0 | 1 }[] = [
  { id: "alta_izq", label: "Alta izquierda", col: 0, row: 0 },
  { id: "alta_centro", label: "Alta centro", col: 1, row: 0 },
  { id: "alta_der", label: "Alta derecha", col: 2, row: 0 },
  { id: "baja_izq", label: "Baja izquierda", col: 0, row: 1 },
  { id: "baja_centro", label: "Baja centro", col: 1, row: 1 },
  { id: "baja_der", label: "Baja derecha", col: 2, row: 1 },
];

// Zonas ilustrativas tomadas del detalle ya escrito en los 3 penales de muestra. No son zonas reales.
export const SAMPLE_PENALTY_CELLS: Record<string, GoalCell> = {
  "e-2-06": "baja_der",
  "e-5-01": "baja_izq",
  "e-6-05": "baja_centro",
};

export function goalCellForSampleEvent(event: EventClip): GoalCell | null {
  if (event.source === "real") return null;
  return SAMPLE_PENALTY_CELLS[event.id] ?? null;
}

export function samplePenaltyCounts(list: EventClip[]): Partial<Record<GoalCell, number>> {
  const counts: Partial<Record<GoalCell, number>> = {};
  for (const ev of list) {
    const cell = goalCellForSampleEvent(ev);
    if (!cell) continue;
    counts[cell] = (counts[cell] ?? 0) + 1;
  }
  return counts;
}

// Penales REALES etiquetados a mano por Pulso Fútbol desde el video: id de clip -> celda del arco (vista del arquero).
// Vacío a propósito: el penal de Messi vs Benín (ab-07, repetición ab-08) NO se etiqueta porque, en las
// tomas disponibles, la altura es alta pero el lado (izquierda vs centro) no queda inequívoco. No adivinar.
export const REAL_PENALTY_CELLS: Record<string, GoalCell> = {};

export function realPenaltyCounts(list: EventClip[]): Partial<Record<GoalCell, number>> {
  const counts: Partial<Record<GoalCell, number>> = {};
  for (const ev of list) {
    const cell = REAL_PENALTY_CELLS[ev.id];
    if (!cell) continue;
    counts[cell] = (counts[cell] ?? 0) + 1;
  }
  return counts;
}

// Tiros libres directos: zonas de destino en el arco. La barrera se dibuja a la izquierda (col 0).
export type FkCell = "alta_barrera" | "alta_centro" | "alta_arquero" | "baja_barrera" | "baja_centro" | "baja_arquero";
export const FK_CELLS: { id: FkCell; label: string; short: string; col: 0 | 1 | 2; row: 0 | 1 }[] = [
  { id: "alta_barrera", label: "Sobre la barrera", short: "sobre la barrera", col: 0, row: 0 },
  { id: "alta_centro", label: "Alta al centro", short: "alta centro", col: 1, row: 0 },
  { id: "alta_arquero", label: "Ángulo del lado del arquero", short: "ángulo arquero", col: 2, row: 0 },
  { id: "baja_barrera", label: "Palo de la barrera (bajo)", short: "palo barrera", col: 0, row: 1 },
  { id: "baja_centro", label: "Baja al centro", short: "baja centro", col: 1, row: 1 },
  { id: "baja_arquero", label: "Palo del arquero (bajo)", short: "palo arquero", col: 2, row: 1 },
];

// ILUSTRATIVO, NO REAL: zonas asignadas a los tiros libres frontales de muestra a partir de su detalle escrito.
// Los tiros libres laterales de muestra son centros, no remates al arco, y no llevan zona.
// Los tiros libres reales de Messi (25:50 y 94:09) NO se etiquetan: la toma abierta no muestra el destino con certeza.
export const SAMPLE_FREEKICK_CELLS: Record<string, FkCell> = {
  "e-3-03": "alta_barrera", // "remate raspando el muro"
  "e-3-08": "alta_arquero", // "remate desviado"
};

export function fkCellForSampleEvent(event: EventClip): FkCell | null {
  if (event.source === "real") return null;
  return SAMPLE_FREEKICK_CELLS[event.id] ?? null;
}

export function sampleFreeKickCounts(list: EventClip[]): Partial<Record<FkCell, number>> {
  const counts: Partial<Record<FkCell, number>> = {};
  for (const ev of list) {
    const cell = fkCellForSampleEvent(ev);
    if (!cell) continue;
    counts[cell] = (counts[cell] ?? 0) + 1;
  }
  return counts;
}

export type Rival = {
  id: string;
  name: string;
  nextMatch: string;
  cornersFor: Record<"cerrado" | "abierto" | "corto" | "primer_palo" | "segundo_palo", number>;
  setPieceShotsConceded: { label: string; value: number }[];
  penaltyTakers: { name: string; foot: "diestro" | "zurdo"; attempts: number; cells: Partial<Record<GoalCell, number>> }[];
  alerts: { level: "alta" | "media"; text: string }[];
  query: string;
  keyActions: ActionKey[];
};

export const RIVALS: Rival[] = [
  {
    id: "rival-a",
    name: "Rival A",
    nextMatch: "Fecha FIFA · partido 1 (muestra)",
    cornersFor: { cerrado: 14, abierto: 6, corto: 3, primer_palo: 11, segundo_palo: 5 },
    setPieceShotsConceded: [
      { label: "Remates concedidos tras córner", value: 9 },
      { label: "Remates concedidos tras tiro libre lateral", value: 5 },
      { label: "Remates concedidos tras tiro libre frontal", value: 3 },
    ],
    penaltyTakers: [
      { name: "Pateador A1", foot: "diestro", attempts: 7, cells: { baja_izq: 4, alta_der: 2, baja_centro: 1 } },
      { name: "Pateador A2", foot: "zurdo", attempts: 4, cells: { baja_der: 3, alta_izq: 1 } },
    ],
    alerts: [
      { level: "alta", text: "Córners cerrados al primer palo en más de la mitad de sus ejecuciones." },
      { level: "media", text: "Bloqueo sobre el arquero en córners cerrados: preparar salida y marca del primer palo." },
      { level: "media", text: "Pateador A1 elige abajo a la izquierda del arquero en 4 de 7 penales." },
    ],
    query: "Córners en contra al primer palo",
    keyActions: ["corner_contra_primer_palo", "corner_contra_cerrado", "marca_zona", "penal", "salida_aerea"],
  },
  {
    id: "rival-b",
    name: "Rival B",
    nextMatch: "Fecha FIFA · partido 2 (muestra)",
    cornersFor: { cerrado: 5, abierto: 12, corto: 6, primer_palo: 4, segundo_palo: 10 },
    setPieceShotsConceded: [
      { label: "Remates concedidos tras córner", value: 6 },
      { label: "Remates concedidos tras tiro libre lateral", value: 7 },
      { label: "Remates concedidos tras tiro libre frontal", value: 2 },
    ],
    penaltyTakers: [
      { name: "Pateador B1", foot: "diestro", attempts: 5, cells: { alta_izq: 2, baja_der: 2, alta_centro: 1 } },
      { name: "Pateador B2", foot: "diestro", attempts: 3, cells: { baja_izq: 2, baja_der: 1 } },
    ],
    alerts: [
      { level: "alta", text: "Córners abiertos al segundo palo con cabeceador de referencia." },
      { level: "media", text: "Usa jugadas cortas en 6 córners: atención a la segunda acción." },
      { level: "media", text: "Concede remates tras tiros libres laterales: oportunidad en pelota parada ofensiva." },
    ],
    query: "Córners en contra segundo palo",
    keyActions: ["corner_contra_segundo_palo", "corner_contra_abierto", "corner_contra_corto", "tiro_libre_lateral", "penal"],
  },
];

export function rivalFromQuery(q: string): Rival | undefined {
  const text = q.toLowerCase();
  return RIVALS.find((r) => text.includes(r.id) || text.includes(r.name.toLowerCase()));
}

export const FIFA_WINDOW = {
  label: "Próxima fecha FIFA (muestra)",
  daysLeft: 12,
  note: "Ventana de convocatoria abierta · fechas ilustrativas",
};

export type SquadStatus = {
  playerId: string;
  window: "convocable" | "a_evaluar" | "no_disponible";
  nextClubMatch: string;
  travel: string;
  alert?: string;
};

export const SQUAD_STATUS: SquadStatus[] = [
  { playerId: "gk-1", window: "convocable", nextClubMatch: "Club · en 3 días", travel: "Viaje corto" },
  { playerId: "gk-12", window: "a_evaluar", nextClubMatch: "Club · en 2 días", travel: "Viaje largo · 1 día de recuperación", alert: "Densidad alta: 3 partidos en 7 días" },
  { playerId: "mid-8", window: "convocable", nextClubMatch: "Club · en 4 días", travel: "Viaje largo 2 días antes de la fecha FIFA", alert: "Carga moderada en alza" },
  { playerId: "fwd-9", window: "a_evaluar", nextClubMatch: "Club · en 5 días", travel: "Sin viaje", alert: "Retorno progresivo · minutos en aumento" },
];

export const UPCOMING = [
  { when: "En 3 días", what: "Partido con su club", kind: "calendario" as const },
  { when: "En 6 días", what: "Viaje a concentración", kind: "agenda" as const },
  { when: "En 12 días", what: "Fecha FIFA · partido 1", kind: "agenda" as const },
  { when: "En 16 días", what: "Fecha FIFA · partido 2", kind: "agenda" as const },
];
