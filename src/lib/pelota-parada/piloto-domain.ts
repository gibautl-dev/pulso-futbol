// Lógica de dominio pura (client-safe) del piloto de Pelota Parada.
// Sin dependencias de Node ni acceso a disco/red.

export const PILOT_STATUSES = ["pendiente", "validada", "corregir", "descartar"] as const;
export type PilotStatus = (typeof PILOT_STATUSES)[number];

export const PILOT_PHASES = ["ataque", "defensa"] as const;
export type PilotPhase = (typeof PILOT_PHASES)[number];

export const PILOT_SCOPES = ["seleccion", "club"] as const;
export type PilotScope = (typeof PILOT_SCOPES)[number];

export const PILOT_TIPOS = ["Córner", "Tiro libre", "Penal", "Lateral"] as const;
export type PilotTipo = (typeof PILOT_TIPOS)[number];

export type ClipPhaseKey = "prep" | "exec" | "resol";

export interface PilotMatch {
  match_key: string;
  nombre: string;
  equipo_foco: string;
  rival: string;
  ambito: PilotScope;
  fuente: string;
  created_at: string;
  updated_at: string;
}

export interface PilotEvent {
  event_code: string;
  match_key: string;
  partido: string;
  ambito: PilotScope;
  equipo_foco: string;
  archivo_origen: string;
  periodo: "1" | "2";
  equipo_ejecutante: string;
  fase: PilotPhase;
  tipo: PilotTipo;
  inicio_s: number;
  referencia_s: number;
  fin_s: number;
  /** Offset en segundos dentro del clip recortado (referencia - inicio). */
  referencia_clip_s: number;
  /** Punto de salto sugerido: 2 s antes de la ejecución dentro del clip. */
  salto_clip_s: number;
  duracion_clip_s: number;
  /** Marcas opcionales personalizadas (en segundos dentro del clip). */
  prep_s?: number | null;
  resol_s?: number | null;
  titulo: string;
  clave: string;
  clip_path: string;
  estado: PilotStatus;
  notas: string;
  revisado_at: string | null;
  imported_at: string;
  updated_at: string;
}

export interface PilotSeriesRow {
  series_key: string;
  orden: number;
  titulo: string;
  pregunta: string;
  event_codes: string[];
  ambito: PilotScope | "mixto";
}

export interface TacticalSeries {
  id: string;
  title: string;
  subtitle: string;
  pregunta?: string;
  ambito: PilotScope | "mixto";
  eventCodes: string[];
  events: PilotEvent[];
  defaultReferenceTeam?: string;
}

const KNOWN_NATIONAL_TEAMS = new Set([
  "argentina", "benin", "paraguay", "brasil", "brazil", "uruguay", "colombia", "chile",
  "ecuador", "peru", "bolivia", "venezuela", "espana", "spain", "francia", "france",
  "inglaterra", "england", "alemania", "germany", "portugal", "italia", "italy",
  "paises bajos", "holanda", "netherlands", "croacia", "croatia", "marruecos", "morocco",
  "japon", "japan", "mexico", "estados unidos", "usa", "canada", "costa rica", "panama",
  "belgica", "belgium", "suiza", "switzerland", "dinamarca", "denmark", "polonia", "poland",
  "nigeria", "senegal", "egipto", "egypt", "australia", "corea del sur", "south korea",
]);

function normTeam(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function splitMatchTeams(partido: string): string[] {
  return partido
    .split(/[–—-]|\bvs\.?\b/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function inferScope(partido: string, explicit?: string | null): PilotScope {
  const e = (explicit ?? "").trim().toLowerCase();
  if (e === "seleccion" || e === "selección") return "seleccion";
  if (e === "club" || e === "clubes") return "club";
  const teams = splitMatchTeams(partido);
  if (teams.some((t) => KNOWN_NATIONAL_TEAMS.has(normTeam(t)))) return "seleccion";
  return "club";
}

export function isSameTeam(a: string, b: string): boolean {
  return normTeam(a) === normTeam(b);
}

export function eventInvolvesTeam(event: PilotEvent, team: string): boolean {
  if (!team) return true;
  if (isSameTeam(event.equipo_ejecutante, team)) return true;
  return splitMatchTeams(event.partido).some((t) => isSameTeam(t, team));
}

/**
 * Devuelve "ataque" (Ejecución) o "defensa" (Defensa) respecto del equipo de referencia.
 * Si no se elige equipo de referencia, usa el equipo_foco del partido.
 * Si se elige un equipo de referencia que no participa del partido, devuelve null.
 */
export function getEventPhaseForReference(
  event: PilotEvent,
  referenceTeam?: string | null,
): PilotPhase | null {
  const ref = (referenceTeam ?? "").trim();
  if (!ref) return event.fase;
  if (!eventInvolvesTeam(event, ref)) return null;
  return isSameTeam(event.equipo_ejecutante, ref) ? "ataque" : "defensa";
}

export function getReferenceLabel(event: PilotEvent, referenceTeam?: string | null): string {
  const ref = (referenceTeam ?? "").trim();
  return ref || event.equipo_foco;
}

export function getEventPhaseTimestamps(event: PilotEvent): {
  prep_s: number;
  exec_s: number;
  resol_s: number;
} {
  const maxT = Math.max(0, event.duracion_clip_s - 1);
  const prep_s =
    typeof event.prep_s === "number" && Number.isFinite(event.prep_s)
      ? Math.max(0, Math.min(maxT, event.prep_s))
      : Math.max(0, event.referencia_clip_s - 6);
  const exec_s = Math.max(0, Math.min(maxT, event.salto_clip_s));
  const resol_s =
    typeof event.resol_s === "number" && Number.isFinite(event.resol_s)
      ? Math.max(0, Math.min(maxT, event.resol_s))
      : Math.min(maxT, event.referencia_clip_s + 2);
  return { prep_s, exec_s, resol_s };
}

export function pilotThumbUrl(eventCode: string): string {
  return `/api/pelota-parada/piloto/thumb/${encodeURIComponent(eventCode)}`;
}

export function pilotClipUrl(eventCode: string): string {
  return `/api/pelota-parada/piloto/clip/${encodeURIComponent(eventCode)}`;
}

export function pilotDeepLink(opts: {
  play?: string;
  phase?: ClipPhaseKey;
  ref?: string;
  series?: string;
}): string {
  const sp = new URLSearchParams();
  if (opts.play) sp.set("play", opts.play);
  if (opts.phase) sp.set("phase", opts.phase);
  if (opts.ref) sp.set("ref", opts.ref);
  if (opts.series) sp.set("series", opts.series);
  const qs = sp.toString();
  return qs ? `/pelota-parada/piloto?${qs}` : "/pelota-parada/piloto";
}

export function listAllTeamsFromEvents(events: PilotEvent[]): string[] {
  const set = new Set<string>();
  for (const e of events) {
    if (e.equipo_ejecutante) set.add(e.equipo_ejecutante);
    for (const t of splitMatchTeams(e.partido)) set.add(t);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
}

/**
 * Construye dinámicamente las series de comparación por problema táctico
 * exclusivamente a partir de los metadatos reales cargados.
 */
export function buildTacticalSeries(events: PilotEvent[]): TacticalSeries[] {
  const series: TacticalSeries[] = [];
  if (!events.length) return series;

  // 1) Misma esquina, dos resoluciones (córners consecutivos del mismo equipo y período en Selección)
  const sameCornerArg = events.filter(
    (e) => e.tipo === "Córner" && isSameTeam(e.equipo_ejecutante, "Argentina") && e.periodo === "1",
  );
  if (sameCornerArg.length >= 2) {
    series.push({
      id: "misma-esquina-arg",
      title: "Misma esquina, dos resoluciones",
      subtitle: `${sameCornerArg[0].partido} · 1T · Córner en corto vs centro desde la misma esquina`,
      ambito: "seleccion",
      eventCodes: sameCornerArg.map((e) => e.event_code),
      events: sameCornerArg,
      defaultReferenceTeam: "Argentina",
    });
  }

  // 2) Defensa de córner corto (córners defendidos por el equipo foco en selecciones)
  const defShortCorner = events.filter(
    (e) => e.ambito === "seleccion" && e.tipo === "Córner" && e.fase === "defensa",
  );
  if (defShortCorner.length >= 1) {
    series.push({
      id: "defensa-corner-corto",
      title: "Defensa de córner corto",
      subtitle: `${defShortCorner[0].partido} · Presión al corto y cobertura del área`,
      ambito: "seleccion",
      eventCodes: defShortCorner.map((e) => e.event_code),
      events: defShortCorner,
      defaultReferenceTeam: defShortCorner[0].equipo_foco,
    });
  }

  // 3) Córners ofensivos por club con 2+ ejecuciones (hoy Chelsea: B03, B05, B06)
  const clubCornersByTeam = new Map<string, PilotEvent[]>();
  for (const e of events) {
    if (e.ambito === "club" && e.tipo === "Córner") {
      const list = clubCornersByTeam.get(e.equipo_ejecutante) ?? [];
      list.push(e);
      clubCornersByTeam.set(e.equipo_ejecutante, list);
    }
  }
  for (const [team, list] of clubCornersByTeam.entries()) {
    if (list.length >= 2) {
      series.push({
        id: "corners-ofensivos-" + normTeam(team).replace(/[^a-z0-9]+/g, "-"),
        title: `Córners ofensivos de ${team}`,
        subtitle: `${list.length} ejecuciones verificadas · ${list[0].partido}`,
        ambito: "club",
        eventCodes: list.map((e) => e.event_code),
        events: list,
        defaultReferenceTeam: team,
      });
    }
  }

  // 4) Laterales (hoy B01 Chelsea y B04 Brentford)
  const throwIns = events.filter((e) => e.tipo === "Lateral");
  if (throwIns.length >= 1) {
    const scopes = new Set(throwIns.map((e) => e.ambito));
    series.push({
      id: "laterales",
      title: "Laterales y reinicios",
      subtitle: `${throwIns.length} acciones verificadas (${throwIns.map((e) => e.event_code).join(", ")})`,
      ambito: scopes.size === 1 ? throwIns[0].ambito : "mixto",
      eventCodes: throwIns.map((e) => e.event_code),
      events: throwIns,
    });
  }

  // 5) Tiros libres (hoy A03 Argentina y B02 Chelsea)
  const freeKicks = events.filter((e) => e.tipo === "Tiro libre");
  if (freeKicks.length >= 1) {
    const scopes = new Set(freeKicks.map((e) => e.ambito));
    series.push({
      id: "tiros-libres",
      title: "Tiros libres",
      subtitle: `${freeKicks.length} acciones verificadas (${freeKicks.map((e) => e.event_code).join(", ")})`,
      ambito: scopes.size === 1 ? freeKicks[0].ambito : "mixto",
      eventCodes: freeKicks.map((e) => e.event_code),
      events: freeKicks,
    });
  }

  // 6) Penales (hoy A05 Argentina)
  const penalties = events.filter((e) => e.tipo === "Penal");
  if (penalties.length >= 1) {
    const scopes = new Set(penalties.map((e) => e.ambito));
    series.push({
      id: "penales",
      title: "Penales",
      subtitle: `${penalties.length} ejecución verificada (${penalties.map((e) => e.event_code).join(", ")})`,
      ambito: scopes.size === 1 ? penalties[0].ambito : "mixto",
      eventCodes: penalties.map((e) => e.event_code),
      events: penalties,
      defaultReferenceTeam: penalties[0].equipo_ejecutante,
    });
  }

  return series;
}

/**
 * Resuelve las series tácticas oficiales (persistidas en sp_pilot_series o series.json)
 * en el orden exacto de event_codes, con fallback al generador dinámico si todavía no hay filas.
 */
export function resolveTacticalSeries(
  events: PilotEvent[],
  seriesRows?: PilotSeriesRow[] | null,
): TacticalSeries[] {
  if (seriesRows && seriesRows.length > 0) {
    const byCode = new Map(events.map((e) => [e.event_code, e]));
    const resolved: TacticalSeries[] = [];
    const sorted = [...seriesRows].sort((a, b) => a.orden - b.orden);
    for (const row of sorted) {
      const matched = row.event_codes
        .map((c) => byCode.get(c))
        .filter((e): e is PilotEvent => Boolean(e));
      if (!matched.length) continue;
      const scopes = new Set(matched.map((e) => e.ambito));
      const ambito: PilotScope | "mixto" = scopes.size === 1 ? matched[0].ambito : "mixto";
      let defaultReferenceTeam: string | undefined;
      if (/^argentina\b/i.test(row.titulo)) defaultReferenceTeam = "Argentina";
      else if (/^chelsea\b/i.test(row.titulo)) defaultReferenceTeam = "Chelsea";
      else if (/^brentford\b/i.test(row.titulo)) defaultReferenceTeam = "Brentford";
      resolved.push({
        id: row.series_key,
        title: row.titulo,
        subtitle: row.pregunta || `${matched.length} jugadas (${matched.map((e) => e.event_code).join(", ")})`,
        pregunta: row.pregunta || undefined,
        ambito,
        eventCodes: matched.map((e) => e.event_code),
        events: matched,
        defaultReferenceTeam,
      });
    }
    if (resolved.length > 0) return resolved;
  }
  return buildTacticalSeries(events);
}
