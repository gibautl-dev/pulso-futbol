import { promises as fs } from "node:fs";
import path from "node:path";
import { trainingLocalDir } from "./config";
import type {
  Annotation,
  Keeper,
  NewAnnotationInput,
  KeeperLetter,
  NewValidationInput,
  Observation,
  TrainingState,
  Validation,
} from "./types";

// Acceso del lado del servidor únicamente. Nunca importar desde componentes cliente.
const BUCKET = "entrenamiento";
export const SIGNED_URL_TTL_S = 3600;

function env(name: string): string {
  return (process.env[name] ?? "").trim();
}

export async function sb(pathname: string, init: RequestInit = {}): Promise<Response> {
  const url = env("SUPABASE_URL").replace(/\/$/, "");
  const key = env("SUPABASE_SERVICE_KEY");
  const headers: Record<string, string> = {
    apikey: key,
    "Content-Type": "application/json",
    ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
    ...((init.headers as Record<string, string>) ?? {}),
  };
  const res = await fetch(url + pathname, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    throw new Error(`Supabase ${res.status} en ${pathname.split("?")[0]}: ${body}`);
  }
  return res;
}

function num(v: unknown): number {
  return typeof v === "number" ? v : Number(v);
}

function normObs(o: Observation): Observation {
  return { ...o, inicio_s: num(o.inicio_s), fin_s: num(o.fin_s), observacion_s: num(o.observacion_s) };
}

// ---------- modo local (solo pruebas en la box, nunca en Render) ----------
async function readLocal<T>(file: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(path.join(trainingLocalDir(), file), "utf8")) as T;
  } catch {
    return fallback;
  }
}
async function writeLocal(file: string, data: unknown) {
  await fs.writeFile(path.join(trainingLocalDir(), file), JSON.stringify(data, null, 1));
}

// ---------- API ----------
export async function listObservations(): Promise<Observation[]> {
  if (trainingLocalDir()) return (await readLocal<Observation[]>("observations.json", [])).map(normObs);
  const res = await sb("/rest/v1/training_observations?select=*&order=sort_order.asc");
  return ((await res.json()) as Observation[]).map(normObs);
}

export async function listKeepers(): Promise<Keeper[]> {
  if (trainingLocalDir()) return readLocal<Keeper[]>("keepers.json", []);
  const res = await sb("/rest/v1/training_keepers?select=*&order=letter.asc");
  return (await res.json()) as Keeper[];
}

export async function listValidations(): Promise<Validation[]> {
  if (trainingLocalDir()) return readLocal<Validation[]>("validations.json", []);
  const out: Validation[] = [];
  const page = 1000;
  for (let offset = 0; offset < 50000; offset += page) {
    const res = await sb(`/rest/v1/training_validations?select=*&order=id.asc&limit=${page}&offset=${offset}`);
    const rows = (await res.json()) as Validation[];
    out.push(...rows);
    if (rows.length < page) break;
  }
  return out;
}

type ValidationRow = Omit<Validation, "id" | "validated_at" | "undone" | "undone_at">;

export async function insertValidations(
  items: NewValidationInput[],
  validatedBy: string,
  observations: Observation[],
): Promise<Validation[]> {
  const byId = new Map(observations.map((o) => [o.id, o]));
  const rows: ValidationRow[] = items.map((it) => {
    const o = byId.get(it.observation_id)!;
    const corr = (it.accion_corregida ?? "").trim();
    return {
      observation_id: o.id,
      suggestion_original: o.arquero,
      final_keeper: it.final_keeper,
      accion_original: o.accion,
      accion_corregida: corr && corr !== o.accion ? corr : null,
      validated_by: validatedBy,
      decision_ms: it.decision_ms == null ? null : Math.max(0, Math.round(it.decision_ms)),
      method: it.method,
      batch_id: it.batch_id ?? null,
      test_run_id: it.test_run_id ?? null,
    };
  });
  if (trainingLocalDir()) {
    const all = await readLocal<Validation[]>("validations.json", []);
    let next = all.reduce((m, v) => Math.max(m, v.id), 0);
    const now = new Date().toISOString();
    const created = rows.map((r) => ({ ...r, id: ++next, validated_at: now, undone: false, undone_at: null }));
    await writeLocal("validations.json", [...all, ...created]);
    return created;
  }
  const res = await sb("/rest/v1/training_validations?select=*", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(rows),
  });
  return (await res.json()) as Validation[];
}

export async function undoValidations(ids: number[]): Promise<Validation[]> {
  const now = new Date().toISOString();
  if (trainingLocalDir()) {
    const all = await readLocal<Validation[]>("validations.json", []);
    const changed: Validation[] = [];
    for (const v of all) {
      if (ids.includes(v.id) && !v.undone) {
        v.undone = true;
        v.undone_at = now;
        changed.push(v);
      }
    }
    await writeLocal("validations.json", all);
    return changed;
  }
  const res = await sb(`/rest/v1/training_validations?id=in.(${ids.join(",")})&undone=is.false&select=*`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ undone: true, undone_at: now }),
  });
  return (await res.json()) as Validation[];
}

/** Links firmados (privados, vencen en 1 h). En modo local apunta a una ruta de archivos local. */
export async function signPaths(paths: string[]): Promise<Record<string, string>> {
  const uniq = [...new Set(paths.filter(Boolean))];
  const out: Record<string, string> = {};
  if (!uniq.length) return out;
  if (trainingLocalDir()) {
    for (const p of uniq) out[p] = `/api/entrenamiento/local-file?p=${encodeURIComponent(p)}`;
    return out;
  }
  const base = env("SUPABASE_URL").replace(/\/$/, "");
  const res = await sb(`/storage/v1/object/sign/${BUCKET}`, {
    method: "POST",
    body: JSON.stringify({ expiresIn: SIGNED_URL_TTL_S, paths: uniq }),
  });
  const rows = (await res.json()) as { path: string | null; signedURL: string | null; error: string | null }[];
  for (const r of rows) {
    if (r.path && r.signedURL) out[r.path] = base + "/storage/v1" + r.signedURL;
  }
  return out;
}

export async function listAnnotations(): Promise<Annotation[]> {
  if (trainingLocalDir()) return readLocal<Annotation[]>("annotations.json", []);
  const out: Annotation[] = [];
  const page = 1000;
  for (let offset = 0; offset < 50000; offset += page) {
    const res = await sb(`/rest/v1/training_annotations?select=*&order=id.asc&limit=${page}&offset=${offset}`);
    const rows = (await res.json()) as Annotation[];
    out.push(...rows);
    if (rows.length < page) break;
  }
  return out;
}

export async function insertAnnotation(row: NewAnnotationInput): Promise<Annotation> {
  if (trainingLocalDir()) {
    const all = await readLocal<Annotation[]>("annotations.json", []);
    const created: Annotation = { ...row, id: all.reduce((m, v) => Math.max(m, v.id), 0) + 1, created_at: new Date().toISOString() };
    await writeLocal("annotations.json", [...all, created]);
    return created;
  }
  const res = await sb("/rest/v1/training_annotations?select=*", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify([row]),
  });
  return ((await res.json()) as Annotation[])[0];
}

/** Acciones del arquero (excluye las marcadas es_accion_arquero = false, p. ej. servicios). */
export async function listKeeperActions(): Promise<Observation[]> {
  return (await listObservations()).filter((o) => o.es_accion_arquero !== false);
}

export async function loadTrainingState(opts: { withClips?: boolean } = {}): Promise<TrainingState> {
  const withClips = opts.withClips ?? true;
  const [allObs, keepers, allValidations, annotations] = await Promise.all([listObservations(), listKeepers(), listValidations(), listAnnotations()]);
  const observations = allObs.filter((o) => o.es_accion_arquero !== false);
  const tareaDatos = allObs.filter((o) => o.es_accion_arquero === false);
  const keep = new Set(observations.map((o) => o.id));
  // Las validaciones de filas excluidas siguen en la base (no se tocan); solo no cuentan acá.
  const validations = allValidations.filter((v) => keep.has(v.observation_id));
  const paths = keepers.map((k) => k.photo_path ?? "");
  if (withClips) for (const o of observations) paths.push(o.clip_path ?? "", o.thumb_path ?? "");
  const urls = await signPaths(paths);
  return {
    observations: observations.map((o) => ({
      ...o,
      clip_url: o.clip_path ? urls[o.clip_path] : undefined,
      thumb_url: o.thumb_path ? urls[o.thumb_path] : undefined,
    })),
    keepers: keepers.map((k) => ({ ...k, photo_url: k.photo_path ? urls[k.photo_path] : undefined })),
    validations,
    tareaDatos,
    annotations: annotations.filter((a) => keep.has(a.observation_id)),
    expiresAt: Date.now() + (SIGNED_URL_TTL_S - 120) * 1000,
  };
}

export const KEEPER_LETTERS: KeeperLetter[] = ["A", "B", "C", "D"];
