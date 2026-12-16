// Pelota parada: catálogo, clasificación y armado de búsquedas. Sin datos de jugadores ni métricas: solo nombres públicos.
// Se puede importar desde cliente y servidor.

export type SpTipo = "lateral" | "penal" | "tiro_libre" | "abp";
export type SpFase = "ataque" | "defensa";
export type SpKind = "jugador_propio" | "jugador_rival" | "rival_unico" | "rival_constante";

/** Clasificación de Leandro / CT: Laterales, Penales, Tiro libre y ABP. Córners y otros reinicios van dentro de ABP como subtipo. */
export const TIPOS: { id: SpTipo; label: string; plural: string; subtipos: string[] }[] = [
  { id: "lateral", label: "Lateral", plural: "Laterales", subtipos: ["Lateral largo al área", "Lateral corto / combinación"] },
  { id: "penal", label: "Penal", plural: "Penales", subtipos: ["Penal en partido", "Definición por penales"] },
  { id: "tiro_libre", label: "Tiro libre", plural: "Tiros libres", subtipos: ["Frontal directo", "Frontal con jugada", "Lateral al área", "Lejano / pelota larga"] },
  {
    id: "abp",
    label: "ABP",
    plural: "ABP (acciones de balón parado)",
    subtipos: ["Córner cerrado", "Córner abierto", "Córner corto", "Córner al primer palo", "Córner al segundo palo", "Saque de arco", "Saque inicial", "Balón a tierra", "Otro reinicio"],
  },
];
export const TIPO_LABEL: Record<SpTipo, string> = { lateral: "Lateral", penal: "Penal", tiro_libre: "Tiro libre", abp: "ABP" };
export const FASES: { id: SpFase; label: string }[] = [
  { id: "ataque", label: "Ataque (a favor)" },
  { id: "defensa", label: "Defensa (en contra)" },
];
export const FASE_LABEL: Record<SpFase, string> = { ataque: "Ataque", defensa: "Defensa" };
export const ABP_NOTE = "ABP incluye córners (cerrado, abierto, corto, primer/segundo palo) y otros reinicios (saque de arco, saque inicial, balón a tierra).";

export const KIND_LABEL: Record<SpKind, string> = {
  jugador_propio: "Jugador propio",
  jugador_rival: "Jugador de otra selección",
  rival_unico: "Rival único",
  rival_constante: "Rival constante",
};

/** Ligas y equipos de referencia. Lista editable desde la pantalla (se puede sumar cualquier equipo); verificar la categoría de cada temporada. */
export const LEAGUES: { id: string; name: string; teams: string[] }[] = [
  { id: "premier", name: "Premier League", teams: ["Arsenal", "Manchester City", "Liverpool", "Chelsea", "Manchester United", "Tottenham", "Newcastle", "Aston Villa", "Brighton", "Brentford", "Crystal Palace", "Everton", "Fulham", "Bournemouth", "Nottingham Forest"] },
  { id: "laliga", name: "LaLiga", teams: ["Real Madrid", "Barcelona", "Atlético de Madrid", "Athletic Club", "Real Sociedad", "Villarreal", "Real Betis", "Sevilla", "Valencia", "Girona", "Getafe", "Osasuna", "Celta"] },
  { id: "seriea", name: "Serie A", teams: ["Inter", "Milan", "Juventus", "Napoli", "Roma", "Lazio", "Atalanta", "Fiorentina", "Bologna", "Como", "Torino"] },
  { id: "bundesliga", name: "Bundesliga", teams: ["Bayern Múnich", "Borussia Dortmund", "Bayer Leverkusen", "RB Leipzig", "Eintracht Frankfurt", "Stuttgart", "Freiburg", "Union Berlin", "Mainz"] },
  { id: "ligue1", name: "Ligue 1", teams: ["PSG", "Marseille", "Monaco", "Lille", "Lyon", "Lens", "Nice", "Rennes", "Strasbourg"] },
  { id: "lpf", name: "Liga Profesional (ARG)", teams: ["River Plate", "Boca Juniors", "Racing", "Independiente", "San Lorenzo", "Estudiantes", "Vélez", "Talleres", "Rosario Central", "Newell's", "Lanús", "Argentinos Juniors"] },
];
export function leagueName(id: string): string {
  return LEAGUES.find((l) => l.id === id)?.name ?? id;
}

/**
 * "Sugerir equipos (IA)" en modo reglas: catálogo curado por reputación pública en pelota parada, sin números.
 * Punto de enchufe: con OPENAI_API_KEY cargada, /api/pelota-parada/suggest puede razonar sobre un feed de eventos.
 */
export const CURATED_SUGGESTIONS: { league: string; team: string; why: string }[] = [
  { league: "premier", team: "Arsenal", why: "Referencia pública en ABP ofensiva: cuerpo técnico con especialista de pelota parada y variantes de córner con bloqueos en el área chica." },
  { league: "premier", team: "Brentford", why: "Modelo de club asociado públicamente al análisis de datos aplicado a la pelota parada y a los laterales largos." },
  { league: "laliga", team: "Atlético de Madrid", why: "Tradición de solidez en la defensa de ABP y juego aéreo de sus centrales." },
  { league: "laliga", team: "Getafe", why: "Estilo directo: laterales largos, segundas pelotas y faltas laterales al área." },
  { league: "seriea", team: "Inter", why: "Reconocido por variantes de córner y la llegada de centrales al área rival." },
  { league: "bundesliga", team: "Union Berlin", why: "Equipo asociado a la pelota parada y al juego directo como recurso ofensivo." },
];
export const SUGGESTION_LABEL = "Sugerencia, a validar por el cuerpo técnico";

export const LIMITATION =
  "Videos públicos de YouTube: la búsqueda no garantiza exhaustividad ni timecodes exactos (el minuto de inicio lo marca el CT al guardar), y la ventana filtra por fecha de publicación del video, no del partido. Todas las jugadas con timecode exacto y métricas reales requieren conectar un feed de eventos (Fase 2).";
export const METRICS_EMPTY = "Métricas: requiere conectar feed de eventos";

/** Términos de búsqueda por tipo (YouTube acepta | como OR). */
const TERMS: Record<SpTipo | "todos", string> = {
  todos: '"set piece"|"pelota parada"|corner|"tiro libre"|"free kick"|penal|penalty|"long throw"',
  lateral: '"long throw"|"saque de banda"|"lateral largo"|"throw-in"',
  penal: "penal|penalty|penalti",
  tiro_libre: '"tiro libre"|"free kick"',
  abp: 'corner|córner|"set piece"|"balón parado"|"pelota parada"',
};

export function buildQuery(subject: string, tipo: SpTipo | "todos", fase: SpFase | "todas", kind?: SpKind | "equipo"): string {
  const s = subject.trim().replace(/"/g, "");
  const subj = kind === "jugador_propio" || kind === "jugador_rival" ? '"' + s + '"' : s;
  const parts = [subj, TERMS[tipo]];
  if (fase === "defensa") parts.push("defending|conceded|defensa|recibidos");
  return parts.join(" ");
}

export const WINDOWS = [
  { months: 3, label: "3 meses" },
  { months: 6, label: "6 meses" },
  { months: 12, label: "12 meses" },
  { months: 24, label: "2 años" },
];

export function fmtStart(s: number): string {
  const m = Math.floor(s / 60);
  return m + ":" + String(s % 60).padStart(2, "0");
}
export function parseStart(v: string): number {
  const t = v.trim();
  if (!t) return 0;
  const m = t.match(/^(\d{1,3})(?::(\d{1,2}))?$/);
  if (!m) return 0;
  return m[2] !== undefined ? Number(m[1]) * 60 + Number(m[2]) : Number(m[1]);
}

export type SpVideo = { id: string; title: string; channel: string; publishedAt: string; thumb: string };
export type SpIdea = {
  id: number;
  youtube_id: string;
  title: string;
  channel: string | null;
  published_at: string | null;
  tipo: SpTipo;
  subtipo: string | null;
  fase: SpFase;
  equipo: string | null;
  liga: string | null;
  jugador: string | null;
  notas: string | null;
  start_s: number;
  entity_id: number | null;
  created_by: string;
  created_at: string;
};
export type SpEntity = {
  id: number;
  kind: SpKind;
  name: string;
  team: string | null;
  nation: string | null;
  competition: string | null;
  window_months: number;
  active: boolean;
  notes: string | null;
  created_by: string;
  created_at: string;
};
export type SpWatchTeam = { id: number; league: string; team: string; origin: "manual" | "sugerencia_ia"; active: boolean; created_at: string };
