import { promises as fs } from "node:fs";
import path from "node:path";

import {
  inferScope,
  PILOT_PHASES,
  PILOT_SCOPES,
  PILOT_STATUSES,
  PILOT_TIPOS,
  type PilotEvent,
  type PilotMatch,
  type PilotPhase,
  type PilotScope,
  type PilotSeriesRow,
  type PilotStatus,
  type PilotTipo,
} from "./piloto-domain";

export {
  inferScope,
  PILOT_PHASES,
  PILOT_SCOPES,
  PILOT_STATUSES,
  PILOT_TIPOS,
  type PilotEvent,
  type PilotMatch,
  type PilotPhase,
  type PilotScope,
  type PilotSeriesRow,
  type PilotStatus,
  type PilotTipo,
};

export interface PilotDb {
  schema_version: 1;
  updated_at: string;
  matches: PilotMatch[];
  events: PilotEvent[];
}

export interface RawPilotEvent {
  id: string;
  archivo: string;
  partido: string;
  periodo: string;
  ataque: string;
  tipo: string;
  inicio: string | number;
  referencia: string | number;
  fin: string | number;
  titulo: string;
  clave?: string;
  clip: string;
  ambito?: string;
  prep_s?: string | number;
  resol_s?: string | number;
}

export interface ImportSummary {
  matchesTotal: number;
  matchesAdded: number;
  eventsTotal: number;
  eventsAdded: number;
  eventsUpdated: number;
  preservedReviews: number;
}

const DEFAULT_SOURCE_DIR = "/workspace/pf-pelota-parada/piloto-fuente";
const DEFAULT_DATA_DIR = "/workspace/pf-pelota-parada/piloto-data";

export function pilotSourceDir(): string {
  return (process.env.SP_PILOTO_SOURCE_DIR ?? DEFAULT_SOURCE_DIR).trim();
}

export function pilotDataDir(): string {
  return (process.env.SP_PILOTO_DATA_DIR ?? DEFAULT_DATA_DIR).trim();
}

export function pilotDbPath(): string {
  return path.join(pilotDataDir(), "piloto.json");
}

/**
 * Backend del piloto:
 * - SP_PILOTO_BACKEND=supabase | local fuerza el modo.
 * - Sin variable: local si existe la carpeta privada de clips en esta máquina; si no (p.ej. Render), Supabase.
 */
export async function pilotBackendMode(): Promise<"local" | "supabase"> {
  const forced = (process.env.SP_PILOTO_BACKEND ?? "").trim().toLowerCase();
  if (forced === "supabase") return "supabase";
  if (forced === "local") return "local";
  try {
    const st = await fs.stat(path.join(pilotSourceDir(), "clips"));
    return st.isDirectory() ? "local" : "supabase";
  } catch {
    return "supabase";
  }
}

export function slugifyMatch(nombre: string): string {
  return nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function inferFocusAndRival(partido: string): { equipo_foco: string; rival: string } {
  const parts = partido
    .split(/[–—-]|\bvs\.?\b/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const first = parts[0] ?? partido;
  const second = parts[1] ?? "";
  // En Argentina – Benín el foco es Argentina; en Brentford – Chelsea el foco es Chelsea.
  if (parts.some((p) => p.toLowerCase() === "argentina")) {
    const other = parts.find((p) => p.toLowerCase() !== "argentina") ?? second;
    return { equipo_foco: "Argentina", rival: other };
  }
  if (parts.some((p) => p.toLowerCase() === "chelsea")) {
    const other = parts.find((p) => p.toLowerCase() !== "chelsea") ?? first;
    return { equipo_foco: "Chelsea", rival: other };
  }
  return { equipo_foco: first, rival: second };
}

export function computeClipTimes(inicio_s: number, referencia_s: number, fin_s: number) {
  const referencia_clip_s = Math.max(0, referencia_s - inicio_s);
  const salto_clip_s = Math.max(0, referencia_clip_s - 2);
  const duracion_clip_s = Math.max(0, fin_s - inicio_s);
  return { referencia_clip_s, salto_clip_s, duracion_clip_s };
}

let writeQueue: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

async function readLocalDb(): Promise<PilotDb> {
  const p = pilotDbPath();
  try {
    const raw = await fs.readFile(p, "utf8");
    const parsed = JSON.parse(raw) as PilotDb;
    if (!parsed || !Array.isArray(parsed.matches) || !Array.isArray(parsed.events)) {
      throw new Error("Formato inválido de piloto.json");
    }
    return {
      ...parsed,
      matches: parsed.matches.map((m) => ({
        ...m,
        ambito: inferScope(m.nombre, m.ambito),
      })),
      events: parsed.events.map((e) => ({
        ...e,
        ambito: inferScope(e.partido, e.ambito),
      })),
    };
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      return {
        schema_version: 1,
        updated_at: new Date().toISOString(),
        matches: [],
        events: [],
      };
    }
    throw err;
  }
}

async function writeLocalDb(db: PilotDb): Promise<void> {
  const dir = pilotDataDir();
  await fs.mkdir(dir, { recursive: true });
  const target = pilotDbPath();
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2) + "\n", "utf8");
  await fs.rename(tmp, target);
}

export async function resolveClipAbsolutePath(clipRelativePath: string): Promise<string | null> {
  const root = path.resolve(pilotSourceDir());
  const full = path.resolve(root, clipRelativePath);
  if (!full.startsWith(root + path.sep)) return null;
  try {
    const st = await fs.stat(full);
    if (!st.isFile()) return null;
    return full;
  } catch {
    return null;
  }
}

export function clipThumbObjectName(clipPath: string): string {
  const base = path.basename(clipPath, ".mp4");
  return `thumbs/${base}.jpg`;
}

export async function resolveThumbAbsolutePath(eventCode: string, clipPath: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(eventCode)) return null;
  const root = path.resolve(pilotSourceDir(), "thumbs");
  const candidates = [
    path.resolve(root, `${eventCode}.jpg`),
    path.resolve(root, `${path.basename(clipPath, ".mp4")}.jpg`),
  ];
  for (const full of candidates) {
    if (!full.startsWith(root + path.sep)) continue;
    try {
      const st = await fs.stat(full);
      if (st.isFile()) return full;
    } catch {
      /* probar siguiente */
    }
  }
  return null;
}

async function readLocalSeries(): Promise<PilotSeriesRow[]> {
  const p = path.join(pilotSourceDir(), "series.json");
  try {
    const raw = JSON.parse(await fs.readFile(/*turbopackIgnore: true*/ p, "utf8")) as Array<{
      titulo: string;
      ids: string[];
      pregunta?: string;
    }>;
    if (!Array.isArray(raw)) return [];
    return raw.map((s, i) => ({
      series_key: slugifyMatch(s.titulo),
      orden: i + 1,
      titulo: String(s.titulo ?? "").trim(),
      pregunta: String(s.pregunta ?? "").trim(),
      event_codes: Array.isArray(s.ids) ? s.ids.map((x) => String(x).trim()) : [],
      ambito: "mixto",
    }));
  } catch {
    return [];
  }
}

export async function listPilotDataSafe(): Promise<{
  matches: PilotMatch[];
  events: PilotEvent[];
  series: PilotSeriesRow[];
  backend: "local" | "supabase";
}> {
  try {
    return await listPilotData();
  } catch (e) {
    console.error("listPilotDataSafe", e instanceof Error ? e.message : e);
    return { matches: [], events: [], series: [], backend: await pilotBackendMode() };
  }
}

export async function listPilotData(): Promise<{
  matches: PilotMatch[];
  events: PilotEvent[];
  series: PilotSeriesRow[];
  backend: "local" | "supabase";
}> {
  const backend = await pilotBackendMode();
  if (backend === "supabase") {
    const data = await sbListPilotData();
    return { ...data, backend };
  }
  const [db, series] = await Promise.all([readLocalDb(), readLocalSeries()]);
  return { matches: db.matches, events: db.events, series, backend };
}

export async function getPilotEventByCode(eventCode: string): Promise<PilotEvent | null> {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(eventCode)) return null;
  const { events } = await listPilotData();
  return events.find((e) => e.event_code === eventCode) ?? null;
}

export async function updatePilotReview(input: {
  event_code: string;
  estado: PilotStatus;
  notas: string;
}): Promise<PilotEvent | null> {
  if (!PILOT_STATUSES.includes(input.estado)) {
    throw new Error("Estado de revisión inválido");
  }
  const cleanNotes = input.notas.slice(0, 2000);
  if ((await pilotBackendMode()) === "supabase") {
    return sbUpdatePilotReview({ ...input, notas: cleanNotes });
  }
  return withLock(async () => {
    const db = await readLocalDb();
    const idx = db.events.findIndex((e) => e.event_code === input.event_code);
    if (idx < 0) return null;
    const now = new Date().toISOString();
    const updated: PilotEvent = {
      ...db.events[idx],
      estado: input.estado,
      notas: cleanNotes,
      revisado_at: input.estado === "pendiente" && !cleanNotes.trim() ? null : now,
      updated_at: now,
    };
    db.events[idx] = updated;
    db.updated_at = now;
    await writeLocalDb(db);
    return updated;
  });
}

export async function importPilotFromFile(jsonFilePath?: string): Promise<ImportSummary> {
  const sourcePath = jsonFilePath ?? path.join(pilotSourceDir(), "eventos.json");
  const rawText = await fs.readFile(/*turbopackIgnore: true*/ sourcePath, "utf8");
  return importPilotRows(JSON.parse(rawText) as unknown);
}

/** Importa filas de eventos.json (idempotente; conserva estado/notas existentes). */
export async function importPilotRows(parsed: unknown): Promise<ImportSummary> {
  if (!Array.isArray(parsed)) {
    throw new Error("eventos.json debe ser un array de eventos");
  }
  if ((await pilotBackendMode()) === "supabase") {
    return sbImportPilotRows(parsed as RawPilotEvent[]);
  }

  return withLock(async () => {
    const db = await readLocalDb();
    const now = new Date().toISOString();

    const matchMap = new Map<string, PilotMatch>(db.matches.map((m) => [m.match_key, m]));
    const eventMap = new Map<string, PilotEvent>(db.events.map((e) => [e.event_code, e]));

    let matchesAdded = 0;
    let eventsAdded = 0;
    let eventsUpdated = 0;
    let preservedReviews = 0;
    const seenCodes = new Set<string>();

    for (const row of parsed as RawPilotEvent[]) {
      const code = String(row.id ?? "").trim();
      if (!/^[A-Za-z0-9_-]{1,32}$/.test(code)) {
        throw new Error(`ID de evento inválido: ${code}`);
      }
      if (seenCodes.has(code)) {
        throw new Error(`ID de evento duplicado en eventos.json: ${code}`);
      }
      seenCodes.add(code);

      const inicio_s = Number(row.inicio);
      const referencia_s = Number(row.referencia);
      const fin_s = Number(row.fin);
      if (!Number.isFinite(inicio_s) || !Number.isFinite(referencia_s) || !Number.isFinite(fin_s)) {
        throw new Error(`Tiempos inválidos en ${code}`);
      }
      if (!(0 <= inicio_s && inicio_s < referencia_s && referencia_s < fin_s)) {
        throw new Error(`Orden de tiempos inválido en ${code} (${inicio_s}, ${referencia_s}, ${fin_s})`);
      }

      const periodo = String(row.periodo ?? "").trim();
      if (periodo !== "1" && periodo !== "2") {
        throw new Error(`Período inválido en ${code}: ${periodo}`);
      }

      const tipo = String(row.tipo ?? "").trim() as PilotTipo;
      if (!PILOT_TIPOS.includes(tipo)) {
        throw new Error(`Tipo inválido en ${code}: ${tipo}`);
      }

      const clipRel = String(row.clip ?? "").trim();
      const absClip = await resolveClipAbsolutePath(clipRel);
      if (!absClip) {
        throw new Error(`Clip no encontrado para ${code}: ${clipRel}`);
      }

      const partido = String(row.partido ?? "").trim();
      const match_key = slugifyMatch(partido);
      const { equipo_foco, rival } = inferFocusAndRival(partido);
      const ambito = inferScope(partido, row.ambito);
      const existingMatch = matchMap.get(match_key);
      if (!existingMatch) {
        matchMap.set(match_key, {
          match_key,
          nombre: partido,
          equipo_foco,
          rival,
          ambito,
          fuente: "importacion_local",
          created_at: now,
          updated_at: now,
        });
        matchesAdded++;
      } else {
        matchMap.set(match_key, {
          ...existingMatch,
          nombre: partido,
          equipo_foco,
          rival,
          ambito,
          updated_at: now,
        });
      }

      const equipo_ejecutante = String(row.ataque ?? "").trim();
      const fase: PilotPhase =
        equipo_ejecutante.toLowerCase() === equipo_foco.toLowerCase() ? "ataque" : "defensa";
      const times = computeClipTimes(inicio_s, referencia_s, fin_s);

      const prev = eventMap.get(code);
      const hasReview = Boolean(prev && (prev.estado !== "pendiente" || prev.notas.trim().length > 0));
      if (hasReview) preservedReviews++;

      const prep_s = row.prep_s !== undefined && row.prep_s !== "" ? Number(row.prep_s) : null;
      const resol_s = row.resol_s !== undefined && row.resol_s !== "" ? Number(row.resol_s) : null;

      const nextEvent: PilotEvent = {
        event_code: code,
        match_key,
        partido,
        ambito,
        equipo_foco,
        archivo_origen: String(row.archivo ?? "").trim(),
        periodo,
        equipo_ejecutante,
        fase,
        tipo,
        inicio_s,
        referencia_s,
        fin_s,
        ...times,
        prep_s: Number.isFinite(prep_s) ? prep_s : null,
        resol_s: Number.isFinite(resol_s) ? resol_s : null,
        titulo: String(row.titulo ?? "").trim(),
        clave: String(row.clave ?? "").trim(),
        clip_path: clipRel,
        // Preserva siempre la revisión y notas existentes al reimportar.
        estado: prev ? prev.estado : "pendiente",
        notas: prev ? prev.notas : "",
        revisado_at: prev ? prev.revisado_at : null,
        imported_at: now,
        updated_at: prev ? prev.updated_at : now,
      };

      if (prev) eventsUpdated++;
      else eventsAdded++;
      eventMap.set(code, nextEvent);
    }

    const matches = Array.from(matchMap.values());
    const events = Array.from(eventMap.values()).sort((a, b) => a.event_code.localeCompare(b.event_code));
    const nextDb: PilotDb = {
      schema_version: 1,
      updated_at: now,
      matches,
      events,
    };
    await writeLocalDb(nextDb);

    return {
      matchesTotal: matches.length,
      matchesAdded,
      eventsTotal: events.length,
      eventsAdded,
      eventsUpdated,
      preservedReviews,
    };
  });
}

// =====================================================================
// Backend Supabase (tablas sp_pilot_* + bucket privado sp-pilot-clips)
// Acceso solo server-side con la service key. Nunca exponer al cliente.
// =====================================================================

export const PILOT_BUCKET = "sp-pilot-clips";

function sbEnv(name: string): string {
  return (process.env[name] ?? "").trim();
}

export function pilotSupabaseConfigured(): boolean {
  return !!sbEnv("SUPABASE_URL") && !!sbEnv("SUPABASE_SERVICE_KEY");
}

function sbHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const key = sbEnv("SUPABASE_SERVICE_KEY");
  return {
    apikey: key,
    ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
    ...extra,
  };
}

async function sbFetch(pathname: string, init: RequestInit = {}): Promise<Response> {
  if (!pilotSupabaseConfigured()) throw new Error("Piloto: falta configuración de Supabase (SUPABASE_URL / SUPABASE_SERVICE_KEY).");
  const url = sbEnv("SUPABASE_URL").replace(/\/$/, "");
  return fetch(url + pathname, { ...init, cache: "no-store" });
}

async function sbRest(pathname: string, init: RequestInit = {}): Promise<Response> {
  const res = await sbFetch("/rest/v1" + pathname, {
    ...init,
    headers: sbHeaders({ "Content-Type": "application/json", ...((init.headers as Record<string, string>) ?? {}) }),
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    throw new Error("Supabase " + res.status + " en " + pathname.split("?")[0] + ": " + body);
  }
  return res;
}

interface SbMatchRow {
  id: string;
  match_key: string;
  nombre: string;
  equipo_foco: string;
  rival: string;
  ambito?: string | null;
  fuente: string;
  created_at: string;
  updated_at: string;
}

interface SbEventRow {
  event_code: string;
  match_id: string;
  archivo_origen: string;
  periodo: "1" | "2";
  equipo_ejecutante: string;
  fase: PilotPhase;
  tipo: PilotTipo;
  inicio_s: number;
  referencia_s: number;
  fin_s: number;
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

function mapSbEvent(row: SbEventRow, match: SbMatchRow | undefined): PilotEvent {
  const times = computeClipTimes(row.inicio_s, row.referencia_s, row.fin_s);
  const partido = match?.nombre ?? "";
  return {
    event_code: row.event_code,
    match_key: match?.match_key ?? "",
    partido,
    ambito: inferScope(partido, match?.ambito),
    equipo_foco: match?.equipo_foco ?? "",
    archivo_origen: row.archivo_origen,
    periodo: row.periodo,
    equipo_ejecutante: row.equipo_ejecutante,
    fase: row.fase,
    tipo: row.tipo,
    inicio_s: row.inicio_s,
    referencia_s: row.referencia_s,
    fin_s: row.fin_s,
    ...times,
    prep_s: row.prep_s ?? null,
    resol_s: row.resol_s ?? null,
    titulo: row.titulo,
    clave: row.clave ?? "",
    clip_path: row.clip_path,
    estado: row.estado,
    notas: row.notas ?? "",
    revisado_at: row.revisado_at,
    imported_at: row.imported_at,
    updated_at: row.updated_at,
  };
}

async function sbMatches(): Promise<SbMatchRow[]> {
  return (await (await sbRest("/sp_pilot_matches?select=*&order=match_key.asc")).json()) as SbMatchRow[];
}

async function sbListSeries(): Promise<PilotSeriesRow[]> {
  try {
    const res = await sbRest("/sp_pilot_series?select=series_key,orden,titulo,pregunta,event_codes,ambito&order=orden.asc&limit=200");
    return (await res.json()) as PilotSeriesRow[];
  } catch {
    return [];
  }
}

async function sbListPilotData(): Promise<{ matches: PilotMatch[]; events: PilotEvent[]; series: PilotSeriesRow[] }> {
  const [matchRows, eventRows, series] = await Promise.all([
    sbMatches(),
    sbRest("/sp_pilot_events?select=*&order=event_code.asc&limit=5000").then((r) => r.json() as Promise<SbEventRow[]>),
    sbListSeries(),
  ]);
  const byId = new Map(matchRows.map((m) => [m.id, m]));
  return {
    matches: matchRows.map((m) => ({
      match_key: m.match_key,
      nombre: m.nombre,
      equipo_foco: m.equipo_foco,
      rival: m.rival,
      ambito: inferScope(m.nombre, m.ambito),
      fuente: m.fuente,
      created_at: m.created_at,
      updated_at: m.updated_at,
    })),
    events: eventRows.map((e) => mapSbEvent(e, byId.get(e.match_id))),
    series,
  };
}

async function sbGetEventRow(code: string): Promise<{ row: SbEventRow; match?: SbMatchRow } | null> {
  const rows = (await (await sbRest("/sp_pilot_events?select=*&event_code=eq." + encodeURIComponent(code) + "&limit=1")).json()) as SbEventRow[];
  const row = rows[0];
  if (!row) return null;
  const ms = (await (await sbRest("/sp_pilot_matches?select=*&id=eq." + encodeURIComponent(row.match_id) + "&limit=1")).json()) as SbMatchRow[];
  return { row, match: ms[0] };
}

async function sbUpdatePilotReview(input: { event_code: string; estado: PilotStatus; notas: string }): Promise<PilotEvent | null> {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(input.event_code)) return null;
  const now = new Date().toISOString();
  const res = await sbRest("/sp_pilot_events?event_code=eq." + encodeURIComponent(input.event_code), {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      estado: input.estado,
      notas: input.notas,
      revisado_at: input.estado === "pendiente" && !input.notas.trim() ? null : now,
      updated_at: now,
    }),
  });
  const rows = (await res.json()) as SbEventRow[];
  if (!rows[0]) return null;
  const ms = (await (await sbRest("/sp_pilot_matches?select=*&id=eq." + encodeURIComponent(rows[0].match_id) + "&limit=1")).json()) as SbMatchRow[];
  return mapSbEvent(rows[0], ms[0]);
}

/** Valida y normaliza una fila de eventos.json (sin tocar disco). */
function normalizeRawRow(row: RawPilotEvent, seen: Set<string>) {
  const code = String(row.id ?? "").trim();
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(code)) throw new Error(`ID de evento inválido: ${code}`);
  if (seen.has(code)) throw new Error(`ID de evento duplicado en eventos.json: ${code}`);
  seen.add(code);
  const inicio_s = Number(row.inicio);
  const referencia_s = Number(row.referencia);
  const fin_s = Number(row.fin);
  if (!Number.isFinite(inicio_s) || !Number.isFinite(referencia_s) || !Number.isFinite(fin_s)) throw new Error(`Tiempos inválidos en ${code}`);
  if (!(0 <= inicio_s && inicio_s < referencia_s && referencia_s < fin_s)) {
    throw new Error(`Orden de tiempos inválido en ${code} (${inicio_s}, ${referencia_s}, ${fin_s})`);
  }
  const periodo = String(row.periodo ?? "").trim();
  if (periodo !== "1" && periodo !== "2") throw new Error(`Período inválido en ${code}: ${periodo}`);
  const tipo = String(row.tipo ?? "").trim() as PilotTipo;
  if (!PILOT_TIPOS.includes(tipo)) throw new Error(`Tipo inválido en ${code}: ${tipo}`);
  const clipRel = String(row.clip ?? "").trim();
  if (!safeClipObjectPath(clipRel)) throw new Error(`Ruta de clip inválida en ${code}: ${clipRel}`);
  const partido = String(row.partido ?? "").trim();
  if (!partido) throw new Error(`Partido vacío en ${code}`);
  const match_key = slugifyMatch(partido);
  const { equipo_foco, rival } = inferFocusAndRival(partido);
  const equipo_ejecutante = String(row.ataque ?? "").trim();
  const fase: PilotPhase = equipo_ejecutante.toLowerCase() === equipo_foco.toLowerCase() ? "ataque" : "defensa";
  return {
    code,
    partido,
    match_key,
    equipo_foco,
    rival,
    archivo_origen: String(row.archivo ?? "").trim(),
    periodo: periodo as "1" | "2",
    equipo_ejecutante,
    fase,
    tipo,
    inicio_s,
    referencia_s,
    fin_s,
    titulo: String(row.titulo ?? "").trim(),
    clave: String(row.clave ?? "").trim(),
    clip_path: clipRel,
  };
}

/** Solo rutas tipo clips/<nombre>.mp4 sin '..' ni separadores extra. */
export function safeClipObjectPath(p: string): boolean {
  return /^clips\/[A-Za-z0-9._-]+\.mp4$/.test(p) && !p.includes("..");
}

async function sbObjectExists(objectPath: string): Promise<boolean> {
  const res = await sbFetch(`/storage/v1/object/info/${PILOT_BUCKET}/${objectPath}`, { method: "GET", headers: sbHeaders() });
  return res.ok;
}

async function sbImportPilotRows(rows: RawPilotEvent[]): Promise<ImportSummary> {
  const seen = new Set<string>();
  const norm = rows.map((r) => normalizeRawRow(r, seen));
  for (const n of norm) {
    if (!(await sbObjectExists(n.clip_path))) throw new Error(`Clip no encontrado en el bucket privado para ${n.code}: ${n.clip_path}`);
  }
  const now = new Date().toISOString();

  const before = await sbMatches();
  const beforeKeys = new Set(before.map((m) => m.match_key));
  const matchPayload = new Map<string, Record<string, string>>();
  for (const n of norm) {
    matchPayload.set(n.match_key, { match_key: n.match_key, nombre: n.partido, equipo_foco: n.equipo_foco, rival: n.rival, updated_at: now });
  }
  await sbRest("/sp_pilot_matches?on_conflict=match_key", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(Array.from(matchPayload.values()).map((m) => ({ ...m, fuente: "importacion_local" }))),
  });
  const after = await sbMatches();
  const matchId = new Map(after.map((m) => [m.match_key, m.id]));

  const existing = (await (await sbRest("/sp_pilot_events?select=event_code,estado,notas&limit=5000")).json()) as Pick<SbEventRow, "event_code" | "estado" | "notas">[];
  const existingMap = new Map(existing.map((e) => [e.event_code, e]));

  let eventsAdded = 0;
  let eventsUpdated = 0;
  let preservedReviews = 0;
  const inserts: Record<string, unknown>[] = [];

  for (const n of norm) {
    const meta = {
      match_id: matchId.get(n.match_key),
      archivo_origen: n.archivo_origen,
      periodo: n.periodo,
      equipo_ejecutante: n.equipo_ejecutante,
      fase: n.fase,
      tipo: n.tipo,
      inicio_s: n.inicio_s,
      referencia_s: n.referencia_s,
      fin_s: n.fin_s,
      titulo: n.titulo,
      clave: n.clave,
      clip_path: n.clip_path,
      imported_at: now,
    };
    const prev = existingMap.get(n.code);
    if (prev) {
      if (prev.estado !== "pendiente" || (prev.notas ?? "").trim()) preservedReviews++;
      // Solo metadatos: nunca se tocan estado, notas ni revisado_at al reimportar.
      await sbRest("/sp_pilot_events?event_code=eq." + encodeURIComponent(n.code), {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ ...meta, updated_at: now }),
      });
      eventsUpdated++;
    } else {
      inserts.push({ event_code: n.code, ...meta, estado: "pendiente", notas: "" });
      eventsAdded++;
    }
  }
  if (inserts.length) {
    await sbRest("/sp_pilot_events", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(inserts) });
  }

  const totalEvents = ((await (await sbRest("/sp_pilot_events?select=event_code&limit=5000")).json()) as unknown[]).length;
  return {
    matchesTotal: after.length,
    matchesAdded: after.filter((m) => !beforeKeys.has(m.match_key)).length,
    eventsTotal: totalEvents,
    eventsAdded,
    eventsUpdated,
    preservedReviews,
  };
}

/**
 * Sirve el clip de una jugada desde el bucket privado, reenviando el header Range.
 * El navegador nunca recibe una URL de Supabase: todo pasa por la API autenticada.
 */
export async function streamPilotClipFromSupabase(eventCode: string, range: string | null): Promise<Response> {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(eventCode)) return new Response("Clip no encontrado", { status: 404 });
  const found = await sbGetEventRow(eventCode);
  if (!found) return new Response("Clip no encontrado", { status: 404 });
  const objectPath = found.row.clip_path;
  if (!safeClipObjectPath(objectPath)) return new Response("Clip no encontrado", { status: 404 });
  const headers = sbHeaders();
  if (range) headers.Range = range;
  const upstream = await sbFetch(`/storage/v1/object/${PILOT_BUCKET}/${objectPath}`, { method: "GET", headers });
  if (upstream.status === 404 || upstream.status === 400) return new Response("Archivo de clip no disponible", { status: 404 });
  if (upstream.status === 416) {
    return new Response("Rango fuera de límites", { status: 416, headers: { "Content-Range": upstream.headers.get("content-range") ?? "bytes */0" } });
  }
  if (!upstream.ok && upstream.status !== 206) return new Response("Error leyendo clip", { status: 502 });
  const out: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
  };
  for (const h of ["content-length", "content-range"]) {
    const v = upstream.headers.get(h);
    if (v) out[h] = v;
  }
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

/**
 * Sirve la miniatura JPG de una jugada desde el bucket privado sp-pilot-clips.
 * Busca primero thumbs/<clip_basename>.jpg y como fallback thumbs/<event_code>.jpg.
 */
export async function streamPilotThumbFromSupabase(eventCode: string): Promise<Response> {
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(eventCode)) return new Response("Miniatura no encontrada", { status: 404 });
  const found = await sbGetEventRow(eventCode);
  if (!found) return new Response("Miniatura no encontrada", { status: 404 });
  const candidates = [`thumbs/${eventCode}.jpg`, clipThumbObjectName(found.row.clip_path)];
  for (const objPath of candidates) {
    if (!/^thumbs\/[A-Za-z0-9._-]+\.jpg$/.test(objPath) || objPath.includes("..")) continue;
    const upstream = await sbFetch(`/storage/v1/object/${PILOT_BUCKET}/${objPath}`, {
      method: "GET",
      headers: sbHeaders(),
    });
    if (upstream.ok) {
      return new Response(upstream.body, {
        status: 200,
        headers: { "Content-Type": "image/jpeg" },
      });
    }
  }
  return new Response("Miniatura no disponible", { status: 404 });
}
