import { promises as fs } from "node:fs";
import path from "node:path";

export const PILOT_STATUSES = ["pendiente", "validada", "corregir", "descartar"] as const;
export type PilotStatus = (typeof PILOT_STATUSES)[number];

export const PILOT_PHASES = ["ataque", "defensa"] as const;
export type PilotPhase = (typeof PILOT_PHASES)[number];

export const PILOT_TIPOS = ["Córner", "Tiro libre", "Penal", "Lateral"] as const;
export type PilotTipo = (typeof PILOT_TIPOS)[number];

export interface PilotMatch {
  match_key: string;
  nombre: string;
  equipo_foco: string;
  rival: string;
  fuente: string;
  created_at: string;
  updated_at: string;
}

export interface PilotEvent {
  event_code: string;
  match_key: string;
  partido: string;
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
  titulo: string;
  clave: string;
  clip_path: string;
  estado: PilotStatus;
  notas: string;
  revisado_at: string | null;
  imported_at: string;
  updated_at: string;
}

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

export function pilotBackendMode(): "local" | "supabase" {
  return (process.env.SP_PILOTO_BACKEND ?? "local").trim().toLowerCase() === "supabase" ? "supabase" : "local";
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
    return parsed;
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

export async function listPilotData(): Promise<{ matches: PilotMatch[]; events: PilotEvent[]; backend: "local" | "supabase" }> {
  const backend = pilotBackendMode();
  if (backend === "supabase") {
    throw new Error("El backend Supabase para el piloto todavía no está habilitado en este entorno.");
  }
  const db = await readLocalDb();
  return { matches: db.matches, events: db.events, backend };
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
  const rawText = await fs.readFile(sourcePath, "utf8");
  const parsed = JSON.parse(rawText) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("eventos.json debe ser un array de eventos");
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
      const existingMatch = matchMap.get(match_key);
      if (!existingMatch) {
        matchMap.set(match_key, {
          match_key,
          nombre: partido,
          equipo_foco,
          rival,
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

      const nextEvent: PilotEvent = {
        event_code: code,
        match_key,
        partido,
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
