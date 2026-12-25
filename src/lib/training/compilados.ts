import { trainingLocalDir } from "./config";

// Compilados diarios por arquero: 1 MP4 por arquero y día, pre-generado con ffmpeg y guardado
// en un bucket privado. Solo servidor. Nunca importar desde componentes cliente.
export const COMPILADOS_BUCKET = "entrenamiento-compilados";
const MANIFEST_PATH = "compilados/manifest.json";

export interface CompiladoCorte {
  camara: string;
  desde_s: number;
  hasta_s: number;
  en_compilado_s: number;
  duracion_s: number;
  validadas: number;
  provisorias: number;
  simultanea: boolean;
}

export interface CompiladoEjercicio {
  n: number;
  nombre: string;
  bloque: string;
  restricciones: string[];
  tramos_originales: string[];
  inicio_s: number;
  inicio: string;
  acciones_validadas: number;
  acciones_provisorias: number;
  cortes: CompiladoCorte[];
}

export interface Compilado {
  arquero: "A" | "B" | "C" | "D";
  nombre: string;
  dia: string;
  dia_label: string;
  archivo: string;
  descarga: string;
  bytes: number;
  duracion_s: number;
  ejercicios: CompiladoEjercicio[];
  acciones_validadas: number;
  acciones_provisorias: number;
}

export interface CompiladosManifest {
  version: number;
  generado: string | null;
  dias: { id: string; label: string; fecha_confirmada: boolean }[];
  compilados: Compilado[];
}

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

function headers(): Record<string, string> {
  const key = env("SUPABASE_SERVICE_KEY");
  return { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}) };
}

function objectUrl(path: string): string {
  return env("SUPABASE_URL").replace(/\/$/, "") + "/storage/v1/object/" + COMPILADOS_BUCKET + "/" + path;
}

export async function loadCompiladosManifest(): Promise<CompiladosManifest> {
  if (trainingLocalDir()) {
    const { promises: fs } = await import("node:fs");
    const path = await import("node:path");
    return JSON.parse(await fs.readFile(path.join(trainingLocalDir(), "compilados", "manifest.json"), "utf8")) as CompiladosManifest;
  }
  const res = await fetch(objectUrl(MANIFEST_PATH), { headers: headers(), cache: "no-store" });
  if (!res.ok) throw new Error("No se pudo leer el índice de compilados (" + res.status + ")");
  return (await res.json()) as CompiladosManifest;
}

const SAFE = /^[A-Za-z0-9_-]{1,40}$/;

export function findCompilado(m: CompiladosManifest, arquero: string, dia: string): Compilado | null {
  if (!SAFE.test(arquero) || !SAFE.test(dia)) return null;
  return m.compilados.find((c) => c.arquero === arquero && c.dia === dia) ?? null;
}

/** Descarga el objeto privado desde Supabase Storage (lado servidor), reenviando Range si viene. */
export async function fetchCompiladoObject(c: Compilado, range: string | null): Promise<Response> {
  if (!/^compilados\/[A-Za-z0-9_-]+\/[A-D]\.mp4$/.test(c.archivo)) throw new Error("Ruta de compilado inválida");
  const h = headers();
  if (range) h.Range = range;
  return fetch(objectUrl(c.archivo), { headers: h, cache: "no-store" });
}
